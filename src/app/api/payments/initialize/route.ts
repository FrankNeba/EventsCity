import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageEvent, getEventWithAccess, recordAuditLog } from "@/lib/permissions";
import {
  getPayunitCallbackOrigin,
  getPayunitConfig,
  initializePayunitGateway,
} from "@/lib/payunit";
import { planEnablesFeatured, planEnablesSubdomain } from "@/lib/plans";
import { getCanonicalOrigin } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

// SECURITY: Never accept client-supplied `amount` or `currency`.
// Prices are strictly resolved server-side from the PricingPlan catalog.
const initSchema = z.object({
  planCode: z.string().trim().min(1).max(40).default("PRO_PROMOTE"),
  eventId: z.string().trim().min(1, "Please select an event to pay for"),
  paymentCountry: z.string().trim().min(2).max(4).default("CM"),
});

export async function POST(req: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { error: "Please sign in before paying for an event plan." },
        { status: 401 }
      );
    }

    const limit = checkRateLimit(`payments:init:${sessionUser.id}`, {
      limit: 20,
      windowMs: 10 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitResponse(limit, "Too many payment attempts. Please wait a moment.");
    }

    const body = await req.json();
    const parsed = initSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment request" },
        { status: 400 }
      );
    }

    const payunitCfg = getPayunitConfig();
    const { planCode, eventId, paymentCountry } = parsed.data;

    const { event, access } = await getEventWithAccess(eventId, sessionUser.id, sessionUser.role);
    if (!event) {
      return NextResponse.json({ error: "Selected event not found" }, { status: 404 });
    }
    if (!canManageEvent(access)) {
      return NextResponse.json(
        { error: "Forbidden: you do not have permission to manage this event" },
        { status: 403 }
      );
    }

    const plan = await prisma.pricingPlan.findFirst({
      where: { code: planCode, isActive: true },
    });
    if (!plan) {
      return NextResponse.json(
        { error: "Invalid or inactive pricing plan selected" },
        { status: 400 }
      );
    }

    const resolvedAmount = plan.amount;
    const resolvedCurrency = plan.currency;

    // Generate unique idempotent transaction ID
    const transactionId = `EF_${Date.now()}_${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

    // Admin users always get paid status unlocked without payment
    if (sessionUser.role === "ADMIN") {
      const tx = await prisma.$transaction(async (db) => {
        const createdTx = await db.paymentTransaction.create({
          data: {
            transactionId,
            userId: sessionUser.id,
            eventId: event.id,
            planCode: plan.code,
            amount: resolvedAmount,
            currency: resolvedCurrency,
            provider: "ADMIN_BYPASS",
            status: PaymentStatus.SUCCESS,
            paidAt: new Date(),
            metadata: { adminBypass: true },
          },
        });

        await db.eventFlyer.update({
          where: { id: event.id },
          data: {
            planCode: plan.code,
            isFeatured: planEnablesFeatured(plan.code),
          },
        });

        if (planEnablesSubdomain(plan.code) && event.organizationId) {
          await db.organization.update({
            where: { id: event.organizationId },
            data: { subdomainActive: true },
          });
        }

        return createdTx;
      });

      await recordAuditLog({
        actorId: sessionUser.id,
        eventId: event.id,
        action: "ADMIN_PLAN_UNLOCKED",
        target: event.id,
        metadata: { planCode: plan.code, amount: resolvedAmount },
      });

      return NextResponse.json({
        transaction: tx,
        paymentsEnabled: false,
        adminBypass: true,
        message: "Admin account — plan unlocked and marked as Paid.",
      });
    }

    // Free plan (0 XAF) — no gateway call needed; never grants paid perks
    if (resolvedAmount === 0) {
      const tx = await prisma.paymentTransaction.create({
        data: {
          transactionId,
          userId: sessionUser.id,
          eventId: event.id,
          planCode: plan.code,
          amount: 0,
          currency: resolvedCurrency,
          provider: "PAYUNIT",
          status: PaymentStatus.SUCCESS,
          paidAt: new Date(),
          metadata: { freePlan: true },
        },
      });
      return NextResponse.json({
        transaction: tx,
        paymentsEnabled: payunitCfg.paymentsEnabled,
        message: "Free plan confirmed for this event.",
      });
    }

    const callbackOrigin = getPayunitCallbackOrigin(getCanonicalOrigin(req));
    const returnUrl = `${callbackOrigin}/dashboard/billing?tx=${encodeURIComponent(transactionId)}`;
    const notifyUrl = `${callbackOrigin}/api/payments/webhook`;

    const tx = await prisma.paymentTransaction.create({
      data: {
        transactionId,
        userId: sessionUser.id,
        eventId: event.id,
        planCode: plan.code,
        amount: resolvedAmount,
        currency: resolvedCurrency,
        provider: "PAYUNIT",
        status: PaymentStatus.PENDING,
        returnUrl,
        notifyUrl,
        metadata: {
          paymentsEnabled: payunitCfg.paymentsEnabled,
          paymentCountry,
        },
      },
    });

    const gatewayRes = await initializePayunitGateway({
      transactionId,
      totalAmount: resolvedAmount,
      currency: resolvedCurrency,
      returnUrl,
      notifyUrl,
      paymentCountry,
    });

    const updated = await prisma.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        checkoutUrl: gatewayRes.checkoutUrl || null,
        payunitTransactionId: gatewayRes.payunitTransactionId || null,
        rawInitResponse: gatewayRes.raw as Prisma.InputJsonValue,
        status: gatewayRes.success ? PaymentStatus.PENDING : PaymentStatus.FAILED,
      },
    });

    if (!gatewayRes.success) {
      return NextResponse.json(
        {
          error: gatewayRes.message || "PayUnit initialization failed",
          transaction: {
            id: updated.id,
            transactionId: updated.transactionId,
            status: updated.status,
          },
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        transaction: {
          id: updated.id,
          transactionId: updated.transactionId,
          planCode: updated.planCode,
          amount: updated.amount,
          currency: updated.currency,
          status: updated.status,
          checkoutUrl: updated.checkoutUrl,
        },
        checkoutUrl: gatewayRes.checkoutUrl,
        simulated: gatewayRes.simulated,
        paymentsEnabled: payunitCfg.paymentsEnabled,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/payments/initialize error:", error);
    return NextResponse.json(
      { error: "Failed to initialize PayUnit payment" },
      { status: 500 }
    );
  }
}

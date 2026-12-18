import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageEvent, getEventWithAccess } from "@/lib/permissions";
import {
  getPayunitCallbackOrigin,
  getPayunitConfig,
  initializePayunitGateway,
} from "@/lib/payunit";

const initSchema = z.object({
  planCode: z.string().trim().min(1).default("PRO_PROMOTE"),
  eventId: z.string().trim().min(1, "Please select an event to pay for"),
  amount: z.number().int().min(0).optional(),
  currency: z.string().trim().default("XAF"),
  paymentCountry: z.string().trim().default("CM"),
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

    const body = await req.json();
    const parsed = initSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment request" },
        { status: 400 }
      );
    }

    const payunitCfg = getPayunitConfig();
    const { planCode, eventId, currency, paymentCountry } = parsed.data;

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

    const plan = await prisma.pricingPlan.findUnique({
      where: { code: planCode },
    });

    const resolvedAmount = parsed.data.amount ?? plan?.amount ?? 5000;
    const resolvedCurrency = plan?.currency || currency;

    // Generate unique idempotent transaction ID
    const transactionId = `EF_${Date.now()}_${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    // Admin users always get paid status unlocked without payment
    if (sessionUser?.role === "ADMIN") {
      const tx = await prisma.paymentTransaction.create({
        data: {
          transactionId,
          userId: sessionUser.id,
          eventId: eventId || null,
          planCode,
          amount: resolvedAmount,
          currency: resolvedCurrency,
          provider: "ADMIN_BYPASS",
          status: PaymentStatus.SUCCESS,
          paidAt: new Date(),
          metadata: { adminBypass: true },
        },
      });
      if (eventId) {
        const ev = await prisma.eventFlyer
          .update({
            where: { id: eventId },
            data: {
              planCode,
              ...(resolvedAmount >= 5000 ? { isFeatured: true } : {}),
            },
            select: { organizationId: true },
          })
          .catch(() => null);
        if (resolvedAmount >= 2000 && ev?.organizationId) {
          await prisma.organization
            .update({
              where: { id: ev.organizationId },
              data: { subdomainActive: true },
            })
            .catch(() => {});
        }
      }
      return NextResponse.json({
        transaction: tx,
        paymentsEnabled: false,
        adminBypass: true,
        message: "Admin account — plan unlocked and marked as Paid.",
      });
    }

    // If free launch mode is active & user requests a free/unlocked action
    if (!payunitCfg.paymentsEnabled && resolvedAmount === 0) {
      const tx = await prisma.paymentTransaction.create({
        data: {
          transactionId,
          userId: sessionUser?.id || null,
          eventId: eventId || null,
          planCode,
          amount: 0,
          currency: resolvedCurrency,
          provider: "PAYUNIT",
          status: PaymentStatus.SUCCESS,
          paidAt: new Date(),
          metadata: { freeLaunchMode: true },
        },
      });
      return NextResponse.json({
        transaction: tx,
        paymentsEnabled: false,
        message: "All features are currently free during launch.",
      });
    }

    const callbackOrigin = getPayunitCallbackOrigin(req.nextUrl.origin);
    const returnUrl = `${callbackOrigin}/dashboard/billing?tx=${encodeURIComponent(transactionId)}`;
    const notifyUrl = `${callbackOrigin}/api/payments/webhook`;

    const tx = await prisma.paymentTransaction.create({
      data: {
        transactionId,
        userId: sessionUser?.id || null,
        eventId: eventId || null,
        planCode,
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
          transaction: updated,
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        transaction: updated,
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

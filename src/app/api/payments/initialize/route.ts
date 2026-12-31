import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { EventStatus, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  canManageEvent,
  getEventWithAccess,
  isOrgAdmin,
  recordAuditLog,
} from "@/lib/permissions";
import {
  getPayunitCallbackOrigin,
  getPayunitConfig,
  initializePayunitGateway,
} from "@/lib/payunit";
import {
  getPlanDefinition,
  getPlanRank,
  planEnablesFeatured,
  planEnablesSubdomain,
} from "@/lib/plans";
import { getCanonicalOrigin } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

// SECURITY: Never accept client-supplied `amount` or `currency`.
// Prices are strictly resolved server-side from the PricingPlan catalog.
const initSchema = z.object({
  planCode: z.string().trim().min(1).max(40).default("EVENT_PRO"),
  eventId: z.string().trim().optional().nullable(),
  organizationId: z.string().trim().optional().nullable(),
  paymentCountry: z.string().trim().min(2).max(4).default("CM"),
});

export async function POST(req: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { error: "Please sign in before upgrading a plan." },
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

    const rawIdemKey = req.headers.get("idempotency-key")?.trim();
    const idempotencyKey =
      rawIdemKey && rawIdemKey.length <= 120
        ? `init:${sessionUser.id}:${rawIdemKey}`
        : null;

    if (idempotencyKey) {
      const existingTx = await prisma.paymentTransaction.findUnique({
        where: { idempotencyKey },
      });
      if (existingTx) {
        return NextResponse.json({
          idempotent: true,
          transaction: {
            id: existingTx.id,
            transactionId: existingTx.transactionId,
            planCode: existingTx.planCode,
            amount: existingTx.amount,
            currency: existingTx.currency,
            status: existingTx.status,
            checkoutUrl: existingTx.checkoutUrl,
          },
          checkoutUrl: existingTx.checkoutUrl,
          simulated: existingTx.payunitTransactionId?.startsWith("PU_SIM_") ?? false,
          paymentsEnabled: getPayunitConfig().paymentsEnabled,
        });
      }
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
    const { planCode, eventId, organizationId, paymentCountry } = parsed.data;

    const plan = await prisma.pricingPlan.findFirst({
      where: { code: planCode, isActive: true },
    });
    if (!plan) {
      return NextResponse.json(
        { error: "Invalid or inactive pricing plan selected" },
        { status: 400 }
      );
    }

    const isOrgPlan = plan.code === "ORG_PRO_MONTHLY";

    // Validate target scope (Organization vs Event)
    let targetEvent: {
      id: string;
      title: string;
      planCode: string;
      status: EventStatus;
      organizationId: string | null;
    } | null = null;
    let targetOrg: { id: string; name: string; proExpiresAt: Date | null } | null = null;

    if (isOrgPlan) {
      if (!organizationId) {
        return NextResponse.json(
          { error: "Please select an organization to activate Organization Pro (10,000 XAF/month)." },
          { status: 400 }
        );
      }
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: { id: true, name: true, proExpiresAt: true },
      });
      if (!org) {
        return NextResponse.json({ error: "Selected organization not found" }, { status: 404 });
      }
      if (sessionUser.role !== "ADMIN") {
        const membership = await prisma.organizationMember.findUnique({
          where: {
            organizationId_userId: {
              organizationId: org.id,
              userId: sessionUser.id,
            },
          },
        });
        if (!membership || !isOrgAdmin(membership.role)) {
          return NextResponse.json(
            { error: "Forbidden: only organization owners/admins can activate Organization Pro" },
            { status: 403 }
          );
        }
      }
      targetOrg = org;
    } else {
      if (!eventId) {
        return NextResponse.json(
          { error: "Please select an event to upgrade" },
          { status: 400 }
        );
      }
      const { event, access } = await getEventWithAccess(
        eventId,
        sessionUser.id,
        sessionUser.role
      );
      if (!event) {
        return NextResponse.json({ error: "Selected event not found" }, { status: 404 });
      }
      if (!canManageEvent(access)) {
        return NextResponse.json(
          { error: "Forbidden: you do not have permission to manage this event" },
          { status: 403 }
        );
      }
      if (
        plan.amount > 0 &&
        sessionUser.role !== "ADMIN" &&
        getPlanRank(event.planCode) >= getPlanRank(plan.code)
      ) {
        return NextResponse.json(
          {
            error: `This event is already on ${getPlanDefinition(event.planCode).name} or higher.`,
          },
          { status: 400 }
        );
      }
      targetEvent = {
        id: event.id,
        title: event.title,
        planCode: event.planCode,
        status: event.status,
        organizationId: event.organizationId,
      };
    }

    // Upgrade delta proration: if upgrading an event from a lower paid plan, charge only the difference
    let resolvedAmount = plan.amount;
    if (!isOrgPlan && targetEvent && plan.amount > 0) {
      const currentPlanDef = getPlanDefinition(targetEvent.planCode);
      if (currentPlanDef.amount > 0 && currentPlanDef.amount < plan.amount) {
        resolvedAmount = Math.max(500, plan.amount - currentPlanDef.amount);
      }
    }
    const resolvedCurrency = plan.currency;

    const transactionId = `EF_${Date.now()}_${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

    // Admin users unlock immediately without gateway charge
    if (sessionUser.role === "ADMIN") {
      const tx = await prisma.$transaction(async (db) => {
        const createdTx = await db.paymentTransaction.create({
          data: {
            transactionId,
            idempotencyKey,
            userId: sessionUser.id,
            eventId: targetEvent?.id || null,
            organizationId: targetOrg?.id || targetEvent?.organizationId || null,
            planCode: plan.code,
            amount: resolvedAmount,
            grossAmount: resolvedAmount,
            currency: resolvedCurrency,
            provider: "ADMIN_BYPASS",
            status: PaymentStatus.SUCCESS,
            paidAt: new Date(),
            metadata: { adminBypass: true, isOrgPlan },
          },
        });

        if (isOrgPlan && targetOrg) {
          const base =
            targetOrg.proExpiresAt && targetOrg.proExpiresAt.getTime() > Date.now()
              ? targetOrg.proExpiresAt
              : new Date();
          await db.organization.update({
            where: { id: targetOrg.id },
            data: {
              proExpiresAt: new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000),
              subdomainActive: true,
            },
          });
        } else if (targetEvent) {
          await db.eventFlyer.update({
            where: { id: targetEvent.id },
            data: {
              planCode: plan.code,
              isFeatured: planEnablesFeatured(plan.code),
              ...(targetEvent.status === EventStatus.DRAFT
                ? { status: EventStatus.PUBLISHED }
                : {}),
            },
          });
          if (planEnablesSubdomain(plan.code) && targetEvent.organizationId) {
            await db.organization.update({
              where: { id: targetEvent.organizationId },
              data: { subdomainActive: true },
            });
          }
        }

        return createdTx;
      });

      await recordAuditLog({
        actorId: sessionUser.id,
        eventId: targetEvent?.id || null,
        action: "ADMIN_PLAN_UNLOCKED",
        target: targetOrg?.id || targetEvent?.id || plan.code,
        metadata: { planCode: plan.code, amount: resolvedAmount },
      });

      return NextResponse.json({
        transaction: tx,
        paymentsEnabled: false,
        adminBypass: true,
        message: "Admin account — plan unlocked immediately.",
      });
    }

    // Free Forever plan (0 XAF) — no gateway needed
    if (resolvedAmount === 0) {
      const tx = await prisma.paymentTransaction.create({
        data: {
          transactionId,
          idempotencyKey,
          userId: sessionUser.id,
          eventId: targetEvent?.id || null,
          planCode: plan.code,
          amount: 0,
          grossAmount: 0,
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
        message: "Free Forever plan confirmed.",
      });
    }

    const callbackOrigin = getPayunitCallbackOrigin(getCanonicalOrigin(req));
    const returnUrl = `${callbackOrigin}/dashboard/billing?tx=${encodeURIComponent(
      transactionId
    )}`;
    const notifyUrl = `${callbackOrigin}/api/payments/webhook`;
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    const tx = await prisma.paymentTransaction.create({
      data: {
        transactionId,
        idempotencyKey,
        userId: sessionUser.id,
        eventId: targetEvent?.id || null,
        organizationId: targetOrg?.id || targetEvent?.organizationId || null,
        planCode: plan.code,
        amount: resolvedAmount,
        grossAmount: resolvedAmount,
        currency: resolvedCurrency,
        provider: "PAYUNIT",
        status: PaymentStatus.PENDING,
        returnUrl,
        notifyUrl,
        expiresAt,
        metadata: {
          paymentsEnabled: payunitCfg.paymentsEnabled,
          paymentCountry,
          isOrgPlan,
          upgradeDelta: resolvedAmount < plan.amount,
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
      description: isOrgPlan
        ? `EventsCity Org Pro: ${targetOrg?.name}`
        : `EventsCity ${plan.name}: ${targetEvent?.title}`,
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

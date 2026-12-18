import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { recordAuditLog } from "@/lib/permissions";
import {
  getPlanDefinition,
  getPlanRank,
  planEnablesFeatured,
  reconcileOrganizationSubdomain,
} from "@/lib/plans";

const planChangeSchema = z.object({
  action: z.enum(["UPGRADE", "DOWNGRADE", "CANCEL"]),
  planCode: z.string().trim().min(1).max(40).optional(),
  reason: z.string().trim().max(300).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const adminUser = auth.user!;

    const { id } = await context.params;
    const body = await req.json();
    const parsed = planChangeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid plan change request" },
        { status: 400 }
      );
    }

    const { action, reason } = parsed.data;
    const targetPlanCode = action === "CANCEL" ? "FREE_LAUNCH" : parsed.data.planCode || "";
    if (!targetPlanCode) {
      return NextResponse.json({ error: "Target planCode is required" }, { status: 400 });
    }

    const [event, targetPlan] = await Promise.all([
      prisma.eventFlyer.findUnique({
        where: { id },
        include: {
          organization: { select: { id: true, name: true, slug: true, subdomainActive: true } },
        },
      }),
      prisma.pricingPlan.findFirst({
        where: { code: targetPlanCode, isActive: true },
      }),
    ]);

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    if (!targetPlan) {
      return NextResponse.json({ error: "Target pricing plan not found or inactive" }, { status: 400 });
    }

    const previousPlanCode = event.planCode;
    const currentRank = getPlanRank(previousPlanCode);
    const targetRank = getPlanRank(targetPlan.code);

    if (action === "UPGRADE" && targetRank <= currentRank) {
      return NextResponse.json(
        { error: `Cannot upgrade from ${previousPlanCode} to ${targetPlan.code}. Select a higher-tier plan.` },
        { status: 400 }
      );
    }
    if (action === "DOWNGRADE" && targetRank >= currentRank) {
      return NextResponse.json(
        { error: `Cannot downgrade from ${previousPlanCode} to ${targetPlan.code}. Select a lower-tier plan.` },
        { status: 400 }
      );
    }
    if (action === "CANCEL" && previousPlanCode === "FREE_LAUNCH") {
      return NextResponse.json(
        { error: "This event is already on the Free Event plan." },
        { status: 400 }
      );
    }

    const txId = `ADM_${action}_${Date.now()}_${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    const result = await prisma.$transaction(async (tx) => {
      const updatedEvent = await tx.eventFlyer.update({
        where: { id: event.id },
        data: {
          planCode: targetPlan.code,
          isFeatured: planEnablesFeatured(targetPlan.code),
        },
        include: {
          author: { select: { id: true, name: true, email: true } },
          organization: { select: { id: true, name: true, slug: true, subdomainActive: true } },
        },
      });

      let orgSubdomainActive: boolean | null = null;
      if (event.organizationId) {
        orgSubdomainActive = await reconcileOrganizationSubdomain(event.organizationId, tx);
      }

      const adjustmentTx = await tx.paymentTransaction.create({
        data: {
          transactionId: txId,
          userId: event.authorId || adminUser.id,
          eventId: event.id,
          planCode: targetPlan.code,
          amount: action === "CANCEL" ? 0 : targetPlan.amount,
          currency: targetPlan.currency,
          provider: "ADMIN_ADJUSTMENT",
          paymentChannel: action,
          status: action === "CANCEL" ? PaymentStatus.CANCELLED : PaymentStatus.SUCCESS,
          paidAt: action === "CANCEL" ? null : new Date(),
          metadata: {
            adminAction: action,
            previousPlanCode,
            targetPlanCode: targetPlan.code,
            reason: reason || null,
            actorAdminId: adminUser.id,
            actorAdminEmail: adminUser.email,
          },
        },
      });

      return { updatedEvent, orgSubdomainActive, adjustmentTx };
    });

    const auditAction =
      action === "UPGRADE"
        ? "ADMIN_PLAN_UPGRADED"
        : action === "DOWNGRADE"
        ? "ADMIN_PLAN_DOWNGRADED"
        : "ADMIN_PLAN_CANCELLED";

    await recordAuditLog({
      actorId: adminUser.id,
      eventId: event.id,
      action: auditAction,
      target: `${event.title}: ${previousPlanCode} -> ${targetPlan.code}`,
      metadata: {
        previousPlanCode,
        targetPlanCode: targetPlan.code,
        reason: reason || null,
        orgSubdomainActive: result.orgSubdomainActive,
      },
    });

    const targetDef = getPlanDefinition(targetPlan.code);
    return NextResponse.json({
      ok: true,
      action,
      event: result.updatedEvent,
      orgSubdomainActive: result.orgSubdomainActive,
      transaction: result.adjustmentTx,
      message:
        action === "CANCEL"
          ? `Plan cancelled for "${event.title}". Event reverted to Free Event.`
          : `Event "${event.title}" ${action === "UPGRADE" ? "upgraded" : "downgraded"} to ${targetDef.name}.`,
    });
  } catch (error) {
    console.error("PATCH /api/admin/events/[id]/plan error:", error);
    return NextResponse.json({ error: "Failed to update event plan" }, { status: 500 });
  }
}

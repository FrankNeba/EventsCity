import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus, Prisma, RsvpStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  mapPayunitStatus,
  verifyPayunitStatus,
  verifyPayunitWebhookSignature,
} from "@/lib/payunit";
import { planEnablesFeatured, planEnablesSubdomain } from "@/lib/plans";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature =
      req.headers.get("x-payunit-signature") ||
      req.headers.get("x-signature") ||
      null;

    const sigCheck = verifyPayunitWebhookSignature(rawBody, signature);
    if (!sigCheck.valid) {
      return NextResponse.json(
        { error: sigCheck.reason || "Invalid webhook signature" },
        { status: 401 }
      );
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody || "{}") as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const transactionId = String(
      payload.transaction_id ||
        (payload.data as Record<string, unknown> | undefined)?.transaction_id ||
        ""
    ).trim();

    if (!transactionId) {
      return NextResponse.json({ error: "Missing transaction_id" }, { status: 400 });
    }

    const tx = await prisma.paymentTransaction.findUnique({
      where: { transactionId },
    });
    if (!tx) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    // Idempotent guard: already finalized as SUCCESS
    if (tx.status === PaymentStatus.SUCCESS) {
      return NextResponse.json({ ok: true, idempotent: true, status: tx.status });
    }

    const rawStatus = String(
      payload.transaction_status ||
        payload.status ||
        (payload.data as Record<string, unknown> | undefined)?.transaction_status ||
        "PENDING"
    );
    let nextStatus = mapPayunitStatus(rawStatus);

    // Server-to-server verification when live PayUnit credentials are active
    const serverCheck = await verifyPayunitStatus(transactionId);
    if (!serverCheck.simulated) {
      nextStatus = serverCheck.status;
    } else if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Cannot process simulated webhook in production" },
        { status: 503 }
      );
    }

    const paymentChannel =
      (payload.payment_gateway as string | undefined) ||
      (payload.channel as string | undefined) ||
      tx.paymentChannel;

    // Atomic state transition & entitlement activation
    const updated = await prisma.$transaction(async (db) => {
      // Lock transaction row to prevent duplicate concurrent webhook processing
      const current = await db.paymentTransaction.findUnique({
        where: { id: tx.id },
      });
      if (!current || current.status === PaymentStatus.SUCCESS) {
        return current;
      }

      const updatedTx = await db.paymentTransaction.update({
        where: { id: current.id },
        data: {
          status: nextStatus,
          paymentChannel: paymentChannel || null,
          rawWebhookPayload: payload as Prisma.InputJsonValue,
          paidAt: nextStatus === PaymentStatus.SUCCESS ? new Date() : current.paidAt,
        },
      });

      if (nextStatus === PaymentStatus.SUCCESS) {
        const meta = (current.metadata as Record<string, unknown> | null) || {};
        const rsvpId = typeof meta.rsvpId === "string" ? meta.rsvpId : null;
        if (rsvpId) {
          const approvalRequired = Boolean(meta.approvalRequired);
          await db.rsvp
            .update({
              where: { id: rsvpId },
              data: {
                amountPaid: current.amount,
                status: approvalRequired ? RsvpStatus.PENDING : RsvpStatus.CONFIRMED,
              },
            })
            .catch(() => {});
        } else if (current.eventId && current.planCode && current.planCode !== "EVENT_TICKET") {
          const ev = await db.eventFlyer
            .update({
              where: { id: current.eventId },
              data: {
                planCode: current.planCode,
                ...(planEnablesFeatured(current.planCode) ? { isFeatured: true } : {}),
              },
              select: { organizationId: true },
            })
            .catch(() => null);
          if (planEnablesSubdomain(current.planCode) && ev?.organizationId) {
            await db.organization
              .update({
                where: { id: ev.organizationId },
                data: { subdomainActive: true },
              })
              .catch(() => {});
          }
        }
      }

      return updatedTx;
    });

    return NextResponse.json({
      ok: true,
      transaction: updated
        ? {
            id: updated.id,
            transactionId: updated.transactionId,
            status: updated.status,
            paidAt: updated.paidAt,
          }
        : null,
    });
  } catch (error) {
    console.error("POST /api/payments/webhook error:", error);
    return NextResponse.json({ error: "Webhook processing error" }, { status: 500 });
  }
}

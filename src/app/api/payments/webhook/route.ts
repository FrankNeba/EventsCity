import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus, Prisma, RsvpStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  mapPayunitStatus,
  verifyPayunitStatus,
  verifyPayunitWebhookSignature,
} from "@/lib/payunit";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature =
      req.headers.get("x-payunit-signature") ||
      req.headers.get("x-signature") ||
      null;

    if (!verifyPayunitWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody || "{}") as Record<string, unknown>;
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
    }

    const paymentChannel =
      (payload.payment_gateway as string | undefined) ||
      (payload.channel as string | undefined) ||
      tx.paymentChannel;

    const updated = await prisma.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        status: nextStatus,
        paymentChannel: paymentChannel || null,
        rawWebhookPayload: payload as Prisma.InputJsonValue,
        paidAt: nextStatus === PaymentStatus.SUCCESS ? new Date() : tx.paidAt,
      },
    });

    // Finalize paid ticket RSVP or event flyer boost upon SUCCESS
    if (nextStatus === PaymentStatus.SUCCESS) {
      const meta = (tx.metadata as Record<string, unknown> | null) || {};
      const rsvpId = typeof meta.rsvpId === "string" ? meta.rsvpId : null;
      if (rsvpId) {
        const approvalRequired = Boolean(meta.approvalRequired);
        await prisma.rsvp
          .update({
            where: { id: rsvpId },
            data: {
              amountPaid: tx.amount,
              status: approvalRequired ? RsvpStatus.PENDING : RsvpStatus.CONFIRMED,
            },
          })
          .catch(() => {});
      } else if (tx.eventId && tx.planCode && tx.planCode !== "EVENT_TICKET") {
        const ev = await prisma.eventFlyer
          .update({
            where: { id: tx.eventId },
            data: {
              planCode: tx.planCode,
              ...(tx.amount >= 5000 ? { isFeatured: true } : {}),
            },
            select: { organizationId: true },
          })
          .catch(() => null);
        if (tx.amount >= 2000 && ev?.organizationId) {
          await prisma.organization
            .update({
              where: { id: ev.organizationId },
              data: { subdomainActive: true },
            })
            .catch(() => {});
        }
      }
    }

    return NextResponse.json({ ok: true, transaction: updated });
  } catch (error) {
    console.error("POST /api/payments/webhook error:", error);
    return NextResponse.json({ error: "Webhook processing error" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus, RsvpStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyPayunitStatus } from "@/lib/payunit";
import { planEnablesFeatured, planEnablesSubdomain } from "@/lib/plans";
import { getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

async function finalizePaidRsvpIfApplicable(tx: {
  id: string;
  eventId: string | null;
  planCode: string | null;
  amount: number;
  status: PaymentStatus;
  metadata: unknown;
}) {
  if (tx.status !== PaymentStatus.SUCCESS) return null;
  const meta = (tx.metadata as Record<string, unknown> | null) || {};
  const rsvpId = typeof meta.rsvpId === "string" ? meta.rsvpId : null;
  if (!rsvpId) {
    if (tx.eventId && tx.planCode && tx.planCode !== "EVENT_TICKET") {
      const ev = await prisma.eventFlyer
        .update({
          where: { id: tx.eventId },
          data: {
            planCode: tx.planCode,
            ...(planEnablesFeatured(tx.planCode) ? { isFeatured: true } : {}),
          },
          select: { organizationId: true },
        })
        .catch(() => null);
      if (planEnablesSubdomain(tx.planCode) && ev?.organizationId) {
        await prisma.organization
          .update({
            where: { id: ev.organizationId },
            data: { subdomainActive: true },
          })
          .catch(() => {});
      }
    }
    return null;
  }

  const existing = await prisma.rsvp.findUnique({ where: { id: rsvpId } });
  if (!existing) return null;

  const approvalRequired = Boolean(meta.approvalRequired);
  const targetStatus = approvalRequired ? RsvpStatus.PENDING : RsvpStatus.CONFIRMED;
  if (existing.amountPaid >= tx.amount && existing.status === targetStatus) {
    return existing;
  }

  return prisma.rsvp.update({
    where: { id: rsvpId },
    data: {
      amountPaid: tx.amount,
      status: targetStatus,
    },
  });
}

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`payments:verify:${ip}`, {
      limit: 60,
      windowMs: 10 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitResponse(limit);
    }

    const { searchParams } = new URL(req.url);
    const transactionId = searchParams.get("transactionId")?.trim();
    if (!transactionId || transactionId.length > 100) {
      return NextResponse.json({ error: "transactionId is required" }, { status: 400 });
    }

    let tx = await prisma.paymentTransaction.findUnique({
      where: { transactionId },
    });
    if (!tx) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    let simulated = false;
    if (tx.status === PaymentStatus.PENDING) {
      const check = await verifyPayunitStatus(transactionId);
      simulated = check.simulated;
      if (!check.simulated && check.status !== tx.status) {
        tx = await prisma.paymentTransaction.update({
          where: { id: tx.id },
          data: {
            status: check.status,
            paidAt: check.status === PaymentStatus.SUCCESS ? new Date() : null,
          },
        });
      }
    }

    const rsvp = await finalizePaidRsvpIfApplicable(tx);

    // Return sanitized receipt fields only (never expose rawInitResponse, rawWebhookPayload, or internal metadata)
    return NextResponse.json({
      transaction: {
        id: tx.id,
        transactionId: tx.transactionId,
        eventId: tx.eventId,
        planCode: tx.planCode,
        amount: tx.amount,
        currency: tx.currency,
        provider: tx.provider,
        paymentChannel: tx.paymentChannel,
        status: tx.status,
        paidAt: tx.paidAt,
        createdAt: tx.createdAt,
      },
      rsvp: rsvp
        ? {
            id: rsvp.id,
            referenceCode: rsvp.referenceCode,
            ticketToken: rsvp.ticketToken,
            guestName: rsvp.guestName,
            guestEmail: rsvp.guestEmail,
            ticketCount: rsvp.ticketCount,
            amountPaid: rsvp.amountPaid,
            status: rsvp.status,
          }
        : null,
      simulated,
    });
  } catch (error) {
    console.error("GET /api/payments/verify error:", error);
    return NextResponse.json({ error: "Failed to verify payment" }, { status: 500 });
  }
}

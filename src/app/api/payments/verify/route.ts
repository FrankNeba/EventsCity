import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus, RsvpStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyPayunitStatus } from "@/lib/payunit";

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
    // Organizer event plan payment updates planCode, activates org subdomain (>= 2,000 XAF), and features (>= 5,000 XAF)
    if (tx.eventId && tx.planCode && tx.planCode !== "EVENT_TICKET") {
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
    const { searchParams } = new URL(req.url);
    const transactionId = searchParams.get("transactionId")?.trim();
    if (!transactionId) {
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
    return NextResponse.json({ transaction: tx, rsvp, simulated });
  } catch (error) {
    console.error("GET /api/payments/verify error:", error);
    return NextResponse.json({ error: "Failed to verify payment" }, { status: 500 });
  }
}

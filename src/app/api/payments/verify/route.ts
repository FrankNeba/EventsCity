import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyPayunitStatus } from "@/lib/payunit";
import { finalizePaymentTransaction } from "@/lib/payment-fulfillment";
import { getCanonicalOrigin, getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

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

    const existing = await prisma.paymentTransaction.findUnique({
      where: { transactionId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    let simulated = false;
    let nextStatus = existing.status;
    let returnedAmount: number | undefined;
    let returnedCurrency: string | undefined;
    let paymentChannel: string | undefined;

    if (existing.status === PaymentStatus.PENDING) {
      // Check if reservation expired before calling gateway
      const check = await verifyPayunitStatus(transactionId);
      simulated = check.simulated;
      if (!check.simulated && !check.networkError) {
        nextStatus = check.status;
        returnedAmount = check.returnedAmount;
        returnedCurrency = check.returnedCurrency;
        paymentChannel = check.paymentChannel;
      }
      if (
        nextStatus === PaymentStatus.PENDING &&
        existing.expiresAt &&
        existing.expiresAt.getTime() < Date.now()
      ) {
        nextStatus = PaymentStatus.EXPIRED;
      }
    }

    const finalized = await finalizePaymentTransaction({
      transactionId,
      nextStatus,
      returnedAmount,
      returnedCurrency,
      paymentChannel,
      origin: getCanonicalOrigin(req),
    });

    if (!finalized.ok || !finalized.transaction) {
      return NextResponse.json(
        { error: finalized.error || "Verification failed" },
        { status: finalized.amountMismatch ? 400 : 404 }
      );
    }

    const tx = finalized.transaction;
    const rsvp = finalized.rsvp;

    return NextResponse.json({
      transaction: {
        id: tx.id,
        transactionId: tx.transactionId,
        eventId: tx.eventId,
        organizationId: tx.organizationId,
        planCode: tx.planCode,
        amount: tx.amount,
        grossAmount: tx.grossAmount,
        gatewayFee: tx.gatewayFee,
        platformFee: tx.platformFee,
        netOrganizerAmount: tx.netOrganizerAmount,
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
            guestPhone: rsvp.guestPhone,
            ticketCount: rsvp.ticketCount,
            amountPaid: rsvp.amountPaid,
            status: rsvp.status,
            tickets: rsvp.tickets.map((t) => ({
              id: t.id,
              ticketNumber: t.ticketNumber,
              ticketToken: t.ticketToken,
              referenceCode: t.referenceCode,
              holderName: t.holderName,
            })),
          }
        : null,
      simulated,
    });
  } catch (error) {
    console.error("GET /api/payments/verify error:", error);
    return NextResponse.json({ error: "Failed to verify payment" }, { status: 500 });
  }
}

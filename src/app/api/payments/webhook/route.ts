import { NextRequest, NextResponse } from "next/server";
import {
  mapPayunitStatus,
  verifyPayunitStatus,
  verifyPayunitWebhookSignature,
} from "@/lib/payunit";
import { finalizePaymentTransaction } from "@/lib/payment-fulfillment";
import { getCanonicalOrigin, getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`payments:webhook:${ip}`, {
      limit: 120,
      windowMs: 5 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitResponse(limit, "Webhook rate limit exceeded");
    }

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

    const nested = (payload.data as Record<string, unknown> | undefined) || {};
    const transactionId = String(
      payload.transaction_id || nested.transaction_id || ""
    ).trim();

    if (!transactionId || transactionId.length > 100) {
      return NextResponse.json({ error: "Missing transaction_id" }, { status: 400 });
    }

    const rawStatus = String(
      payload.transaction_status ||
        payload.status ||
        nested.transaction_status ||
        "PENDING"
    );
    let nextStatus = mapPayunitStatus(rawStatus);
    let returnedAmount: number | undefined;
    let returnedCurrency: string | undefined;
    let paymentChannel =
      (payload.payment_gateway as string | undefined) ||
      (nested.payment_gateway as string | undefined) ||
      (payload.channel as string | undefined) ||
      null;

    // Server-to-server verification whenever PayUnit live keys are configured
    const serverCheck = await verifyPayunitStatus(transactionId);
    if (!serverCheck.simulated) {
      if (serverCheck.networkError) {
        return NextResponse.json(
          { error: "Temporary gateway verification error — please retry webhook" },
          { status: 503 }
        );
      }
      nextStatus = serverCheck.status;
      returnedAmount = serverCheck.returnedAmount;
      returnedCurrency = serverCheck.returnedCurrency;
      paymentChannel = serverCheck.paymentChannel || paymentChannel;
    } else if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Cannot process simulated webhook in production" },
        { status: 503 }
      );
    }

    const result = await finalizePaymentTransaction({
      transactionId,
      nextStatus,
      returnedAmount,
      returnedCurrency,
      paymentChannel,
      rawWebhookPayload: payload,
      origin: getCanonicalOrigin(req),
    });

    if (!result.ok) {
      const status = result.amountMismatch ? 400 : 404;
      return NextResponse.json({ error: result.error }, { status });
    }

    return NextResponse.json({
      ok: true,
      idempotent: Boolean(result.idempotent),
      transaction: result.transaction
        ? {
            id: result.transaction.id,
            transactionId: result.transaction.transactionId,
            status: result.transaction.status,
            paidAt: result.transaction.paidAt,
          }
        : null,
    });
  } catch (error) {
    console.error("POST /api/payments/webhook error:", error);
    return NextResponse.json({ error: "Webhook processing error" }, { status: 500 });
  }
}

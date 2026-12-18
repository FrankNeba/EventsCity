import crypto from "crypto";
import { PaymentStatus } from "@prisma/client";

export interface PayunitConfig {
  apiKey: string;
  apiUser: string;
  apiPassword: string;
  mode: "sandbox" | "live";
  baseUrl: string;
  returnUrl: string;
  notifyUrl: string;
  webhookSecret: string;
  paymentsEnabled: boolean;
  isConfigured: boolean;
}

export function getPayunitCallbackOrigin(requestOrigin: string): string {
  if (requestOrigin.startsWith("https://")) {
    return requestOrigin.replace(/\/+$/, "");
  }
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
  if (appUrl.startsWith("https://")) {
    return appUrl;
  }
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "eventscity.online")
    .split(":")[0]
    .trim();
  return `https://${rootDomain}`;
}

export function getPayunitConfig(): PayunitConfig {
  const apiKey = process.env.PAYUNIT_API_KEY || "";
  const apiUser = process.env.PAYUNIT_API_USER || "";
  const apiPassword = process.env.PAYUNIT_API_PASSWORD || "";
  const mode = process.env.PAYUNIT_MODE === "live" ? "live" : "sandbox";
  const baseUrl = (process.env.PAYUNIT_BASE_URL || "https://gateway.payunit.net").replace(/\/+$/, "");
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const returnUrl = process.env.PAYUNIT_RETURN_URL || `${appUrl}/dashboard/billing`;
  const notifyUrl = process.env.PAYUNIT_NOTIFY_URL || `${appUrl}/api/payments/webhook`;
  const webhookSecret = process.env.PAYUNIT_WEBHOOK_SECRET || "";
  const paymentsEnabled = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true";

  const isConfigured =
    Boolean(apiKey && apiUser && apiPassword) &&
    !apiKey.includes("placeholder") &&
    !apiUser.includes("placeholder") &&
    !apiPassword.includes("placeholder");

  return {
    apiKey,
    apiUser,
    apiPassword,
    mode,
    baseUrl,
    returnUrl,
    notifyUrl,
    webhookSecret,
    paymentsEnabled,
    isConfigured,
  };
}

function buildBasicAuthHeader(apiUser: string, apiPassword: string): string {
  const encoded = Buffer.from(`${apiUser}:${apiPassword}`).toString("base64");
  return `Basic ${encoded}`;
}

export interface PayunitInitRequest {
  transactionId: string;
  totalAmount: number;
  currency: string;
  returnUrl?: string;
  notifyUrl?: string;
  paymentCountry?: string;
}

export interface PayunitInitResult {
  success: boolean;
  simulated: boolean;
  checkoutUrl: string;
  payunitTransactionId?: string;
  raw: Record<string, unknown>;
  message?: string;
}

export async function initializePayunitGateway(
  params: PayunitInitRequest
): Promise<PayunitInitResult> {
  const cfg = getPayunitConfig();
  const returnUrl = params.returnUrl || cfg.returnUrl;
  const notifyUrl = params.notifyUrl || cfg.notifyUrl;

  // When PayUnit credentials are placeholders or payments are in free launch mode,
  // return a deterministic sandbox-ready response without failing.
  if (!cfg.isConfigured) {
    return {
      success: true,
      simulated: true,
      checkoutUrl: `${returnUrl}?tx=${encodeURIComponent(params.transactionId)}&mode=sandbox_ready`,
      payunitTransactionId: `PU_SIM_${params.transactionId}`,
      raw: {
        status: "SUCCESS",
        statusCode: 200,
        message: "PayUnit backend ready (placeholder credentials detected — running in local sandbox simulation)",
        data: {
          transaction_id: params.transactionId,
          transaction_url: `${returnUrl}?tx=${encodeURIComponent(params.transactionId)}&mode=sandbox_ready`,
          mode: cfg.mode,
        },
      },
    };
  }

  const endpoint = `${cfg.baseUrl}/api/gateway/initialize`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "EventsCity/1.0",
      Authorization: buildBasicAuthHeader(cfg.apiUser, cfg.apiPassword),
      "x-api-key": cfg.apiKey,
      mode: cfg.mode,
    },
    body: JSON.stringify({
      total_amount: params.totalAmount,
      currency: params.currency,
      transaction_id: params.transactionId,
      return_url: returnUrl,
      notify_url: notifyUrl,
      payment_country: params.paymentCountry || "CM",
    }),
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  const nested = (data.data as Record<string, unknown> | undefined) || {};
  const checkoutUrl =
    (nested.transaction_url as string | undefined) ||
    (data.transaction_url as string | undefined) ||
    "";

  if (!response.ok || !checkoutUrl) {
    return {
      success: false,
      simulated: false,
      checkoutUrl: "",
      raw: data,
      message: (data.message as string | undefined) || `PayUnit gateway error (${response.status})`,
    };
  }

  return {
    success: true,
    simulated: false,
    checkoutUrl,
    payunitTransactionId: (nested.t_id as string | undefined) || (nested.transaction_id as string | undefined),
    raw: data,
  };
}

export async function verifyPayunitStatus(transactionId: string): Promise<{
  status: PaymentStatus;
  raw: Record<string, unknown>;
  simulated: boolean;
}> {
  const cfg = getPayunitConfig();
  if (!cfg.isConfigured) {
    return {
      status: PaymentStatus.PENDING,
      simulated: true,
      raw: {
        message: "PayUnit sandbox simulation — configure real PAYUNIT_API_* keys for live status polling",
        transaction_id: transactionId,
      },
    };
  }

  const endpoint = `${cfg.baseUrl}/api/gateway/paymentstatus/${encodeURIComponent(transactionId)}`;
  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "User-Agent": "EventsCity/1.0",
      Authorization: buildBasicAuthHeader(cfg.apiUser, cfg.apiPassword),
      "x-api-key": cfg.apiKey,
      mode: cfg.mode,
    },
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  const nested = (data.data as Record<string, unknown> | undefined) || {};
  const rawStatus = String(
    nested.transaction_status || data.transaction_status || data.status || "PENDING"
  );

  return {
    status: mapPayunitStatus(rawStatus),
    raw: data,
    simulated: false,
  };
}

export function mapPayunitStatus(rawStatus: string): PaymentStatus {
  const normalized = rawStatus.trim().toUpperCase();
  if (["SUCCESS", "SUCCESSFUL", "COMPLETED", "PAID"].includes(normalized)) {
    return PaymentStatus.SUCCESS;
  }
  if (["FAILED", "FAIL", "ERROR", "DECLINED"].includes(normalized)) {
    return PaymentStatus.FAILED;
  }
  if (["CANCELLED", "CANCELED"].includes(normalized)) {
    return PaymentStatus.CANCELLED;
  }
  if (["EXPIRED", "TIMEOUT"].includes(normalized)) {
    return PaymentStatus.EXPIRED;
  }
  return PaymentStatus.PENDING;
}

export function verifyPayunitWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): { valid: boolean; reason?: string } {
  const cfg = getPayunitConfig();
  const hasRealSecret = Boolean(
    cfg.webhookSecret && !cfg.webhookSecret.includes("placeholder")
  );

  if (hasRealSecret) {
    if (!signatureHeader) {
      return { valid: false, reason: "Missing webhook signature header" };
    }
    const expected = crypto
      .createHmac("sha256", cfg.webhookSecret)
      .update(rawBody)
      .digest("hex");
    const provided = signatureHeader.trim();
    const expectedBuf = Buffer.from(expected, "utf8");
    const providedBuf = Buffer.from(provided, "utf8");
    if (expectedBuf.length !== providedBuf.length) {
      return { valid: false, reason: "Invalid webhook signature length" };
    }
    try {
      const ok = crypto.timingSafeEqual(expectedBuf, providedBuf);
      return ok ? { valid: true } : { valid: false, reason: "Webhook signature mismatch" };
    } catch {
      return { valid: false, reason: "Signature comparison error" };
    }
  }

  // No real webhook secret configured:
  // If PayUnit API is live-configured, we still verify status server-to-server in the webhook handler.
  if (cfg.isConfigured) {
    return { valid: true };
  }

  // Simulated sandbox mode: NEVER allow unsigned forged webhooks in production!
  if (process.env.NODE_ENV === "production") {
    return {
      valid: false,
      reason: "PayUnit webhook secret not configured in production",
    };
  }

  // Dev/test simulation only
  return { valid: true };
}

import crypto from "crypto";
import { PaymentStatus } from "@prisma/client";

const PAYUNIT_TIMEOUT_MS = 12_000;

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

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = PAYUNIT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export interface PayunitInitRequest {
  transactionId: string;
  totalAmount: number;
  currency: string;
  returnUrl?: string;
  notifyUrl?: string;
  paymentCountry?: string;
  description?: string;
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

  if (!cfg.isConfigured) {
    return {
      success: true,
      simulated: true,
      checkoutUrl: `${returnUrl}${returnUrl.includes("?") ? "&" : "?"}tx=${encodeURIComponent(
        params.transactionId
      )}&mode=sandbox_ready`,
      payunitTransactionId: `PU_SIM_${params.transactionId}`,
      raw: {
        status: "SUCCESS",
        statusCode: 200,
        message:
          "PayUnit sandbox simulation — configure real PAYUNIT_API_* credentials for live MoMo/OM checkout",
        data: {
          transaction_id: params.transactionId,
          total_amount: params.totalAmount,
          currency: params.currency,
          mode: cfg.mode,
        },
      },
    };
  }

  const endpoint = `${cfg.baseUrl}/api/gateway/initialize`;
  try {
    const response = await fetchWithTimeout(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "EventsCity/2.0",
        Authorization: buildBasicAuthHeader(cfg.apiUser, cfg.apiPassword),
        "x-api-key": cfg.apiKey,
        mode: cfg.mode,
      },
      body: JSON.stringify({
        total_amount: Math.round(params.totalAmount),
        currency: params.currency,
        transaction_id: params.transactionId,
        return_url: returnUrl,
        notify_url: notifyUrl,
        payment_country: params.paymentCountry || "CM",
        ...(params.description ? { description: params.description.slice(0, 140) } : {}),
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
        message:
          (data.message as string | undefined) ||
          `PayUnit gateway error (${response.status})`,
      };
    }

    return {
      success: true,
      simulated: false,
      checkoutUrl,
      payunitTransactionId:
        (nested.t_id as string | undefined) ||
        (nested.transaction_id as string | undefined),
      raw: data,
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return {
      success: false,
      simulated: false,
      checkoutUrl: "",
      raw: { error: isTimeout ? "PAYUNIT_TIMEOUT" : "PAYUNIT_NETWORK_ERROR" },
      message: isTimeout
        ? "Payment gateway timed out. Please try again in a moment."
        : "Could not reach payment gateway. Please check your connection and try again.",
    };
  }
}

export interface PayunitVerifyResult {
  status: PaymentStatus;
  returnedAmount?: number;
  returnedCurrency?: string;
  paymentChannel?: string;
  raw: Record<string, unknown>;
  simulated: boolean;
  networkError?: boolean;
}

export async function verifyPayunitStatus(
  transactionId: string
): Promise<PayunitVerifyResult> {
  const cfg = getPayunitConfig();
  if (!cfg.isConfigured) {
    return {
      status: PaymentStatus.PENDING,
      simulated: true,
      raw: {
        message:
          "PayUnit sandbox simulation — configure real PAYUNIT_API_* keys for live status polling",
        transaction_id: transactionId,
      },
    };
  }

  const endpoint = `${cfg.baseUrl}/api/gateway/paymentstatus/${encodeURIComponent(
    transactionId
  )}`;
  try {
    const response = await fetchWithTimeout(endpoint, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "EventsCity/2.0",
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

    const rawAmount =
      nested.transaction_amount ??
      nested.total_amount ??
      data.transaction_amount ??
      data.total_amount;
    const parsedAmount =
      rawAmount !== undefined && rawAmount !== null && !Number.isNaN(Number(rawAmount))
        ? Math.round(Number(rawAmount))
        : undefined;

    const rawCurrency =
      (nested.transaction_currency as string | undefined) ||
      (nested.currency as string | undefined) ||
      (data.currency as string | undefined);

    const paymentChannel =
      (nested.transaction_gateway as string | undefined) ||
      (nested.payment_gateway as string | undefined) ||
      (data.payment_gateway as string | undefined);

    return {
      status: mapPayunitStatus(rawStatus),
      returnedAmount: parsedAmount,
      returnedCurrency: rawCurrency ? rawCurrency.toUpperCase() : undefined,
      paymentChannel,
      raw: data,
      simulated: false,
    };
  } catch (err) {
    console.error("PayUnit status verify error:", err);
    return {
      status: PaymentStatus.PENDING,
      raw: { error: "PAYUNIT_VERIFY_NETWORK_ERROR" },
      simulated: false,
      networkError: true,
    };
  }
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
  if (["REFUNDED", "REVERSED"].includes(normalized)) {
    return PaymentStatus.REFUNDED;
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

  // If PayUnit API is live-configured without a webhook secret, we still verify
  // transaction status & amount strictly server-to-server inside the rate-limited webhook handler.
  if (cfg.isConfigured) {
    return { valid: true };
  }

  if (process.env.NODE_ENV === "production") {
    return {
      valid: false,
      reason: "PayUnit webhook secret not configured in production",
    };
  }

  return { valid: true };
}

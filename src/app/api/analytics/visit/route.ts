import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const visitSchema = z.object({
  path: z.string().trim().min(1).max(300),
  referrer: z.string().trim().max(500).optional().nullable(),
});

const BOT_PATTERN =
  /bot|crawler|spider|crawling|headlesschrome|lighthouse|pingdom|uptimerobot|curl|wget|python-requests|go-http-client|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot/i;

const regionNames =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames !== "undefined"
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

function resolveCountry(req: NextRequest): { code: string; name: string; city: string | null } {
  const headerCandidates = [
    req.headers.get("x-vercel-ip-country"),
    req.headers.get("cf-ipcountry"),
    req.headers.get("x-country-code"),
    req.headers.get("cloudfront-viewer-country"),
    req.headers.get("x-appengine-country"),
    req.headers.get("fastly-client-country"),
    req.headers.get("x-geo-country"),
  ];

  let code = "";
  for (const raw of headerCandidates) {
    const clean = (raw || "").trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(clean) && clean !== "XX" && clean !== "T1") {
      code = clean;
      break;
    }
  }

  // Fallback: infer locale country from Accept-Language (e.g., en-CM, fr-FR, en-US) when no CDN geo header is present
  if (!code) {
    const acceptLang = req.headers.get("accept-language") || "";
    const match = acceptLang.match(/[a-z]{2,3}-([A-Z]{2})\b/);
    if (match && match[1]) {
      code = match[1].toUpperCase();
    }
  }

  if (!code) {
    code = "XX";
  }

  let name = "Unknown / Local";
  if (code !== "XX") {
    try {
      name = regionNames?.of(code) || code;
    } catch {
      name = code;
    }
  }

  const rawCity =
    req.headers.get("x-vercel-ip-city") ||
    req.headers.get("cf-ipcity") ||
    req.headers.get("x-geo-city") ||
    null;

  let city: string | null = null;
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity).trim().slice(0, 80) || null;
    } catch {
      city = rawCity.trim().slice(0, 80) || null;
    }
  }

  return { code, name, city };
}

function parseUserAgent(ua: string): { deviceType: string; browser: string } {
  const lower = ua.toLowerCase();
  let deviceType = "desktop";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    deviceType = "tablet";
  } else if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) {
    deviceType = "mobile";
  }

  let browser = "Other";
  if (lower.includes("edg/") || lower.includes("edge/")) browser = "Edge";
  else if (lower.includes("opr/") || lower.includes("opera")) browser = "Opera";
  else if (lower.includes("firefox/")) browser = "Firefox";
  else if (lower.includes("chrome/") || lower.includes("crios/")) browser = "Chrome";
  else if (lower.includes("safari/")) browser = "Safari";

  return { deviceType, browser };
}

function extractReferrerHost(referrer: string | null | undefined, ownHost: string): string | null {
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    const host = url.hostname.toLowerCase();
    if (!host || host === ownHost.split(":")[0].toLowerCase()) return null;
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`analytics:visit:${ip}`, {
      limit: 120,
      windowMs: 5 * 60 * 1000,
    });
    if (!rate.allowed) {
      return rateLimitResponse(rate);
    }

    const ua = req.headers.get("user-agent") || "";
    if (!ua || BOT_PATTERN.test(ua)) {
      return NextResponse.json({ ok: true, ignored: "bot" });
    }

    const body = await req.json().catch(() => null);
    const parsed = visitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid visit payload" }, { status: 400 });
    }

    let normalizedPath = parsed.data.path.split("?")[0].split("#")[0].trim();
    if (!normalizedPath.startsWith("/")) {
      normalizedPath = `/${normalizedPath}`;
    }
    normalizedPath = normalizedPath.slice(0, 200);

    // Do not track internal admin or API endpoints
    if (
      normalizedPath.startsWith("/admin") ||
      normalizedPath.startsWith("/api") ||
      normalizedPath.startsWith("/_next")
    ) {
      return NextResponse.json({ ok: true, ignored: "internal" });
    }

    const { code, name, city } = resolveCountry(req);
    const { deviceType, browser } = parseUserAgent(ua);
    const referrerHost = extractReferrerHost(
      parsed.data.referrer,
      req.headers.get("host") || ""
    );

    // Privacy-preserving daily rotating visitor hash (never persists raw IP PII)
    const dayBucket = new Date().toISOString().slice(0, 10);
    const salt = process.env.JWT_SECRET || "eventscity-analytics-salt";
    const visitorHash = crypto
      .createHash("sha256")
      .update(`${salt}|${dayBucket}|${ip}|${ua.slice(0, 120)}`)
      .digest("hex")
      .slice(0, 24);

    const sessionUser = await getSessionUser().catch(() => null);

    await prisma.webVisit.create({
      data: {
        path: normalizedPath,
        countryCode: code,
        countryName: name,
        city,
        referrerHost,
        deviceType,
        browser,
        visitorHash,
        userId: sessionUser?.id || null,
      },
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("POST /api/analytics/visit error:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

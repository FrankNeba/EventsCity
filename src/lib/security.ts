import type { NextRequest } from "next/server";
import { z } from "zod";

/**
 * Escape untrusted strings before interpolating into HTML (e.g. email templates).
 */
export function escapeHtml(input: string | null | undefined): string {
  const str = String(input ?? "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Validate and sanitize external/internal URLs to block javascript:, data:, vbscript:, etc.
 */
export function isSafeUrl(
  raw: string | null | undefined,
  options: { allowRelativeFiles?: boolean; allowRelativePaths?: boolean } = {}
): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;

  // Reject control characters or whitespace tricks
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return false;

  if (options.allowRelativePaths) {
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
      return true;
    }
  } else if (options.allowRelativeFiles) {
    if (trimmed.startsWith("/api/files/") && !trimmed.includes("..")) {
      return true;
    }
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function sanitizeHref(
  raw: string | null | undefined,
  fallback = "#"
): string {
  if (!raw) return fallback;
  return isSafeUrl(raw, { allowRelativePaths: true }) ? raw.trim() : fallback;
}

export const optionalSafeUrlSchema = z
  .string()
  .trim()
  .max(400)
  .refine((val) => isSafeUrl(val), "URL must start with http:// or https://")
  .optional()
  .nullable()
  .or(z.literal(""));

export const optionalSafeCtaUrlSchema = z
  .string()
  .trim()
  .max(400)
  .refine(
    (val) => isSafeUrl(val, { allowRelativePaths: true }),
    "URL must start with https://, http://, or /"
  )
  .optional()
  .nullable()
  .or(z.literal(""));

export const optionalMediaUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => isSafeUrl(val, { allowRelativeFiles: true }),
    "Image URL must be a valid https://, http://, or uploaded /api/files/ path"
  )
  .optional()
  .nullable()
  .or(z.literal(""));

/**
 * Derive a trusted canonical application origin to prevent Host Header Injection
 * on password reset, email verification, and invitation links.
 */
export function getCanonicalOrigin(req?: NextRequest): string {
  const configuredAppUrl = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (configuredAppUrl && isSafeUrl(configuredAppUrl)) {
    // In local dev/test against localhost, prefer localhost origin if requested from localhost
    if (process.env.NODE_ENV !== "production" && req) {
      const reqOrigin = req.nextUrl.origin;
      if (
        reqOrigin.startsWith("http://localhost:") ||
        reqOrigin.startsWith("http://127.0.0.1:")
      ) {
        return reqOrigin;
      }
    }
    return configuredAppUrl;
  }

  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "")
    .split(":")[0]
    .trim()
    .toLowerCase();
  if (process.env.NODE_ENV === "production" && rootDomain) {
    return `https://${rootDomain}`;
  }

  if (req) {
    const reqOrigin = req.nextUrl.origin;
    if (isSafeUrl(reqOrigin)) {
      return reqOrigin.replace(/\/+$/, "");
    }
  }

  return rootDomain ? `https://${rootDomain}` : "http://localhost:3000";
}

/**
 * Neutralize CSV formula injection (Excel/LibreOffice DDE) and quote properly.
 */
export function escapeCsvCell(val: unknown): string {
  let str = String(val ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function sanitizeFilenameSegment(input: string, fallback = "export"): string {
  const clean = input
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return clean || fallback;
}

/**
 * Verify image binary magic bytes so spoofed MIME headers (e.g. HTML/SVG uploaded as PNG) are blocked.
 */
export function detectImageMagicBytes(
  buffer: Buffer
): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: "image/png", ext: ".png" };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: ".jpg" };
  }

  // GIF: GIF87a or GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return { mime: "image/gif", ext: ".gif" };
  }

  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { mime: "image/webp", ext: ".webp" };
  }

  return null;
}

/**
 * Extract best-effort client IP from trusted proxy headers.
 */
export function getClientIp(req: NextRequest): string {
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  return "127.0.0.1";
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

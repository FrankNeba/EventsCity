"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

const ROOT_DOMAIN = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "eventscity.online")
  .split(":")[0]
  .trim();

export function resolveEventPublicUrl(
  slug: string,
  orgSlug?: string | null,
  subdomainActive = false
): string {
  if (orgSlug && subdomainActive) {
    return `https://${orgSlug}.${ROOT_DOMAIN}/events/${slug}`;
  }
  if (typeof window !== "undefined") {
    return `${window.location.origin}/events/${slug}`;
  }
  return `https://${ROOT_DOMAIN}/events/${slug}`;
}

export function resolveOrgPublicUrl(slug: string, subdomainActive = false): string {
  if (subdomainActive) {
    return `https://${slug}.${ROOT_DOMAIN}`;
  }
  if (typeof window !== "undefined") {
    return `${window.location.origin}/org/${slug}`;
  }
  return `https://${ROOT_DOMAIN}/org/${slug}`;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function CopyLinkButton({
  kind,
  slug,
  orgSlug,
  subdomainActive = false,
  url,
  label = "Copy Link",
  copiedLabel = "Copied!",
  title,
  compact = false,
  variant = "light",
  className = "",
  onCopied,
}: {
  kind?: "event" | "org";
  slug?: string;
  orgSlug?: string | null;
  subdomainActive?: boolean;
  url?: string;
  label?: string;
  copiedLabel?: string;
  title?: string;
  compact?: boolean;
  variant?: "light" | "dark";
  className?: string;
  onCopied?: (copiedUrl: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const targetUrl =
      url ||
      (kind === "org" && slug
        ? resolveOrgPublicUrl(slug, subdomainActive)
        : kind === "event" && slug
        ? resolveEventPublicUrl(slug, orgSlug, subdomainActive)
        : typeof window !== "undefined"
        ? window.location.href
        : "");
    if (!targetUrl) return;

    const ok = await copyTextToClipboard(targetUrl);
    if (ok) {
      setCopied(true);
      onCopied?.(targetUrl);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const defaultStyle =
    variant === "dark"
      ? copied
        ? "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black bg-emerald-500 text-white shadow-sm transition-colors cursor-pointer"
        : "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black bg-white/15 hover:bg-white/25 text-white border border-white/25 transition-colors cursor-pointer"
      : compact
      ? `inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
          copied
            ? "bg-emerald-50 border-emerald-300 text-emerald-800"
            : "bg-white border-orange-200 text-slate-700 hover:bg-orange-50 hover:text-sage-900"
        }`
      : `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
          copied
            ? "bg-emerald-50 border-emerald-300 text-emerald-800"
            : "bg-white border-orange-200 text-slate-700 hover:bg-orange-50 hover:text-sage-900"
        }`;

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={title || `Copy ${label.toLowerCase()}`}
      className={className || defaultStyle}
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Copy className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

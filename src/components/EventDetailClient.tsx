"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toPng } from "html-to-image";
import QRCode from "qrcode";
import { getContrastTextColor, hexToRgba, resolveEventBrandColors } from "@/lib/brand-colors";
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Megaphone,
  Mic,
  Phone,
  QrCode,
  Share2,
  Ticket,
  Users,
} from "lucide-react";
import { FlyerCanvas } from "./FlyerCanvas";
import { safeExternalHref } from "@/lib/url-safe";
import { CopyLinkButton } from "./CopyLinkButton";
import { downloadRegistrationPdfReceipt } from "@/lib/pdf-receipt";

interface SpeakerItem {
  id: string;
  name: string;
  role?: string | null;
  organization?: string | null;
  topic?: string | null;
  bio?: string | null;
  photoUrl?: string | null;
}

interface SponsorItem {
  id: string;
  name: string;
  tier: string;
  logoUrl?: string | null;
  websiteUrl?: string | null;
}

interface SessionItem {
  id: string;
  title: string;
  description?: string | null;
  startTime: string;
  endTime?: string | null;
  room?: string | null;
  speakerName?: string | null;
  imageUrl?: string | null;
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}

interface RegFieldItem {
  id: string;
  label: string;
  fieldKey: string;
  type: string;
  required: boolean;
  options: string[];
  helpText?: string | null;
}

interface CampaignItem {
  id: string;
  slug: string;
  title: string;
  headline: string;
  subheadline?: string | null;
  accentColor: string;
  generationsCount: number;
}

interface EventDetailProps {
  event: {
    id: string;
    slug: string;
    title: string;
    tagline?: string | null;
    description: string;
    category: string;
    format: string;
    status: string;
    theme: string;
    layout: string;
    accentColor?: string;
    secondaryColor?: string;
    coverImageUrl?: string | null;
    flyerBadge?: string | null;
    startDate: string;
    endDate?: string | null;
    timezone: string;
    isOnline: boolean;
    venueName?: string | null;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    onlineUrl?: string | null;
    isFree: boolean;
    ticketPrice: number;
    currency: string;
    capacity?: number | null;
    registrationOpen: boolean;
    approvalRequired: boolean;
    organizerName: string;
    organizerEmail?: string | null;
    organizerPhone?: string | null;
    websiteUrl?: string | null;
    tags: string[];
    viewsCount: number;
    sharesCount: number;
    organization?: {
      id: string;
      name: string;
      slug: string;
      brandColor?: string | null;
      secondaryColor?: string | null;
    } | null;
    speakers: SpeakerItem[];
    sponsors: SponsorItem[];
    sessions: SessionItem[];
    announcements: AnnouncementItem[];
    registrationFields: RegFieldItem[];
    campaigns: CampaignItem[];
    _count: {
      rsvps: number;
      bookmarks: number;
    };
  };
  initialBookmarked: boolean;
  isAuthenticated: boolean;
  referralCode?: string | null;
  orgUpcomingEvents?: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    startDate: string;
    city: string | null;
    isOnline: boolean;
  }>;
  orgPastEvents?: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    startDate: string;
    city: string | null;
    isOnline: boolean;
  }>;
}

export function EventDetailClient({
  event,
  initialBookmarked,
  isAuthenticated,
  referralCode,
  orgUpcomingEvents = [],
  orgPastEvents = [],
}: EventDetailProps) {
  const { primary: brandPrimary, secondary: brandSecondary } = resolveEventBrandColors({
    eventAccentColor: event.accentColor,
    eventSecondaryColor: event.secondaryColor,
    orgAccentColor: event.organization?.brandColor,
    orgSecondaryColor: event.organization?.secondaryColor,
  });
  const primaryText = getContrastTextColor(brandPrimary);
  const secondaryText = getContrastTextColor(brandSecondary);
  const brandTintBg = hexToRgba(brandPrimary, 0.07);
  const brandTintBorder = hexToRgba(brandPrimary, 0.24);
  const secondaryTintBg = hexToRgba(brandSecondary, 0.22);
  const flyerRef = useRef<HTMLDivElement>(null);
  const [rsvpCount, setRsvpCount] = useState(event._count.rsvps);
  const [sharesCount, setSharesCount] = useState(event.sharesCount);
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [shareUrl, setShareUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Registration form state
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [ticketCount, setTicketCount] = useState(1);
  const [notes, setNotes] = useState("");
  const [customAnswers, setCustomAnswers] = useState<Record<string, string | boolean>>({});
  const [consentGiven, setConsentGiven] = useState(true);
  const [payerPhone, setPayerPhone] = useState("");
  const [rsvpSubmitting, setRsvpSubmitting] = useState(false);
  const [rsvpResult, setRsvpResult] = useState<{
    referenceCode: string;
    ticketToken: string;
    status: string;
    qrUrl: string;
  } | null>(null);
  const [rsvpError, setRsvpError] = useState("");
  const [nowMs] = useState(() => Date.now());

  useEffect(() => {
    const url = `${window.location.origin}/events/${event.slug}`;
    QRCode.toDataURL(url, {
      width: 240,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((dataUrl) => {
        setShareUrl(url);
        setQrDataUrl(dataUrl);
      })
      .catch(() => {});

    const txId = new URLSearchParams(window.location.search).get("tx");
    if (txId) {
      fetch(`/api/payments/verify?transactionId=${encodeURIComponent(txId)}`)
        .then((r) => r.json())
        .then(async (data) => {
          if (data.transaction?.status === "SUCCESS" && data.rsvp) {
            const ticketQr = await QRCode.toDataURL(data.rsvp.ticketToken, {
              width: 240,
              margin: 1,
              color: { dark: "#0f172a", light: "#ffffff" },
            });
            setRsvpResult({
              referenceCode: data.rsvp.referenceCode,
              ticketToken: data.rsvp.ticketToken,
              status: data.rsvp.status,
              qrUrl: ticketQr,
            });
          } else if (data.transaction?.status && data.transaction.status !== "SUCCESS") {
            setRsvpError(
              `Payment status is ${data.transaction.status}. Complete checkout or try again.`
            );
          }
        })
        .catch(() => {});
    }
  }, [event.slug]);

  async function handleExportPng() {
    if (!flyerRef.current) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(flyerRef.current, { pixelRatio: 2.5, cacheBust: true });
      const link = document.createElement("a");
      link.download = `${event.slug}-flyer.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("PNG export failed:", err);
    } finally {
      setExporting(false);
    }
  }

  async function handleCopyLink() {
    const url = shareUrl || window.location.href;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
    fetch(`/api/events/${event.id}/share`, { method: "POST" })
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.sharesCount === "number") setSharesCount(d.sharesCount);
      })
      .catch(() => {});
  }

  async function handleNativeShare() {
    const url = shareUrl || window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: event.title,
          text: event.tagline || event.description.slice(0, 100),
          url,
        });
        fetch(`/api/events/${event.id}/share`, { method: "POST" }).catch(() => {});
      } catch {
        // cancelled
      }
    } else {
      handleCopyLink();
    }
  }

  async function handleBookmark() {
    if (!isAuthenticated) {
      window.location.href = `/login?next=/events/${event.slug}`;
      return;
    }
    const res = await fetch(`/api/events/${event.id}/bookmark`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setBookmarked(Boolean(data.bookmarked));
    }
  }

  async function handleRsvpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setRsvpError("");
    setRsvpSubmitting(true);
    try {
      const res = await fetch(`/api/events/${event.id}/rsvp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName,
          guestEmail,
          guestPhone,
          ticketCount,
          notes,
          customAnswers,
          consentGiven,
          referralCode,
          paymentConfirmed: !event.isFree && event.ticketPrice > 0 ? true : undefined,
          payerPhone: !event.isFree && event.ticketPrice > 0 ? payerPhone : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRsvpError(data.error || "Could not submit registration");
        return;
      }

      if (data.requiresPayment && data.checkoutUrl && !data.simulated) {
        window.location.href = data.checkoutUrl;
        return;
      }

      const ticketQr = await QRCode.toDataURL(data.rsvp.ticketToken, {
        width: 240,
        margin: 1,
        color: { dark: "#0f172a", light: "#ffffff" },
      });

      setRsvpResult({
        referenceCode: data.rsvp.referenceCode,
        ticketToken: data.rsvp.ticketToken,
        status: data.rsvp.status,
        qrUrl: ticketQr,
      });
      if (typeof data.totalRsvps === "number") {
        setRsvpCount(data.totalRsvps);
      }
    } catch {
      setRsvpError("Network error while submitting registration.");
    } finally {
      setRsvpSubmitting(false);
    }
  }

  const startStr = new Date(event.startDate).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const endStr = event.endDate
    ? new Date(event.endDate).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-8">
      {/* Top Breadcrumb + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-orange-200 text-sm font-bold text-slate-700 hover:bg-orange-50 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-sage-700" />
          Back to Discovery
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {event.campaigns[0] && (
            <Link
              href={`/c/${event.campaigns[0].slug}`}
              style={{ backgroundColor: brandSecondary, color: secondaryText }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-black shadow-sm transition-opacity hover:opacity-90"
            >
              <Megaphone className="w-4 h-4" />
              I Will Be There Flyer
            </Link>
          )}
          <button
            onClick={handleBookmark}
            style={
              bookmarked
                ? { backgroundColor: brandPrimary, borderColor: brandPrimary, color: primaryText }
                : undefined
            }
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
              bookmarked
                ? ""
                : "bg-white border-orange-200 text-slate-700 hover:bg-orange-50"
            }`}
          >
            <Bookmark className="w-4 h-4" />
            {bookmarked ? "Saved" : "Save"}
          </button>
          <button
            onClick={handleExportPng}
            disabled={exporting}
            style={{ backgroundColor: brandPrimary, color: primaryText }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold shadow-sm transition-opacity hover:opacity-90 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {exporting ? "Exporting..." : "Download Flyer PNG"}
          </button>
        </div>
      </div>

      {/* Cancellation Banner if Cancelled */}
      {event.status === "CANCELLED" && (
        <div className="rounded-2xl bg-rose-600 text-white p-5 font-bold flex items-center justify-between">
          <span>This event has been cancelled by the organizer.</span>
        </div>
      )}

      {/* Main Full-Width Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Flyer Preview + Share QR */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <FlyerCanvas ref={flyerRef} flyer={event} />

          <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <QrCode className="w-4 h-4 text-sage-700" />
                Share Event &amp; QR Code
              </h3>
              <span className="text-xs font-bold text-slate-500">
                {sharesCount} shares
              </span>
            </div>

            <div className="flex items-center gap-4">
              {qrDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={qrDataUrl}
                  alt="Event QR Code"
                  className="h-24 w-24 rounded-xl border border-orange-200 p-1 bg-white shrink-0"
                />
              ) : (
                <div className="h-24 w-24 rounded-xl bg-orange-50 border border-orange-200 shrink-0" />
              )}

              <div className="flex-1 min-w-0 space-y-2">
                <div className="text-xs text-slate-500 font-medium truncate bg-orange-50 border border-orange-200 rounded-lg px-2.5 py-1.5">
                  {shareUrl || `/events/${event.slug}`}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleCopyLink}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-orange-50 border border-orange-200 text-sage-900 text-xs font-bold hover:bg-orange-100 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copied ? "Copied" : "Copy"}
                  </button>
                  <button
                    onClick={handleNativeShare}
                    style={{ backgroundColor: brandPrimary, color: primaryText }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer hover:opacity-90 transition-opacity"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Event Details, Campaigns, Programme, Speakers, Sponsors, Registration */}
        <div className="lg:col-span-8 space-y-6">
          {/* Header & Description Card */}
          <div className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <span
                style={{ backgroundColor: brandPrimary, color: primaryText }}
                className="rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
              >
                {event.category}
              </span>
              <span className="rounded-full bg-cyan-100 text-cyan-900 border border-cyan-300 px-3 py-1 text-xs font-bold uppercase">
                {event.format}
              </span>
              <span className="rounded-full bg-sage-100 text-sage-900 border border-sage-300 px-3 py-1 text-xs font-bold">
                Free Entry
              </span>
              <span className="rounded-full bg-slate-100 text-slate-700 px-3 py-1 text-xs font-semibold">
                {event.viewsCount} views • {rsvpCount} registered
              </span>
            </div>

            <div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
                {event.title}
              </h1>
              {event.tagline && (
                <p className="mt-2 text-lg text-sage-800 font-semibold">
                  {event.tagline}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div
                style={{ backgroundColor: brandTintBg, borderColor: brandTintBorder }}
                className="rounded-2xl border p-4 flex items-start gap-3"
              >
                <Calendar className="w-5 h-5 shrink-0 mt-0.5" style={{ color: brandPrimary }} />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-sage-800">
                    Date &amp; Time ({event.timezone})
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900">
                    {startStr}
                  </div>
                  {endStr && (
                    <div className="text-xs text-slate-600 mt-0.5">
                      Ends: {endStr}
                    </div>
                  )}
                </div>
              </div>

              <div
                style={{ backgroundColor: brandTintBg, borderColor: brandTintBorder }}
                className="rounded-2xl border p-4 flex items-start gap-3"
              >
                {event.isOnline ? (
                  <Globe className="w-5 h-5 shrink-0 mt-0.5" style={{ color: brandPrimary }} />
                ) : (
                  <MapPin className="w-5 h-5 shrink-0 mt-0.5" style={{ color: brandPrimary }} />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-sage-800">
                    {event.isOnline || event.format === "VIRTUAL" || event.format === "HYBRID"
                      ? "Online Access"
                      : "Venue"}
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900">
                    {event.isOnline
                      ? "Virtual Event"
                      : event.venueName || event.city || "Location TBA"}
                  </div>
                  {!event.isOnline && (
                    <div className="text-xs text-slate-600 mt-0.5">
                      {[event.address, event.city, event.country].filter(Boolean).join(", ")}
                    </div>
                  )}
                  {(event.isOnline || event.format === "VIRTUAL" || event.format === "HYBRID") && (
                    <div className="mt-2">
                      {event.onlineUrl && /^https?:\/\//i.test(event.onlineUrl) ? (
                        <a
                          href={event.onlineUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ backgroundColor: brandPrimary, color: primaryText }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-opacity hover:opacity-90"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Join Online
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-orange-200 px-2.5 py-1 text-xs font-semibold text-slate-600">
                          Link coming soon
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <h2 className="text-lg font-extrabold text-slate-900">About This Event</h2>
              <p className="text-slate-700 leading-relaxed whitespace-pre-line text-sm sm:text-base">
                {event.description}
              </p>
            </div>

            {/* Organizer Card */}
            <div
              style={{ backgroundColor: secondaryTintBg, borderColor: brandTintBorder }}
              className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <div
                  style={{ backgroundColor: brandPrimary, color: primaryText }}
                  className="h-11 w-11 rounded-xl flex items-center justify-center font-black text-base"
                >
                  {event.organizerName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Organized By
                  </div>
                  <div className="text-base font-extrabold text-slate-900">
                    {event.organizerName}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-700">
                {event.organizerEmail && (
                  <a
                    href={`mailto:${event.organizerEmail}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-orange-200 hover:bg-orange-50"
                  >
                    <Mail className="w-3.5 h-3.5 text-sage-700" />
                    {event.organizerEmail}
                  </a>
                )}
                {event.organizerPhone && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-orange-200">
                    <Phone className="w-3.5 h-3.5 text-sage-700" />
                    {event.organizerPhone}
                  </span>
                )}
                {event.websiteUrl && safeExternalHref(event.websiteUrl, "") && (
                  <a
                    href={safeExternalHref(event.websiteUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-orange-200 hover:bg-orange-50 text-sage-800"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Website
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Active Campaigns Section */}
          {event.campaigns.length > 0 && (
            <div
              style={{ backgroundColor: brandPrimary, color: primaryText }}
              className="rounded-3xl p-6 sm:p-8 shadow-sm space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span
                    style={{ backgroundColor: brandSecondary, color: secondaryText }}
                    className="inline-block rounded-full px-3 py-0.5 text-xs font-black uppercase tracking-wider"
                  >
                    Participant Campaign
                  </span>
                  <h2 className="mt-2 text-2xl font-black">
                    {event.campaigns[0].headline} — Create Your Attendee Flyer
                  </h2>
                  <p className="text-sm opacity-90 mt-1">
                    Add your photo and name in your browser and download your personalized flyer. Photos are never saved.
                  </p>
                </div>
                <Link
                  href={`/c/${event.campaigns[0].slug}`}
                  style={{ backgroundColor: brandSecondary, color: secondaryText }}
                  className="shrink-0 inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-black text-sm shadow-sm transition-opacity hover:opacity-90"
                >
                  <Megaphone className="w-4 h-4" />
                  Open Generator
                </Link>
              </div>
            </div>
          )}

          {/* Announcements */}
          {event.announcements.length > 0 && (
            <div className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-4">
              <h2 className="text-xl font-black text-slate-900">Organizer Announcements</h2>
              <div className="space-y-3">
                {event.announcements.map((ann) => (
                  <div
                    key={ann.id}
                    className="rounded-2xl bg-orange-50 border border-orange-200 p-4"
                  >
                    <div className="font-extrabold text-slate-900 text-sm">{ann.title}</div>
                    <p className="text-xs sm:text-sm text-slate-700 mt-1">{ann.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Programme / Sessions */}
          {event.sessions.length > 0 && (
            <div className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-4">
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-sage-700" />
                Event Programme
              </h2>
              <div className="space-y-3">
                {event.sessions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {s.imageUrl && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={s.imageUrl}
                          alt={s.title}
                          className="h-14 w-14 rounded-xl object-cover border border-orange-200 shrink-0"
                        />
                      )}
                      <div className="space-y-1 min-w-0">
                        <div className="text-xs font-black text-sage-800 uppercase tracking-wider">
                          {s.startTime} {s.endTime ? `- ${s.endTime}` : ""} {s.room ? `• ${s.room}` : ""}
                        </div>
                        <div className="font-extrabold text-slate-900">{s.title}</div>
                        {s.description && (
                          <p className="text-xs text-slate-600">{s.description}</p>
                        )}
                      </div>
                    </div>
                    {s.speakerName && (
                      <span className="shrink-0 rounded-full bg-white border border-orange-200 px-3 py-1 text-xs font-bold text-slate-800">
                        {s.speakerName}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Speakers */}
          {event.speakers.length > 0 && (
            <div className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-4">
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <Mic className="w-5 h-5 text-sage-700" />
                Featured Speakers
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {event.speakers.map((sp) => (
                  <div
                    key={sp.id}
                    className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      {sp.photoUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={sp.photoUrl}
                          alt={sp.name}
                          className="h-12 w-12 rounded-xl object-cover border border-orange-200"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-xl bg-sage-700 text-white flex items-center justify-center font-black text-sm">
                          {sp.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-extrabold text-slate-900 truncate">{sp.name}</div>
                        <div className="text-xs font-semibold text-sage-800 truncate">
                          {[sp.role, sp.organization].filter(Boolean).join(" • ")}
                        </div>
                      </div>
                    </div>
                    {sp.topic && (
                      <div className="rounded-lg bg-white border border-orange-200 px-2.5 py-1 text-[11px] font-bold text-sage-900">
                        Topic: {sp.topic}
                      </div>
                    )}
                    {sp.bio && <p className="text-xs text-slate-600 leading-relaxed">{sp.bio}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sponsors */}
          {event.sponsors.length > 0 && (
            <div className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-4">
              <h2 className="text-xl font-black text-slate-900">Sponsors &amp; Partners</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {event.sponsors.map((sp) => (
                  <div
                    key={sp.id}
                    className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 text-center space-y-2 flex flex-col items-center justify-center"
                  >
                    {sp.logoUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={sp.logoUrl}
                        alt={sp.name}
                        className="h-12 max-w-[120px] object-contain"
                      />
                    )}
                    <div className="text-[10px] font-black uppercase tracking-wider text-sage-800">
                      {sp.tier}
                    </div>
                    <div className="font-extrabold text-slate-900 text-sm">{sp.name}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Registration / RSVP Form Card */}
          <div
            style={{ borderColor: brandPrimary }}
            className="rounded-3xl bg-white border-2 p-6 sm:p-8 shadow-sm space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2">
                  <Ticket className="w-6 h-6" style={{ color: brandPrimary }} />
                  Register for This Event
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  No account required. Instant confirmation, QR pass &amp; PDF receipt.
                </p>
              </div>
              <div
                style={{ backgroundColor: brandSecondary, borderColor: brandPrimary, color: secondaryText }}
                className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-black"
              >
                <Users className="w-4 h-4" style={{ color: secondaryText }} />
                {rsvpCount} {event.capacity ? `/ ${event.capacity}` : ""} already registered
              </div>
            </div>

            {!event.registrationOpen ||
            event.status === "CANCELLED" ||
            event.status === "COMPLETED" ||
            new Date(event.endDate || event.startDate).getTime() < nowMs ? (
              <div className="rounded-2xl bg-slate-100 border border-slate-200 p-6 text-center text-sm font-bold text-slate-700">
                {event.status === "COMPLETED" ||
                new Date(event.endDate || event.startDate).getTime() < nowMs
                  ? "This event has already passed. Registration is closed."
                  : "Registration is currently closed for this event."}
              </div>
            ) : rsvpResult ? (
              <div className="rounded-2xl bg-sage-50 border-2 border-sage-300 p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-7 h-7 text-sage-600 shrink-0" />
                  <div>
                    <h3 className="font-black text-sage-950 text-lg">
                      Registration {rsvpResult.status}
                    </h3>
                    <p className="text-sm text-sage-900 mt-0.5">
                      Reference Code:{" "}
                      <span className="font-mono font-black">{rsvpResult.referenceCode}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-5 bg-white rounded-2xl p-4 border border-sage-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={rsvpResult.qrUrl}
                    alt="Your Event QR Pass"
                    className="h-32 w-32 rounded-xl border border-orange-200 p-1"
                  />
                  <div className="space-y-1.5 text-xs text-slate-700">
                    <div className="font-black text-slate-900 text-sm">
                      Your Event-Day QR Check-In Pass
                    </div>
                    <p>
                      Present this QR code or reference code{" "}
                      <span className="font-mono font-bold text-sage-800">
                        {rsvpResult.referenceCode}
                      </span>{" "}
                      at the check-in desk.
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      Token: {rsvpResult.ticketToken}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        downloadRegistrationPdfReceipt({
                          eventTitle: event.title,
                          eventDate: startStr,
                          eventLocation: event.isOnline
                            ? "Live Online Event"
                            : [event.venueName, event.city].filter(Boolean).join(", ") || "TBA",
                          organizerName: event.organizerName,
                          guestName,
                          guestEmail,
                          referenceCode: rsvpResult.referenceCode,
                          ticketToken: rsvpResult.ticketToken,
                          ticketCount,
                          status: rsvpResult.status,
                        })
                      }
                      className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download PDF Receipt
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setRsvpResult(null)}
                  className="text-xs font-bold text-sage-800 underline cursor-pointer"
                >
                  Register another attendee
                </button>
              </div>
            ) : (
              <form onSubmit={handleRsvpSubmit} className="space-y-4">
                {rsvpError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
                    {rsvpError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Jordan Taylor"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="jordan@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Phone Number (Optional)
                    </label>
                    <input
                      type="tel"
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="+237 6XX XXX XXX"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Number of Passes
                    </label>
                    <select
                      value={ticketCount}
                      onChange={(e) => setTicketCount(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? "Pass" : "Passes"}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Custom Registration Fields */}
                {event.registrationFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    {event.registrationFields.map((field) => (
                      <div key={field.id} className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                          {field.label} {field.required ? "*" : ""}
                        </label>
                        {field.type === "DROPDOWN" ? (
                          <select
                            required={field.required}
                            value={String(customAnswers[field.fieldKey] || "")}
                            onChange={(e) =>
                              setCustomAnswers({ ...customAnswers, [field.fieldKey]: e.target.value })
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                          >
                            <option value="">Select...</option>
                            {field.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : field.type === "CHECKBOX" ? (
                          <label className="flex items-center gap-2 text-sm text-slate-700 pt-1">
                            <input
                              type="checkbox"
                              required={field.required}
                              checked={Boolean(customAnswers[field.fieldKey])}
                              onChange={(e) =>
                                setCustomAnswers({ ...customAnswers, [field.fieldKey]: e.target.checked })
                              }
                              style={{ accentColor: brandPrimary }}
                              className="h-4 w-4"
                            />
                            <span>Yes</span>
                          </label>
                        ) : (
                          <input
                            type="text"
                            required={field.required}
                            value={String(customAnswers[field.fieldKey] || "")}
                            onChange={(e) =>
                              setCustomAnswers({ ...customAnswers, [field.fieldKey]: e.target.value })
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Notes for Organizer (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Dietary needs, accessibility request, or question..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                  />
                </div>

                {!event.isFree && event.ticketPrice > 0 && (
                  <div
                    style={{ backgroundColor: brandTintBg, borderColor: brandPrimary }}
                    className="rounded-2xl border-2 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black uppercase tracking-wider text-sage-800">
                          Paid Ticket Checkout — MTN MoMo &amp; Orange Money
                        </div>
                        <div className="text-sm font-bold text-slate-900">
                          {event.ticketPrice.toLocaleString()} {event.currency} × {ticketCount}{" "}
                          {ticketCount === 1 ? "Pass" : "Passes"}
                        </div>
                      </div>
                      <div className="text-lg font-black text-sage-900">
                        Total: {(event.ticketPrice * ticketCount).toLocaleString()} {event.currency}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        MTN MoMo or Orange Money Number *
                      </label>
                      <input
                        type="tel"
                        required
                        value={payerPhone}
                        onChange={(e) => setPayerPhone(e.target.value)}
                        placeholder="+237 6XX XXX XXX (MTN MoMo or Orange Money)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sage-600"
                      />
                    </div>
                  </div>
                )}

                <label className="flex items-start gap-2.5 text-xs text-slate-600 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={consentGiven}
                    onChange={(e) => setConsentGiven(e.target.checked)}
                    style={{ accentColor: brandPrimary }}
                    className="mt-0.5 h-4 w-4"
                  />
                  <span>
                    I consent to sharing my registration details with {event.organizerName} for
                    event administration and check-in.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={rsvpSubmitting}
                  style={{ backgroundColor: brandPrimary, color: primaryText }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-black text-sm shadow-sm transition-opacity hover:opacity-90 cursor-pointer disabled:opacity-60"
                >
                  {rsvpSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      {!event.isFree && event.ticketPrice > 0
                        ? `Pay ${(event.ticketPrice * ticketCount).toLocaleString()} ${event.currency} & Register`
                        : "Confirm Free Registration"}
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Organization's Upcoming & Past Events */}
          {event.organization && (orgUpcomingEvents.length > 0 || orgPastEvents.length > 0) && (
            <div className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-black text-slate-900">
                  More Events by {event.organization.name}
                </h2>
                <div className="flex flex-wrap items-center gap-2.5">
                  <CopyLinkButton
                    kind="org"
                    slug={event.organization.slug}
                    label="Copy Org Link"
                    compact
                  />
                  <Link
                    href={`/org/${event.organization.slug}`}
                    style={{ color: brandPrimary }}
                    className="text-xs font-black hover:underline"
                  >
                    View All Organization Events →
                  </Link>
                </div>
              </div>

              {orgUpcomingEvents.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Upcoming Events
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {orgUpcomingEvents.map((ev) => (
                      <Link
                        key={ev.id}
                        href={`/events/${ev.slug}`}
                        className="rounded-2xl border border-orange-200 bg-orange-50/40 hover:bg-orange-50 p-4 space-y-1 transition-colors"
                      >
                        <div className="text-[11px] font-bold uppercase text-sage-800">
                          {ev.category} • {new Date(ev.startDate).toLocaleDateString()}
                        </div>
                        <div className="font-extrabold text-slate-900 text-sm">{ev.title}</div>
                        <div className="text-xs text-slate-500">
                          {ev.isOnline ? "Online" : ev.city || "Location TBA"}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {orgPastEvents.length > 0 && (
                <div className="space-y-3 pt-3 border-t border-orange-100">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Past Events
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {orgPastEvents.map((ev) => (
                      <Link
                        key={ev.id}
                        href={`/events/${ev.slug}`}
                        className="rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 p-4 space-y-1 transition-colors"
                      >
                        <div className="text-[11px] font-bold uppercase text-slate-500">
                          {ev.category} • {new Date(ev.startDate).toLocaleDateString()}
                        </div>
                        <div className="font-extrabold text-slate-800 text-sm">{ev.title}</div>
                        <div className="text-xs text-slate-500">
                          {ev.isOnline ? "Online" : ev.city || "Location TBA"}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

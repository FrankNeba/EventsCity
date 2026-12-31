"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { getContrastTextColor, hexToRgba, resolveEventBrandColors } from "@/lib/brand-colors";
import { calculateTicketFees } from "@/lib/fees";
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  Mic,
  Phone,
  Share2,
  ShieldCheck,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { FlyerCanvas } from "./FlyerCanvas";
import { safeExternalHref } from "@/lib/url-safe";
import { CopyLinkButton, resolveEventPublicUrl } from "./CopyLinkButton";
import { downloadRegistrationPdfReceipt } from "@/lib/pdf-receipt";

interface TicketTierItem {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  currency: string;
  quantity?: number | null;
}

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

interface IssuedTicketItem {
  id: string;
  ticketNumber: number;
  ticketToken: string;
  referenceCode: string;
  holderName: string;
  qrUrl: string;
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
    hasOnlineLink?: boolean;
    isFree: boolean;
    ticketPrice: number;
    currency: string;
    feeMode: "BUYER_PAYS" | "ORGANIZER_ABSORBS";
    isOrgPro?: boolean;
    capacity?: number | null;
    registrationOpen: boolean;
    approvalRequired: boolean;
    certificateEnabled?: boolean;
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
      subdomainActive?: boolean;
      brandColor?: string | null;
      secondaryColor?: string | null;
    } | null;
    ticketTiers?: TicketTierItem[];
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
  const brandTintBg = hexToRgba(brandPrimary, 0.06);
  const brandTintBorder = hexToRgba(brandPrimary, 0.22);

  const flyerRef = useRef<HTMLDivElement>(null);
  const [rsvpCount, setRsvpCount] = useState(event._count.rsvps);
  const [copied, setCopied] = useState(false);
  const [copiedJoin, setCopiedJoin] = useState(false);

  // Ultra-simple single-focus registration modal
  const [regModalOpen, setRegModalOpen] = useState(false);
  const tiers = useMemo(() => event.ticketTiers || [], [event.ticketTiers]);
  const [selectedTierId, setSelectedTierId] = useState<string>(tiers[0]?.id || "");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [ticketCount, setTicketCount] = useState(1);
  const [customAnswers, setCustomAnswers] = useState<Record<string, string | boolean>>({});
  const [rsvpSubmitting, setRsvpSubmitting] = useState(false);
  const [rsvpError, setRsvpError] = useState("");
  const [pendingTxNotice, setPendingTxNotice] = useState<{
    transactionId: string;
    message: string;
  } | null>(null);
  const [verifyingTx, setVerifyingTx] = useState(false);
  const [activeTicketIdx, setActiveTicketIdx] = useState(0);
  const [rsvpResult, setRsvpResult] = useState<{
    guestName: string;
    guestEmail: string;
    referenceCode: string;
    ticketToken: string;
    status: string;
    waitlisted?: boolean;
    tickets: IssuedTicketItem[];
  } | null>(null);

  const [nowMs] = useState(() => Date.now());
  const isOnlineOrHybrid =
    event.isOnline || event.format === "VIRTUAL" || event.format === "HYBRID";

  const selectedTier = tiers.find((t) => t.id === selectedTierId) || tiers[0] || null;
  const activeUnitPrice = selectedTier
    ? selectedTier.price
    : event.isFree
    ? 0
    : Math.round(event.ticketPrice);
  const activeCurrency = selectedTier?.currency || event.currency || "XAF";
  const isPaidSelection = activeUnitPrice > 0;

  const feeBreakdown = useMemo(
    () =>
      calculateTicketFees({
        unitPrice: activeUnitPrice,
        quantity: ticketCount,
        feeMode: event.feeMode || "BUYER_PAYS",
        isOrgPro: event.isOrgPro,
      }),
    [activeUnitPrice, ticketCount, event.feeMode, event.isOrgPro]
  );

  const minPrice = useMemo(() => {
    if (tiers.length > 0) {
      return Math.min(...tiers.map((t) => t.price));
    }
    return event.isFree ? 0 : Math.round(event.ticketPrice);
  }, [tiers, event.isFree, event.ticketPrice]);

  const isClosed =
    !event.registrationOpen ||
    event.status === "CANCELLED" ||
    event.status === "COMPLETED" ||
    new Date(event.endDate || event.startDate).getTime() < nowMs;

  async function hydrateTickets(
    rawTickets: Array<{
      id: string;
      ticketNumber: number;
      ticketToken: string;
      referenceCode: string;
      holderName: string;
    }>,
    fallbackToken: string,
    fallbackRef: string,
    fallbackName: string
  ): Promise<IssuedTicketItem[]> {
    const list =
      rawTickets.length > 0
        ? rawTickets
        : [
            {
              id: fallbackToken,
              ticketNumber: 1,
              ticketToken: fallbackToken,
              referenceCode: fallbackRef,
              holderName: fallbackName,
            },
          ];

    return Promise.all(
      list.map(async (t) => ({
        ...t,
        qrUrl: await QRCode.toDataURL(t.ticketToken, {
          width: 260,
          margin: 1,
          color: { dark: "#0f172a", light: "#ffffff" },
        }),
      }))
    );
  }

  async function verifyReturnedTransaction(txId: string) {
    setVerifyingTx(true);
    setRsvpError("");
    try {
      const res = await fetch(
        `/api/payments/verify?transactionId=${encodeURIComponent(txId)}`
      );
      const data = await res.json();
      if (data.transaction?.status === "SUCCESS" && data.rsvp) {
        const tickets = await hydrateTickets(
          data.rsvp.tickets || [],
          data.rsvp.ticketToken,
          data.rsvp.referenceCode,
          data.rsvp.guestName
        );
        setRsvpResult({
          guestName: data.rsvp.guestName,
          guestEmail: data.rsvp.guestEmail,
          referenceCode: data.rsvp.referenceCode,
          ticketToken: data.rsvp.ticketToken,
          status: data.rsvp.status,
          tickets,
        });
        setPendingTxNotice(null);
        setRegModalOpen(true);
      } else if (data.transaction?.status) {
        setPendingTxNotice({
          transactionId: txId,
          message:
            data.transaction.status === "PENDING"
              ? "Waiting for Mobile Money confirmation. Approve the prompt on your phone, then tap 'Check Payment Status'."
              : `Payment status is ${data.transaction.status}. Please try registering again.`,
        });
        setRegModalOpen(true);
      }
    } catch {
      setRsvpError("Could not verify payment right now. Tap check again.");
    } finally {
      setVerifyingTx(false);
    }
  }

  useEffect(() => {
    const txId = new URLSearchParams(window.location.search).get("tx");
    if (txId) {
      verifyReturnedTransaction(txId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.slug]);

  async function handleRsvpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setRsvpError("");
    setPendingTxNotice(null);
    setRsvpSubmitting(true);

    const idemKey =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    try {
      const res = await fetch(`/api/events/${event.id}/rsvp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idemKey,
        },
        body: JSON.stringify({
          guestName,
          guestPhone,
          guestEmail: guestEmail.trim() || undefined,
          ticketTierId: selectedTier?.id || undefined,
          ticketCount,
          customAnswers,
          consentGiven: true,
          referralCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRsvpError(data.error || "Could not complete registration. Please check your details.");
        return;
      }

      if (data.requiresPayment) {
        if (data.checkoutUrl && !data.simulated) {
          window.location.href = data.checkoutUrl;
          return;
        }
        // Sandbox simulation: never issue an unpaid QR ticket
        setPendingTxNotice({
          transactionId: data.transactionId,
          message:
            "Payment initialized in sandbox mode. Complete PayUnit checkout or verify once payment settles.",
        });
        return;
      }

      const tickets = await hydrateTickets(
        data.rsvp.tickets || [],
        data.rsvp.ticketToken,
        data.rsvp.referenceCode,
        data.rsvp.guestName || guestName
      );

      setActiveTicketIdx(0);
      setRsvpResult({
        guestName: data.rsvp.guestName || guestName,
        guestEmail: data.rsvp.guestEmail || guestEmail,
        referenceCode: data.rsvp.referenceCode,
        ticketToken: data.rsvp.ticketToken,
        status: data.rsvp.status,
        waitlisted: Boolean(data.waitlisted),
        tickets,
      });
      if (typeof data.totalRsvps === "number") {
        setRsvpCount(data.totalRsvps);
      }
    } catch {
      setRsvpError("Network error. Please check your connection and try again.");
    } finally {
      setRsvpSubmitting(false);
    }
  }

  function getCanonicalEventUrl() {
    return resolveEventPublicUrl(
      event.slug,
      event.organization?.slug,
      Boolean(event.organization?.subdomainActive)
    );
  }

  function handleShareWhatsApp() {
    const url = getCanonicalEventUrl();
    const pricePart = minPrice > 0 ? `${minPrice.toLocaleString()} ${activeCurrency}` : "Free";
    const text = `Join me at *${event.title}* (${pricePart})!\nRegister in 1 tap: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    fetch(`/api/events/${event.id}/share`, { method: "POST" }).catch(() => {});
  }

  async function handleCopyLink() {
    await navigator.clipboard.writeText(getCanonicalEventUrl());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    fetch(`/api/events/${event.id}/share`, { method: "POST" }).catch(() => {});
  }

  const startStr = new Date(event.startDate).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const locationText = event.isOnline
    ? "Online Event (Private Check-In Link)"
    : [event.venueName, event.city, event.country].filter(Boolean).join(", ") || "Location TBA";

  const primaryCtaLabel = isClosed
    ? "Registration Closed"
    : minPrice > 0
    ? `Get Ticket — ${minPrice.toLocaleString()} ${activeCurrency}`
    : "Register Now — Free";

  const activeTicket = rsvpResult?.tickets[activeTicketIdx] || rsvpResult?.tickets[0];

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-28 sm:pb-14 space-y-8">
      {/* Cancelled Alert */}
      {event.status === "CANCELLED" && (
        <div className="rounded-2xl bg-rose-600 text-white p-4 font-bold text-center text-sm">
          This event has been cancelled by the organizer.
        </div>
      )}

      {/* ABOVE THE FOLD: Clean Flyer + ONE Unmistakable Registration Action */}
      <section className="rounded-3xl bg-white border border-orange-200 shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Clean, Unobstructed Event Flyer (Zero text/location/time/tags overlay) */}
          <div className="md:col-span-5 bg-slate-950/5 p-4 sm:p-5 flex items-center justify-center">
            <FlyerCanvas ref={flyerRef} flyer={event} className="w-full max-w-[380px]" />
          </div>

          {/* Focused Registration Hero */}
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  style={{ backgroundColor: brandPrimary, color: primaryText }}
                  className="rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider"
                >
                  {minPrice > 0
                    ? `${minPrice.toLocaleString()} ${activeCurrency}`
                    : "Free Event"}
                </span>
                <span className="rounded-full bg-orange-50 border border-orange-200 px-3 py-1 text-xs font-bold text-slate-700">
                  {event.isOnline ? "Online" : event.format === "HYBRID" ? "In-Person & Online" : event.category}
                </span>
                {rsvpCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                    <Users className="w-3.5 h-3.5" />
                    {rsvpCount} Going
                  </span>
                )}
              </div>

              <div>
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 leading-tight">
                  {event.title}
                </h1>
                {event.tagline && (
                  <p className="mt-2 text-sm sm:text-base text-slate-600 font-medium">
                    {event.tagline}
                  </p>
                )}
              </div>

              {/* Essential Key Info (Simple & Scannable) */}
              <div className="space-y-2.5 pt-1 text-sm text-slate-800">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 shrink-0 mt-0.5" style={{ color: brandPrimary }} />
                  <span className="font-bold">{startStr}</span>
                </div>
                <div className="flex items-start gap-2.5">
                  {event.isOnline ? (
                    <Globe className="w-4 h-4 shrink-0 mt-0.5" style={{ color: brandPrimary }} />
                  ) : (
                    <MapPin className="w-4 h-4 shrink-0 mt-0.5" style={{ color: brandPrimary }} />
                  )}
                  <span className="font-semibold text-slate-700">{locationText}</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-500">
                  <span>Hosted by</span>
                  <span className="font-extrabold text-slate-800">{event.organizerName}</span>
                  {event.certificateEnabled && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      <Award className="w-3 h-3" />
                      Certificate Included
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* THE ONE POINT OF FOCUS */}
            <div className="space-y-3 pt-2">
              <button
                type="button"
                disabled={isClosed}
                onClick={() => {
                  setRsvpError("");
                  setRegModalOpen(true);
                }}
                style={isClosed ? undefined : { backgroundColor: brandPrimary, color: primaryText }}
                className={`w-full py-4 px-6 rounded-2xl font-black text-base sm:text-lg shadow-md flex items-center justify-center gap-2.5 transition-transform active:scale-[0.99] ${
                  isClosed
                    ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                    : "cursor-pointer hover:opacity-95"
                }`}
              >
                <Ticket className="w-5 h-5" />
                {primaryCtaLabel}
              </button>

              <p className="text-center text-xs text-slate-500 font-medium">
                {minPrice > 0
                  ? "Instant QR Pass • Pay safely with MTN MoMo & Orange Money • No account needed"
                  : "Takes 15 seconds • Instant QR Pass • No account needed"}
              </p>

              {/* Quiet Secondary Actions */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold hover:bg-emerald-100 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share on WhatsApp
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-50 border border-orange-200 text-slate-700 text-xs font-bold hover:bg-orange-100 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? "Link Copied!" : "Copy Link"}
                </button>
                {event.campaigns[0] && (
                  <Link
                    href={`/c/${event.campaigns[0].slug}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-100 text-sage-950 text-xs font-extrabold hover:bg-orange-200"
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                    I Will Be There Flyer
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Secondary Details Below the Fold (Clean & Uncluttered) */}
      <section className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-4">
        <h2 className="text-lg font-black text-slate-900">About This Event</h2>
        <p className="text-slate-700 leading-relaxed whitespace-pre-line text-sm sm:text-base">
          {event.description}
        </p>

        {isOnlineOrHybrid && (
          <div
            style={{ backgroundColor: brandTintBg, borderColor: brandTintBorder }}
            className="rounded-2xl border p-4 flex items-start gap-3 text-xs sm:text-sm text-slate-700"
          >
            <Lock className="w-4 h-4 shrink-0 mt-0.5" style={{ color: brandPrimary }} />
            <div>
              <span className="font-extrabold text-slate-900">Secure Online Check-In:</span>{" "}
              Register above to receive your private personal check-in link. The meeting link
              unlocks automatically at check-in so only verified attendees can enter.
            </div>
          </div>
        )}
      </section>

      {event.announcements.length > 0 && (
        <section className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-3">
          <h2 className="text-lg font-black text-slate-900">Updates from Organizer</h2>
          <div className="space-y-3">
            {event.announcements.map((ann) => (
              <div
                key={ann.id}
                className="rounded-2xl bg-orange-50/70 border border-orange-200 p-4"
              >
                <div className="font-extrabold text-slate-900 text-sm">{ann.title}</div>
                <p className="text-xs sm:text-sm text-slate-700 mt-1">{ann.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {event.sessions.length > 0 && (
        <section className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Clock className="w-5 h-5" style={{ color: brandPrimary }} />
            Programme
          </h2>
          <div className="space-y-3">
            {event.sessions.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-black text-sage-800 uppercase">
                    {s.startTime} {s.endTime ? `- ${s.endTime}` : ""}{" "}
                    {s.room ? `• ${s.room}` : ""}
                  </div>
                  <div className="font-extrabold text-slate-900 text-sm">{s.title}</div>
                  {s.description && <p className="text-xs text-slate-600">{s.description}</p>}
                </div>
                {s.speakerName && (
                  <span className="shrink-0 rounded-full bg-white border border-orange-200 px-3 py-1 text-xs font-bold text-slate-800">
                    {s.speakerName}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {event.speakers.length > 0 && (
        <section className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Mic className="w-5 h-5" style={{ color: brandPrimary }} />
            Speakers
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
                    <div
                      style={{ backgroundColor: brandPrimary, color: primaryText }}
                      className="h-12 w-12 rounded-xl flex items-center justify-center font-black text-sm"
                    >
                      {sp.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-extrabold text-slate-900 truncate text-sm">
                      {sp.name}
                    </div>
                    <div className="text-xs font-semibold text-sage-800 truncate">
                      {[sp.role, sp.organization].filter(Boolean).join(" • ")}
                    </div>
                  </div>
                </div>
                {sp.topic && (
                  <div className="text-xs font-bold text-slate-700">Topic: {sp.topic}</div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {event.sponsors.length > 0 && (
        <section className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-slate-900">Sponsors &amp; Partners</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {event.sponsors.map((sp) => (
              <div
                key={sp.id}
                className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 text-center flex flex-col items-center justify-center gap-1.5"
              >
                {sp.logoUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={sp.logoUrl}
                    alt={sp.name}
                    className="h-10 max-w-[110px] object-contain"
                  />
                )}
                <div className="text-[10px] font-black uppercase text-sage-800">{sp.tier}</div>
                <div className="font-extrabold text-slate-900 text-xs">{sp.name}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Organizer Contact */}
      <section className="rounded-3xl bg-white border border-orange-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            style={{ backgroundColor: brandPrimary, color: primaryText }}
            className="h-11 w-11 rounded-xl flex items-center justify-center font-black text-sm"
          >
            {event.organizerName.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase text-slate-500">Organized By</div>
            <div className="text-base font-extrabold text-slate-900">{event.organizerName}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700">
          {event.organizerPhone && (
            <a
              href={`tel:${event.organizerPhone}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 border border-orange-200"
            >
              <Phone className="w-3.5 h-3.5 text-sage-700" />
              {event.organizerPhone}
            </a>
          )}
          {event.organizerEmail && (
            <a
              href={`mailto:${event.organizerEmail}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 border border-orange-200"
            >
              <Mail className="w-3.5 h-3.5 text-sage-700" />
              {event.organizerEmail}
            </a>
          )}
          {event.websiteUrl && safeExternalHref(event.websiteUrl, "") && (
            <a
              href={safeExternalHref(event.websiteUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 border border-orange-200 text-sage-800"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Website
            </a>
          )}
        </div>
      </section>

      {/* Organization's Other Events */}
      {event.organization && (orgUpcomingEvents.length > 0 || orgPastEvents.length > 0) && (
        <section className="rounded-3xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-black text-slate-900">
              More by {event.organization.name}
            </h2>
            <div className="flex items-center gap-2">
              <CopyLinkButton
                kind="org"
                slug={event.organization.slug}
                subdomainActive={Boolean(event.organization.subdomainActive)}
                label="Copy Org Link"
                compact
              />
              <Link
                href={`/org/${event.organization.slug}`}
                style={{ color: brandPrimary }}
                className="text-xs font-black hover:underline"
              >
                View All →
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {orgUpcomingEvents.map((ev) => (
              <Link
                key={ev.id}
                href={`/events/${ev.slug}`}
                className="rounded-2xl border border-orange-200 bg-orange-50/40 hover:bg-orange-50 p-3.5 space-y-1 transition-colors"
              >
                <div className="text-[11px] font-bold text-sage-800">
                  {new Date(ev.startDate).toLocaleDateString()} • {ev.isOnline ? "Online" : ev.city || "TBA"}
                </div>
                <div className="font-extrabold text-slate-900 text-sm">{ev.title}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* STICKY MOBILE BOTTOM CTA — Always 1 Tap Away */}
      {!isClosed && !regModalOpen && (
        <div className="fixed inset-x-0 bottom-0 z-40 sm:hidden bg-white/95 backdrop-blur border-t border-orange-200 px-4 py-3 shadow-lg">
          <button
            type="button"
            onClick={() => {
              setRsvpError("");
              setRegModalOpen(true);
            }}
            style={{ backgroundColor: brandPrimary, color: primaryText }}
            className="w-full py-3.5 px-5 rounded-xl font-black text-base shadow-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Ticket className="w-5 h-5" />
            {primaryCtaLabel}
          </button>
        </div>
      )}

      {/* DISTRACTION-FREE 1-STEP REGISTRATION MODAL */}
      {regModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-orange-200 max-h-[92dvh] overflow-y-auto">
            {/* Modal Header */}
            <div className="sticky top-0 z-10 bg-white border-b border-orange-100 px-5 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-extrabold uppercase tracking-wider text-sage-700">
                  {rsvpResult ? "You're In!" : "Quick Registration"}
                </div>
                <h3 className="font-black text-slate-900 text-base truncate">{event.title}</h3>
              </div>
              <button
                type="button"
                aria-label="Close registration"
                onClick={() => setRegModalOpen(false)}
                className="h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6">
              {pendingTxNotice ? (
                <div className="space-y-4 text-center py-2">
                  <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
                    <ShieldCheck className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-lg font-black text-slate-900">Complete Payment</h4>
                    <p className="text-sm text-slate-600">{pendingTxNotice.message}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 font-mono text-xs text-slate-600">
                    Ref: {pendingTxNotice.transactionId}
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={verifyingTx}
                      onClick={() => verifyReturnedTransaction(pendingTxNotice.transactionId)}
                      style={{ backgroundColor: brandPrimary, color: primaryText }}
                      className="w-full py-3.5 rounded-xl font-black text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {verifyingTx && <Loader2 className="w-4 h-4 animate-spin" />}
                      Check Payment Status
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingTxNotice(null)}
                      className="text-xs font-bold text-slate-500 underline py-1 cursor-pointer"
                    >
                      Back to form
                    </button>
                  </div>
                </div>
              ) : rsvpResult ? (
                <div className="space-y-5">
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
                    <div>
                      <div className="font-black text-emerald-950 text-base">
                        {rsvpResult.waitlisted
                          ? "Added to Waitlist"
                          : rsvpResult.status === "PENDING"
                          ? "Registration Submitted (Awaiting Approval)"
                          : "Registration Confirmed!"}
                      </div>
                      <div className="text-xs font-semibold text-emerald-800">
                        Ref: <span className="font-mono font-black">{rsvpResult.referenceCode}</span>
                      </div>
                    </div>
                  </div>

                  {!rsvpResult.waitlisted && activeTicket && (
                    <div className="rounded-2xl border-2 border-orange-200 bg-orange-50/40 p-4 space-y-4">
                      {rsvpResult.tickets.length > 1 && (
                        <div className="flex flex-wrap gap-1.5">
                          {rsvpResult.tickets.map((t, idx) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setActiveTicketIdx(idx)}
                              style={
                                activeTicketIdx === idx
                                  ? { backgroundColor: brandPrimary, color: primaryText }
                                  : undefined
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                                activeTicketIdx === idx
                                  ? ""
                                  : "bg-white border border-orange-200 text-slate-700"
                              }`}
                            >
                              Pass #{t.ticketNumber}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-col items-center text-center gap-3 bg-white rounded-xl p-4 border border-orange-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={activeTicket.qrUrl}
                          alt="Your QR Pass"
                          className="h-44 w-44 rounded-xl border border-orange-200 p-1.5"
                        />
                        <div className="space-y-0.5">
                          <div className="font-black text-slate-900 text-sm">
                            {activeTicket.holderName}
                          </div>
                          <div className="font-mono text-xs font-bold text-sage-800">
                            {activeTicket.referenceCode}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Show this QR code at check-in
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            downloadRegistrationPdfReceipt({
                              eventTitle: event.title,
                              eventDate: startStr,
                              eventLocation: locationText,
                              organizerName: event.organizerName,
                              guestName: activeTicket.holderName,
                              guestEmail:
                                rsvpResult.guestEmail &&
                                !rsvpResult.guestEmail.endsWith("@phone.eventscity.local")
                                  ? rsvpResult.guestEmail
                                  : guestPhone || "Attendee",
                              referenceCode: activeTicket.referenceCode,
                              ticketToken: activeTicket.ticketToken,
                              ticketCount: 1,
                              status: rsvpResult.status,
                            })
                          }
                          style={{ backgroundColor: brandPrimary, color: primaryText }}
                          className="w-full py-3 rounded-xl font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          Download PDF Pass
                        </button>
                      </div>

                      {/* Personal Online Check-In Gate Link */}
                      {isOnlineOrHybrid && (
                        <div className="rounded-xl bg-white border border-sage-300 p-3.5 space-y-2.5">
                          <div className="flex items-center gap-2 text-xs font-black text-sage-900">
                            <Lock className="w-4 h-4 text-sage-700" />
                            Your Private Online Check-In Link
                          </div>
                          <p className="text-xs text-slate-600">
                            Save this personal link. Open it before the event to check in securely
                            and enter the online session.
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <Link
                              href={`/join/${encodeURIComponent(activeTicket.ticketToken)}`}
                              style={{ backgroundColor: brandPrimary, color: primaryText }}
                              className="py-2.5 px-3 rounded-xl text-xs font-black text-center inline-flex items-center justify-center gap-1.5"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Open Check-In Gate
                            </Link>
                            <button
                              type="button"
                              onClick={async () => {
                                const url = `${window.location.origin}/join/${encodeURIComponent(
                                  activeTicket.ticketToken
                                )}`;
                                await navigator.clipboard.writeText(url);
                                setCopiedJoin(true);
                                setTimeout(() => setCopiedJoin(false), 2000);
                              }}
                              className="py-2.5 px-3 rounded-xl bg-orange-50 border border-orange-200 text-xs font-bold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              {copiedJoin ? "Copied!" : "Copy Join Link"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Viral Loop: Instant "I Will Be There" Flyer Prompt */}
                  {event.campaigns[0] && (
                    <Link
                      href={`/c/${event.campaigns[0].slug}`}
                      style={{ backgroundColor: brandSecondary, color: secondaryText }}
                      className="w-full py-3.5 px-4 rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Megaphone className="w-4 h-4" />
                      Create My &ldquo;I Will Be There&rdquo; Flyer
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setRsvpResult(null);
                      setGuestName("");
                      setGuestPhone("");
                      setGuestEmail("");
                    }}
                    className="w-full text-center text-xs font-bold text-slate-500 underline cursor-pointer"
                  >
                    Register another person
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRsvpSubmit} className="space-y-4">
                  {rsvpError && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
                      {rsvpError}
                    </div>
                  )}

                  {/* Ticket Tiers (only if organizer added multiple tiers) */}
                  {tiers.length > 0 && (
                    <div className="space-y-2">
                      <label className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Choose Ticket Type
                      </label>
                      <div className="space-y-2">
                        {tiers.map((tier) => {
                          const selected = tier.id === selectedTier?.id;
                          return (
                            <button
                              key={tier.id}
                              type="button"
                              onClick={() => setSelectedTierId(tier.id)}
                              style={selected ? { borderColor: brandPrimary } : undefined}
                              className={`w-full text-left rounded-xl border-2 p-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                selected
                                  ? "bg-orange-50/70"
                                  : "border-orange-100 bg-white hover:bg-orange-50/30"
                              }`}
                            >
                              <div>
                                <div className="font-extrabold text-sm text-slate-900">
                                  {tier.name}
                                </div>
                                {tier.description && (
                                  <div className="text-xs text-slate-500">{tier.description}</div>
                                )}
                              </div>
                              <div className="font-black text-sm text-sage-900 shrink-0">
                                {tier.price === 0
                                  ? "Free"
                                  : `${tier.price.toLocaleString()} ${tier.currency}`}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Core Simple Fields */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                      Your Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g. Jean-Paul Fotso"
                      className="w-full px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/30 text-base font-medium focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                      WhatsApp / Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="e.g. 677 00 00 00"
                      className="w-full px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/30 text-base font-medium focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Email {isOnlineOrHybrid ? "(For Online Check-In Code)" : "(Optional)"}
                      </label>
                      <input
                        type="email"
                        required={isOnlineOrHybrid}
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Passes
                      </label>
                      <select
                        value={ticketCount}
                        onChange={(e) => setTicketCount(Number(e.target.value))}
                        className="w-full px-3 py-3 rounded-xl border border-orange-200 bg-orange-50/30 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n} {n === 1 ? "Pass" : "Passes"}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Organizer Custom Fields (only if configured) */}
                  {event.registrationFields.length > 0 && (
                    <div className="space-y-3 pt-1 border-t border-orange-100">
                      {event.registrationFields.map((field) => (
                        <div key={field.id} className="space-y-1">
                          <label className="text-xs font-bold text-slate-700">
                            {field.label} {field.required ? "*" : ""}
                          </label>
                          {field.type === "DROPDOWN" ? (
                            <select
                              required={field.required}
                              value={String(customAnswers[field.fieldKey] || "")}
                              onChange={(e) =>
                                setCustomAnswers({
                                  ...customAnswers,
                                  [field.fieldKey]: e.target.value,
                                })
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/30 text-sm"
                            >
                              <option value="">Select...</option>
                              {field.options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : field.type === "CHECKBOX" ? (
                            <label className="flex items-center gap-2 text-sm text-slate-700">
                              <input
                                type="checkbox"
                                required={field.required}
                                checked={Boolean(customAnswers[field.fieldKey])}
                                onChange={(e) =>
                                  setCustomAnswers({
                                    ...customAnswers,
                                    [field.fieldKey]: e.target.checked,
                                  })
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
                                setCustomAnswers({
                                  ...customAnswers,
                                  [field.fieldKey]: e.target.value,
                                })
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/30 text-sm"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Transparent Paid Breakdown */}
                  {isPaidSelection && (
                    <div
                      style={{ backgroundColor: brandTintBg, borderColor: brandTintBorder }}
                      className="rounded-2xl border p-4 space-y-2 text-sm"
                    >
                      <div className="flex justify-between text-slate-700">
                        <span>
                          {ticketCount} × {activeUnitPrice.toLocaleString()} {activeCurrency}
                        </span>
                        <span className="font-bold">
                          {feeBreakdown.ticketSubtotal.toLocaleString()} {activeCurrency}
                        </span>
                      </div>
                      {feeBreakdown.buyerServiceFee > 0 && (
                        <div className="flex justify-between text-xs text-slate-600">
                          <span>MoMo &amp; Ticketing Service Fee</span>
                          <span className="font-semibold">
                            +{feeBreakdown.buyerServiceFee.toLocaleString()} {activeCurrency}
                          </span>
                        </div>
                      )}
                      <div className="pt-2 border-t border-current/15 flex justify-between font-black text-base text-slate-900">
                        <span>Total to Pay</span>
                        <span>
                          {feeBreakdown.grossCharge.toLocaleString()} {activeCurrency}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-sage-800 flex items-center gap-1.5 pt-1">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        Protected Checkout via MTN MoMo &amp; Orange Money
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={rsvpSubmitting}
                    style={{ backgroundColor: brandPrimary, color: primaryText }}
                    className="w-full py-4 rounded-2xl font-black text-base shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {rsvpSubmitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Please wait...
                      </>
                    ) : isPaidSelection ? (
                      <>
                        Pay {feeBreakdown.grossCharge.toLocaleString()} {activeCurrency} &amp; Get
                        Pass
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5" />
                        Complete Free Registration
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

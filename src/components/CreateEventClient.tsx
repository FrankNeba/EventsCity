"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Globe,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  Share2,
  Sparkles,
  Ticket,
  Trash2,
} from "lucide-react";
import { EVENT_CATEGORIES } from "@/lib/themes";
import { resolveEventPublicUrl } from "./CopyLinkButton";

const CAMEROON_CITIES = [
  "Douala",
  "Yaoundé",
  "Buea",
  "Limbe",
  "Bafoussam",
  "Kribi",
  "Bamenda",
];

function defaultStartDatetime() {
  const d = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
  d.setHours(18, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function CreateEventClient() {
  // Core 4 simple essentials
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [uploadingFlyer, setUploadingFlyer] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [format, setFormat] = useState<"PHYSICAL" | "VIRTUAL" | "HYBRID">("PHYSICAL");
  const [startDate, setStartDate] = useState(defaultStartDatetime);
  const [venueName, setVenueName] = useState("");
  const [city, setCity] = useState("Douala");
  const [onlineUrl, setOnlineUrl] = useState("");

  const [isFree, setIsFree] = useState(true);
  const [ticketPrice, setTicketPrice] = useState("5000");
  const [currency, setCurrency] = useState("XAF");
  const [feeMode, setFeeMode] = useState<"BUYER_PAYS" | "ORGANIZER_ABSORBS">("BUYER_PAYS");

  // Optional advanced settings (tucked cleanly away by default)
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [category, setCategory] = useState<string>(EVENT_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState("");
  const [organizerName, setOrganizerName] = useState("");
  const [organizerEmail, setOrganizerEmail] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [visibility, setVisibility] = useState<"PUBLIC" | "PRIVATE">("PUBLIC");
  const [capacity, setCapacity] = useState("");
  const [accentColor, setAccentColor] = useState("#3d5c3d");
  const [secondaryColor, setSecondaryColor] = useState("#fed7aa");
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [createIWillBeThereCampaign, setCreateIWillBeThereCampaign] = useState(true);

  const [myOrgs, setMyOrgs] = useState<
    Array<{
      id: string;
      name: string;
      slug: string;
      subdomainActive?: boolean;
      brandColor?: string | null;
      secondaryColor?: string | null;
    }>
  >([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdEvent, setCreatedEvent] = useState<{
    id: string;
    slug: string;
    title: string;
    status: string;
    orgSlug?: string | null;
    orgSubdomainActive?: boolean;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Auto-fill organizer name/email from logged-in account & load organizations
  useEffect(() => {
    const orgParam = new URLSearchParams(window.location.search).get("orgId");

    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) {
          setOrganizerName((prev) => prev || d.user.organization || d.user.name || "");
          setOrganizerEmail((prev) => prev || d.user.email || "");
        }
      })
      .catch(() => {});

    fetch("/api/organizations")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.organizations) setMyOrgs(d.organizations);
        if (orgParam) setOrganizationId(orgParam);
      })
      .catch(() => {});
  }, []);

  async function handleFlyerUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFlyer(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not upload flyer image");
        return;
      }
      setCoverImageUrl(data.url);
    } catch {
      setError("Network error while uploading flyer image.");
    } finally {
      setUploadingFlyer(false);
    }
  }

  async function handlePublish(status: "PUBLISHED" | "DRAFT") {
    setError("");
    if (title.trim().length < 3) {
      setError("Please enter your event title (at least 3 characters).");
      return;
    }
    const resolvedDesc =
      description.trim().length >= 10
        ? description.trim()
        : `${title.trim()} — Register online on EventsCity to receive your instant QR pass.`;

    const resolvedOrganizer = organizerName.trim().length >= 2 ? organizerName.trim() : "Event Organizer";
    const resolvedCategory =
      category === "__CUSTOM__" ? customCategory.trim() || "Community" : category;

    if (!isFree && (!ticketPrice || Number(ticketPrice) <= 0)) {
      setError("Please enter a ticket price greater than 0.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: resolvedDesc,
          category: resolvedCategory,
          format,
          visibility,
          coverImageUrl: coverImageUrl || null,
          startDate,
          timezone: "Africa/Douala",
          isOnline: format === "VIRTUAL",
          venueName: venueName.trim() || null,
          city: format === "VIRTUAL" ? "Online" : city.trim() || null,
          country: "Cameroon",
          onlineUrl: onlineUrl.trim() || null,
          isFree,
          ticketPrice: isFree ? 0 : Math.round(Number(ticketPrice)),
          currency,
          feeMode,
          accentColor,
          secondaryColor,
          capacity: capacity ? Number(capacity) : null,
          registrationOpen: true,
          approvalRequired,
          waitlistEnabled: true,
          createIWillBeThereCampaign,
          organizerName: resolvedOrganizer,
          organizerEmail: organizerEmail.trim() || null,
          organizationId: organizationId || undefined,
          status,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create event. Please try again.");
        return;
      }

      const chosenOrg = myOrgs.find((o) => o.id === organizationId) || null;
      setCreatedEvent({
        id: data.event.id,
        slug: data.event.slug,
        title: data.event.title,
        status: data.event.status,
        orgSlug: chosenOrg?.slug ?? null,
        orgSubdomainActive: Boolean(chosenOrg?.subdomainActive),
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("Network error while creating your event. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  // INSTANT SUCCESS SCREEN — Share Registration Link in 1 Tap!
  if (createdEvent) {
    const shareUrl = resolveEventPublicUrl(
      createdEvent.slug,
      createdEvent.orgSlug,
      Boolean(createdEvent.orgSubdomainActive)
    );

    return (
      <div className="max-w-xl mx-auto px-4 py-10 space-y-6">
        <div className="rounded-3xl bg-white border-2 border-emerald-300 p-6 sm:p-8 shadow-md text-center space-y-5">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-black uppercase tracking-wider text-emerald-700">
              {createdEvent.status === "DRAFT" ? "Saved as Draft" : "Your Event Is Live!"}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
              {createdEvent.title}
            </h1>
            <p className="text-sm text-slate-600">
              Share this registration link anywhere — your event flyer will preview automatically on
              WhatsApp &amp; social media.
            </p>
          </div>

          <div className="rounded-2xl bg-orange-50 border border-orange-200 p-3.5 text-left space-y-2.5">
            <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              Your Registration Link
            </div>
            <div className="font-mono text-xs sm:text-sm font-bold text-slate-900 bg-white border border-orange-200 rounded-xl px-3 py-2.5 break-all">
              {shareUrl}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(shareUrl);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="py-3 px-4 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                {copiedLink ? "Copied!" : "Copy Link"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const text = `You're invited to *${createdEvent.title}*!\nRegister in 1 tap here: ${shareUrl}`;
                  window.open(
                    `https://wa.me/?text=${encodeURIComponent(text)}`,
                    "_blank",
                    "noopener,noreferrer"
                  );
                }}
                className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share on WhatsApp
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <Link
              href={`/events/${createdEvent.slug}`}
              className="py-3.5 px-4 rounded-xl bg-orange-100 hover:bg-orange-200 text-sage-950 font-black text-sm inline-flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              View Registration Page
            </Link>
            <Link
              href={`/dashboard/events/${createdEvent.id}`}
              className="py-3.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-sm inline-flex items-center justify-center gap-2"
            >
              Open Event Studio
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <p className="text-xs text-slate-500">
            Want custom attendance certificates, check-in staff, or city promotion?{" "}
            <Link
              href={`/pricing?eventId=${encodeURIComponent(createdEvent.id)}`}
              className="font-bold text-sage-800 underline"
            >
              Explore Event Pro (3,000 XAF)
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 pt-6 pb-16 space-y-6">
      {/* Clean Minimal Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-200 text-sage-950 px-3.5 py-1 text-xs font-black uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          Free Forever • Takes Under 1 Minute
        </div>
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900">
          Create Your Event
        </h1>
        <p className="text-sm text-slate-600">
          Upload your flyer, fill 4 quick details, and get an instant registration link.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-bold text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-3xl bg-white border border-orange-200 p-5 sm:p-8 shadow-sm space-y-7">
        {/* STEP 1: FLYER UPLOAD */}
        <div className="space-y-2.5">
          <label className="text-xs font-black uppercase tracking-wider text-slate-700 block">
            1. Event Flyer (Optional — Previews When Shared)
          </label>
          {coverImageUrl ? (
            <div className="relative rounded-2xl overflow-hidden border border-orange-200 bg-slate-950/5 p-3 flex flex-col items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverImageUrl}
                alt="Uploaded event flyer"
                className="max-h-72 w-auto rounded-xl object-contain shadow-sm"
              />
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-orange-200 text-xs font-bold text-slate-800 hover:bg-orange-50 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  Change Flyer
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleFlyerUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setCoverImageUrl("")}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-orange-300 bg-orange-50/40 hover:bg-orange-50 px-5 py-7 text-center cursor-pointer transition-colors">
              {uploadingFlyer ? (
                <Loader2 className="w-7 h-7 animate-spin text-sage-700" />
              ) : (
                <ImagePlus className="w-7 h-7 text-sage-700" />
              )}
              <div className="text-sm font-extrabold text-slate-900">
                {uploadingFlyer ? "Uploading flyer..." : "Tap to Upload Your Event Flyer"}
              </div>
              <div className="text-xs text-slate-500">
                PNG or JPG • No text or tags will be stamped over your design
              </div>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFlyerUpload}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* STEP 2: TITLE & DESCRIPTION */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-black uppercase tracking-wider text-slate-700 block">
              2. Event Name *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Douala Tech Summit 2026"
              className="w-full px-4 py-3.5 rounded-xl border border-orange-200 bg-orange-50/30 text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600 block">
              Short Description (Optional)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tell people what the event is about..."
              className="w-full px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/30 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
            />
          </div>
        </div>

        {/* STEP 3: WHEN & WHERE */}
        <div className="space-y-4 pt-2 border-t border-orange-100">
          <label className="text-xs font-black uppercase tracking-wider text-slate-700 block">
            3. When &amp; Where *
          </label>

          {/* 3 Clean Format Pills */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "PHYSICAL", label: "In-Person", icon: MapPin },
                { id: "VIRTUAL", label: "Online", icon: Globe },
                { id: "HYBRID", label: "Both", icon: Calendar },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = format === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormat(opt.id)}
                  className={`py-3 px-2 rounded-xl border text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? "bg-sage-700 text-white border-sage-700 shadow-sm"
                      : "bg-white text-slate-700 border-orange-200 hover:bg-orange-50"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">Date &amp; Start Time *</label>
            <input
              type="datetime-local"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/30 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
            />
          </div>

          {format !== "VIRTUAL" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  placeholder="Venue / Place (e.g. CanalOlympia)"
                  className="px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CAMEROON_CITIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCity(c)}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      city.toLowerCase() === c.toLowerCase()
                        ? "bg-sage-700 text-white"
                        : "bg-orange-50 border border-orange-200 text-slate-700 hover:bg-orange-100"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {format !== "PHYSICAL" && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-sage-700" />
                Private Meeting Link (Zoom, Google Meet, Teams)
              </label>
              <input
                type="url"
                value={onlineUrl}
                onChange={(e) => setOnlineUrl(e.target.value)}
                placeholder="https://meet.google.com/... (You can also add this later)"
                className="w-full px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
              />
              <p className="text-[11px] text-slate-500">
                Kept private automatically — only unlocks for registered attendees after verified
                online check-in.
              </p>
            </div>
          )}
        </div>

        {/* STEP 4: FREE OR PAID */}
        <div className="space-y-3 pt-2 border-t border-orange-100">
          <label className="text-xs font-black uppercase tracking-wider text-slate-700 block">
            4. Entry Ticket *
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setIsFree(true)}
              className={`py-3.5 px-4 rounded-xl border-2 text-sm font-black cursor-pointer transition-colors ${
                isFree
                  ? "bg-sage-700 text-white border-sage-700 shadow-sm"
                  : "bg-white text-slate-700 border-orange-200 hover:bg-orange-50"
              }`}
            >
              Free Event
            </button>
            <button
              type="button"
              onClick={() => setIsFree(false)}
              className={`py-3.5 px-4 rounded-xl border-2 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                !isFree
                  ? "bg-sage-700 text-white border-sage-700 shadow-sm"
                  : "bg-white text-slate-700 border-orange-200 hover:bg-orange-50"
              }`}
            >
              <Ticket className="w-4 h-4" />
              Paid Tickets
            </button>
          </div>

          {!isFree && (
            <div className="rounded-2xl bg-orange-50/60 border border-orange-200 p-4 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="px-3 py-3 rounded-xl border border-orange-200 bg-white text-sm font-black"
                >
                  <option value="XAF">XAF</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={ticketPrice}
                  onChange={(e) => setTicketPrice(e.target.value)}
                  placeholder="Ticket price"
                  className="col-span-2 px-4 py-3 rounded-xl border border-orange-200 bg-white text-base font-black text-slate-900"
                />
              </div>
              <select
                value={feeMode}
                onChange={(e) =>
                  setFeeMode(e.target.value as "BUYER_PAYS" | "ORGANIZER_ABSORBS")
                }
                className="w-full px-3 py-2.5 rounded-xl border border-orange-200 bg-white text-xs font-bold text-slate-800"
              >
                <option value="BUYER_PAYS">
                  Buyer Pays 8% MoMo Fee — You Keep 100% of Ticket Price (Recommended)
                </option>
                <option value="ORGANIZER_ABSORBS">
                  I Cover the 8% Fee (5% MoMo Gateway + 3% EventsCity)
                </option>
              </select>
            </div>
          )}
        </div>

        {/* OPTIONAL ADVANCED SETTINGS (COLLAPSED BY DEFAULT) */}
        <div className="pt-2 border-t border-orange-100">
          <button
            type="button"
            onClick={() => setShowMoreOptions((prev) => !prev)}
            className="w-full flex items-center justify-between py-2 text-xs font-extrabold text-sage-800 hover:text-sage-950 cursor-pointer"
          >
            <span>More Options (Category, Organizer Name, Private Link, Capacity, Colors)</span>
            {showMoreOptions ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showMoreOptions && (
            <div className="pt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600">Organizer Name</label>
                  <input
                    type="text"
                    value={organizerName}
                    onChange={(e) => setOrganizerName(e.target.value)}
                    placeholder="Your Name or Brand"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 text-sm"
                  >
                    {EVENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="__CUSTOM__">Other (Custom)</option>
                  </select>
                </div>
              </div>

              {category === "__CUSTOM__" && (
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Enter custom category (e.g. Church, Wedding, Hackathon)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 text-sm"
                />
              )}

              {myOrgs.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600">Organization Portal</label>
                  <select
                    value={organizationId}
                    onChange={(e) => setOrganizationId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 text-sm font-semibold"
                  >
                    <option value="">Personal Event</option>
                    {myOrgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} ({org.slug}.eventscity.online)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600">
                    Max Seats (Leave blank for Unlimited)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    placeholder="Unlimited"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600">Visibility</label>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as "PUBLIC" | "PRIVATE")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 text-sm font-semibold"
                  >
                    <option value="PUBLIC">Public (Listed on EventsCity)</option>
                    <option value="PRIVATE">Private (Only People With Link)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-7 w-7 rounded border border-orange-200 cursor-pointer"
                  />
                  Brand Color
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="color"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    className="h-7 w-7 rounded border border-orange-200 cursor-pointer"
                  />
                  Accent Color
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createIWillBeThereCampaign}
                    onChange={(e) => setCreateIWillBeThereCampaign(e.target.checked)}
                  />
                  I Will Be There Flyer
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={approvalRequired}
                    onChange={(e) => setApprovalRequired(e.target.checked)}
                  />
                  Manual Guest Approval
                </label>
              </div>
            </div>
          )}
        </div>

        {/* ONE UNMISTAKABLE PUBLISH BUTTON */}
        <div className="space-y-2.5 pt-2">
          <button
            type="button"
            disabled={submitting || uploadingFlyer}
            onClick={() => handlePublish("PUBLISHED")}
            className="w-full py-4 px-6 rounded-2xl bg-sage-700 hover:bg-sage-800 text-white font-black text-base sm:text-lg shadow-md inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 transition-transform active:scale-[0.99]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Publishing Your Event...
              </>
            ) : (
              <>
                Publish Event &amp; Get Link
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>

          <button
            type="button"
            disabled={submitting || uploadingFlyer}
            onClick={() => handlePublish("DRAFT")}
            className="w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Or save as draft first
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Globe,
  Layers,
  Loader2,
  MapPin,
  Megaphone,
  Zap,
} from "lucide-react";
import { EVENT_CATEGORIES } from "@/lib/themes";

function defaultStartDatetime() {
  const d = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
  d.setHours(18, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function CreateEventClient() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(EVENT_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState<string>("");
  const [format, setFormat] = useState<"PHYSICAL" | "VIRTUAL" | "HYBRID">("PHYSICAL");
  const [visibility, setVisibility] = useState<"PUBLIC" | "PRIVATE">("PUBLIC");
  const [startDate, setStartDate] = useState(defaultStartDatetime);
  const [timezone, setTimezone] = useState("Africa/Douala");
  const [venueName, setVenueName] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("Cameroon");
  const [onlineUrl, setOnlineUrl] = useState("");
  const [capacityMode, setCapacityMode] = useState<"unlimited" | "limited">("unlimited");
  const [capacity, setCapacity] = useState("");
  const [isFree, setIsFree] = useState(true);
  const [ticketPrice, setTicketPrice] = useState("5000");
  const [currency, setCurrency] = useState("XAF");
  const [feeMode, setFeeMode] = useState<"BUYER_PAYS" | "ORGANIZER_ABSORBS">("BUYER_PAYS");
  const [accentColor, setAccentColor] = useState("#3d5c3d");
  const [secondaryColor, setSecondaryColor] = useState("#fed7aa");
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [waitlistEnabled, setWaitlistEnabled] = useState(true);
  const [createIWillBeThereCampaign, setCreateIWillBeThereCampaign] = useState(true);
  const [organizerName, setOrganizerName] = useState("");
  const [organizerEmail, setOrganizerEmail] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [myOrgs, setMyOrgs] = useState<
    Array<{
      id: string;
      name: string;
      slug: string;
      brandColor?: string | null;
      secondaryColor?: string | null;
    }>
  >([]);

  useEffect(() => {
    const orgParam = new URLSearchParams(window.location.search).get("orgId");
    fetch("/api/organizations")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.organizations) setMyOrgs(d.organizations);
        if (orgParam) setOrganizationId(orgParam);
      })
      .catch(() => {});
  }, []);
  const [tagsInput, setTagsInput] = useState("");
  const [showMoreOptions, setShowMoreOptions] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [limitReached, setLimitReached] = useState(false);

  async function handleCreateEvent(status: "PUBLISHED" | "DRAFT") {
    setError("");
    setLimitReached(false);
    if (title.trim().length < 3) {
      setError("Please enter an event title (at least 3 characters).");
      return;
    }
    if (description.trim().length < 10) {
      setError("Please enter an event description (at least 10 characters).");
      return;
    }
    if (organizerName.trim().length < 2) {
      setError("Please enter an organizer name.");
      return;
    }
    const resolvedCategory =
      category === "__CUSTOM__" ? customCategory.trim() : category;
    if (resolvedCategory.length < 2 || resolvedCategory.length > 60) {
      setError("Please enter a custom event category (2 to 60 characters).");
      return;
    }
    if (capacityMode === "limited" && (!capacity || Number(capacity) < 1)) {
      setError("Please enter a valid maximum number of attendees.");
      return;
    }
    if (!isFree && (!ticketPrice || Number(ticketPrice) <= 0)) {
      setError("Please enter a ticket price greater than 0 for a paid event.");
      return;
    }

    setSubmitting(true);
    try {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10);

      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          tagline: tagline || null,
          description,
          category: resolvedCategory,
          format,
          visibility,
          theme: "ocean-pulse",
          layout: "poster",
          startDate,
          timezone,
          isOnline: format === "VIRTUAL",
          venueName: venueName || null,
          city: city || null,
          country: country || null,
          onlineUrl: onlineUrl || null,
          isFree,
          ticketPrice: isFree ? 0 : Number(ticketPrice),
          currency,
          feeMode,
          accentColor,
          secondaryColor,
          capacity: capacityMode === "limited" && capacity ? Number(capacity) : null,
          registrationOpen: true,
          approvalRequired,
          waitlistEnabled,
          createIWillBeThereCampaign,
          organizerName,
          organizerEmail: organizerEmail || null,
          organizationId: organizationId || undefined,
          tags,
          status,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create event");
        if (data.limitReached) {
          setLimitReached(true);
        }
        return;
      }

      // After creating the event, take logged-in organizers to the plan/pay step
      // (with a "Continue Free" option unless they already have 3 active free events)
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json().catch(() => ({}));
      if (meData?.user) {
        router.push(`/pricing?eventId=${encodeURIComponent(data.event.id)}&created=1`);
      } else {
        router.push(`/events/${data.event.slug}`);
      }
      router.refresh();
    } catch {
      setError("Network error while creating event.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-sage-700 text-white p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-300 text-slate-950 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider">
            <Zap className="w-3.5 h-3.5" />
            Step 1: Create Your Event
          </div>
          <h1 className="text-2xl sm:text-3xl font-black">
            Create an Event on EventsCity
          </h1>
          <p className="text-sm text-orange-50 max-w-2xl">
            Set up your event details first. Once created, you will enter your Event Studio to
            design or upload your flyer, manage attendees, and run QR check-in.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleCreateEvent("DRAFT")}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-300 hover:bg-orange-200 text-slate-950 text-xs sm:text-sm font-black shadow-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4" />
            )}
            Create Event &amp; Choose Plan
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-bold text-rose-700 space-y-2">
          <div>{error}</div>
          {limitReached && (
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href="/pricing"
                className="px-3.5 py-1.5 rounded-lg bg-sage-700 text-white text-xs font-black hover:bg-sage-800"
              >
                Pay 1,000+ XAF to Upgrade an Event
              </a>
              <a
                href="/dashboard"
                className="px-3.5 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-800 text-xs font-bold hover:bg-rose-100"
              >
                Delete an Active Event in My Studio
              </a>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Core Event Details */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-5">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-sage-700" />
            Event Information
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Event Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Cyan Wave Tech & AI Summit"
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Organizer Name *
              </label>
              <input
                type="text"
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
                placeholder="Your Name or Organization"
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
              />
            </div>

            {myOrgs.length > 0 && (
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Publish Under Organization Subdomain (Optional)
                </label>
                <select
                  value={organizationId}
                  onChange={(e) => setOrganizationId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm font-semibold"
                >
                  <option value="">Personal Event (No Organization)</option>
                  {myOrgs.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name} ({org.slug}.eventscity.online)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__CUSTOM__">Custom (Enter your own)</option>
              </select>
              {category === "__CUSTOM__" && (
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Enter custom category for this event (e.g. Wedding, Hackathon)"
                  className="mt-2 w-full px-3.5 py-2.5 rounded-xl border border-sage-400 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sage-600"
                />
              )}
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Short Tagline (Optional)
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="One-line summary for your event page & flyer"
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Description *
              </label>
              <textarea
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your event schedule, speakers, and what attendees will experience..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-2xl bg-orange-50 border border-orange-200 p-4 cursor-pointer">
            <input
              type="checkbox"
              checked={createIWillBeThereCampaign}
              onChange={(e) => setCreateIWillBeThereCampaign(e.target.checked)}
              className="mt-1 h-4 w-4 accent-sage-600"
            />
            <div>
              <div className="text-sm font-black text-sage-950 flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-sage-700" />
                Enable &ldquo;I Will Be There&rdquo; Participant Flyer Campaign
              </div>
              <p className="text-xs text-sage-900 mt-0.5">
                Creates a shareable page where attendees add their photo in their browser (photos
                are never saved on EventsCity servers).
              </p>
            </div>
          </label>
        </div>

        {/* Right: Schedule, Venue & Registration Rules */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-sage-700" />
              Date, Format &amp; Location
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-600">Format</label>
                <select
                  value={format}
                  onChange={(e) =>
                    setFormat(e.target.value as "PHYSICAL" | "VIRTUAL" | "HYBRID")
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                >
                  <option value="PHYSICAL">Physical</option>
                  <option value="VIRTUAL">Virtual</option>
                  <option value="HYBRID">Hybrid</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-600">Start Date *</label>
                <input
                  type="datetime-local"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                />
              </div>

              {format !== "VIRTUAL" && (
                <>
                  <input
                    type="text"
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    placeholder="Venue Name"
                    className="px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                  />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City (e.g. Douala)"
                    className="px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                  />
                </>
              )}

              {format !== "PHYSICAL" && (
                <div className="sm:col-span-2 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-sage-700 shrink-0" />
                  <input
                    type="url"
                    value={onlineUrl}
                    onChange={(e) => setOnlineUrl(e.target.value)}
                    placeholder="Virtual Join URL"
                    className="w-full px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-orange-100">
              <div className="space-y-2 rounded-2xl bg-orange-50/50 border border-orange-200 p-4">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 block">
                  Event Capacity *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCapacityMode("unlimited");
                      setCapacity("");
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      capacityMode === "unlimited"
                        ? "bg-sage-700 text-white border-sage-700"
                        : "bg-white text-slate-700 border-orange-200 hover:bg-orange-50"
                    }`}
                  >
                    Unlimited Attendees
                  </button>
                  <button
                    type="button"
                    onClick={() => setCapacityMode("limited")}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      capacityMode === "limited"
                        ? "bg-sage-700 text-white border-sage-700"
                        : "bg-white text-slate-700 border-orange-200 hover:bg-orange-50"
                    }`}
                  >
                    Limited Capacity
                  </button>
                </div>
                {capacityMode === "limited" && (
                  <input
                    type="number"
                    min={1}
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    placeholder="Maximum attendees (e.g. 200)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-white text-sm"
                  />
                )}
              </div>

              <div className="space-y-2 rounded-2xl bg-orange-50/50 border border-orange-200 p-4">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 block">
                  Ticket Pricing *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFree(true)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      isFree
                        ? "bg-sage-700 text-white border-sage-700"
                        : "bg-white text-slate-700 border-orange-200 hover:bg-orange-50"
                    }`}
                  >
                    Free Event
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFree(false)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      !isFree
                        ? "bg-sage-700 text-white border-sage-700"
                        : "bg-white text-slate-700 border-orange-200 hover:bg-orange-50"
                    }`}
                  >
                    Paid Event
                  </button>
                </div>
                {!isFree && (
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="px-3 py-2.5 rounded-xl border border-orange-200 bg-white text-sm font-bold"
                    >
                      <option value="XAF">XAF</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="NGN">NGN</option>
                      <option value="GHS">GHS</option>
                      <option value="KES">KES</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      step="any"
                      required
                      value={ticketPrice}
                      onChange={(e) => setTicketPrice(e.target.value)}
                      placeholder="Ticket price"
                      className="col-span-2 px-3.5 py-2.5 rounded-xl border border-orange-200 bg-white text-sm"
                    />
                    <select
                      value={feeMode}
                      onChange={(e) =>
                        setFeeMode(e.target.value as "BUYER_PAYS" | "ORGANIZER_ABSORBS")
                      }
                      className="col-span-3 px-3 py-2 rounded-xl border border-orange-200 bg-white text-xs font-bold text-slate-800"
                    >
                      <option value="BUYER_PAYS">
                        Buyer Pays 8% Fee — You Keep 100% of Ticket Price (Recommended)
                      </option>
                      <option value="ORGANIZER_ABSORBS">
                        Organizer Absorbs 8% Fee (5% MoMo Gateway + 3% EventsCity)
                      </option>
                    </select>
                    <p className="col-span-3 text-[11px] font-semibold text-sage-900 bg-orange-100/80 rounded-lg px-2.5 py-1.5">
                      Paid ticketing is <strong>0 XAF upfront</strong> via{" "}
                      <strong>MTN MoMo &amp; Orange Money</strong>. Funds unlock 24h after event
                      start for buyer protection.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Brand Colors (with direct Hexadecimal inputs) */}
            <div className="rounded-2xl bg-orange-50/50 border border-orange-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Event Brand Colors (Used on Public Event Page)
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(() => {
                    const selectedOrg = myOrgs.find((o) => o.id === organizationId);
                    if (!selectedOrg) return null;
                    const orgPrimary = selectedOrg.brandColor || "#3d5c3d";
                    const orgSecondary = selectedOrg.secondaryColor || "#fed7aa";
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          setAccentColor(orgPrimary);
                          setSecondaryColor(orgSecondary);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 cursor-pointer"
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-white/60"
                          style={{ backgroundColor: orgPrimary }}
                        />
                        <span
                          className="h-3 w-3 rounded-full border border-white/60"
                          style={{ backgroundColor: orgSecondary }}
                        />
                        Organization Brand
                      </button>
                    );
                  })()}
                  {[
                    { name: "Sage & Peach", p: "#3d5c3d", s: "#fed7aa" },
                    { name: "Ocean & Sky", p: "#0f766e", s: "#bae6fd" },
                    { name: "Royal Indigo", p: "#4338ca", s: "#fde68a" },
                    { name: "Crimson & Gold", p: "#be123c", s: "#fed7aa" },
                    { name: "Charcoal & Amber", p: "#1e293b", s: "#fcd34d" },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setAccentColor(preset.p);
                        setSecondaryColor(preset.s);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-orange-200 text-[11px] font-bold text-slate-700 hover:bg-orange-100 cursor-pointer"
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-slate-300"
                        style={{ backgroundColor: preset.p }}
                      />
                      <span
                        className="h-3 w-3 rounded-full border border-slate-300"
                        style={{ backgroundColor: preset.s }}
                      />
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-2 bg-white rounded-xl border border-orange-200 px-3 py-2">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : "#3d5c3d"}
                    onChange={(e) => setAccentColor(e.target.value)}
                    aria-label="Primary brand color picker"
                    className="h-8 w-10 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <div className="flex-1">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Primary Brand Hex
                    </div>
                    <input
                      type="text"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      placeholder="#3d5c3d"
                      className="w-full text-xs font-mono font-bold text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 bg-white rounded-xl border border-orange-200 px-3 py-2">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(secondaryColor) ? secondaryColor : "#fed7aa"}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    aria-label="Secondary brand color picker"
                    className="h-8 w-10 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <div className="flex-1">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Secondary Accent Hex
                    </div>
                    <input
                      type="text"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      placeholder="#fed7aa"
                      className="w-full text-xs font-mono font-bold text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Event Visibility: Public vs Private */}
            <div className="rounded-2xl bg-orange-50/50 border border-orange-200 p-4 space-y-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 block">
                Event Visibility
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setVisibility("PUBLIC")}
                  className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                    visibility === "PUBLIC"
                      ? "bg-sage-700 text-white border-sage-800 shadow-sm"
                      : "bg-white text-slate-800 border-orange-200 hover:bg-orange-50"
                  }`}
                >
                  <div className="text-xs font-black">Public Event</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      visibility === "PUBLIC" ? "text-orange-100" : "text-slate-500"
                    }`}
                  >
                    Listed on EventsCity discovery feeds, organization pages &amp; search.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility("PRIVATE")}
                  className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                    visibility === "PRIVATE"
                      ? "bg-slate-900 text-white border-slate-950 shadow-sm"
                      : "bg-white text-slate-800 border-orange-200 hover:bg-orange-50"
                  }`}
                >
                  <div className="text-xs font-black">Private Event (Link Only)</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      visibility === "PRIVATE" ? "text-orange-200" : "text-slate-500"
                    }`}
                  >
                    Hidden from all platform listings; accessible only via the direct event link.
                  </div>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowMoreOptions(!showMoreOptions)}
              className="text-xs font-bold text-sage-800 hover:underline cursor-pointer"
            >
              {showMoreOptions
                ? "Hide Optional Settings"
                : "+ More Optional Settings (Capacity, Approval, Tags, Country)"}
            </button>

            {showMoreOptions && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-orange-100">
                <input
                  type="email"
                  value={organizerEmail}
                  onChange={(e) => setOrganizerEmail(e.target.value)}
                  placeholder="Organizer Email"
                  className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
                />
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Tags (AI, Tech)"
                  className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
                />
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Country"
                  className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
                />
                <input
                  type="text"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  placeholder="Timezone"
                  className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
                />
                <div className="sm:col-span-2 flex flex-wrap gap-4 text-xs font-bold text-slate-700 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={approvalRequired}
                      onChange={(e) => setApprovalRequired(e.target.checked)}
                      className="h-4 w-4 accent-sage-600"
                    />
                    Require Approval
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={waitlistEnabled}
                      onChange={(e) => setWaitlistEnabled(e.target.checked)}
                      className="h-4 w-4 accent-sage-600"
                    />
                    Enable Waitlist
                  </label>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleCreateEvent("DRAFT")}
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black shadow-sm cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MapPin className="w-4 h-4" />
              )}
              Create Event &amp; Choose Plan
            </button>
            <p className="text-[11px] text-slate-500 text-center">
              Next: choose a paid plan or continue free (up to 3 active free events) to enter your Event Studio.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

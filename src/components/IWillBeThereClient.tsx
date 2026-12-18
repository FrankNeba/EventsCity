"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toPng } from "html-to-image";
import {
  ArrowLeft,
  Calendar,
  Download,
  Globe,
  ImagePlus,
  Lock,
  MapPin,
  Move,
  RotateCcw,
  Share2,
  ShieldCheck,
  UserCheck,
  ZoomIn,
} from "lucide-react";
import {
  IWillBeThereTemplate,
  createDefaultIWillBeThereTemplate,
  iWillBeThereTemplateSchema,
} from "@/lib/design-schema";

interface CampaignProps {
  campaign: {
    id: string;
    slug: string;
    title: string;
    headline: string;
    subheadline?: string | null;
    instructions: string;
    consentText: string;
    accentColor: string;
    theme: string;
    templateDesignJson?: unknown;
    viewsCount: number;
    generationsCount: number;
    downloadsCount: number;
  };
  event: {
    id: string;
    slug: string;
    title: string;
    tagline?: string | null;
    category: string;
    startDate: string;
    timezone: string;
    isOnline: boolean;
    venueName?: string | null;
    city?: string | null;
    country?: string | null;
    organizerName: string;
    theme: string;
  };
}

export function IWillBeThereClient({ campaign, event }: CampaignProps) {
  const flyerRef = useRef<HTMLDivElement>(null);
  const parsedTpl = iWillBeThereTemplateSchema.safeParse(campaign.templateDesignJson);
  const tpl: IWillBeThereTemplate = parsedTpl.success
    ? parsedTpl.data
    : createDefaultIWillBeThereTemplate(campaign.headline);

  const [participantName, setParticipantName] = useState("");
  // Photo is stored ONLY in browser memory — NEVER uploaded or saved to server.
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [generatedOnce, setGeneratedOnce] = useState(false);
  const [stats, setStats] = useState({
    generationsCount: campaign.generationsCount,
    downloadsCount: campaign.downloadsCount,
  });
  const [notice, setNotice] = useState("");

  const scale = 0.4; // 1080x1350 -> 432x540 preview
  const panRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    function onMove(e: PointerEvent) {
      if (!panRef.current) return;
      const dx = (e.clientX - panRef.current.startX) / scale;
      const dy = (e.clientY - panRef.current.startY) / scale;
      setOffsetX(Math.max(-250, Math.min(250, Math.round(panRef.current.origX + dx))));
      setOffsetY(Math.max(-250, Math.min(250, Math.round(panRef.current.origY + dy))));
    }
    function onUp() {
      panRef.current = null;
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  useEffect(() => {
    fetch(`/api/campaigns/${campaign.id}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "VIEW" }),
    }).catch(() => {});
  }, [campaign.id]);

  function handleLocalPhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Please choose an image file (PNG, JPG, WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
        setNotice("");
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleGenerateAndDownload() {
    if (!flyerRef.current) return;
    setExporting(true);
    setNotice("");
    try {
      const dataUrl = await toPng(flyerRef.current, {
        width: tpl.width,
        height: tpl.height,
        pixelRatio: 2,
        cacheBust: true,
        style: {
          transform: "scale(1)",
          transformOrigin: "top left",
        },
      });

      const link = document.createElement("a");
      const safeName = (participantName || "attendee")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      link.download = `${event.slug}-${safeName}-i-will-be-there.png`;
      link.href = dataUrl;
      link.click();

      if (!generatedOnce) {
        setGeneratedOnce(true);
        const res = await fetch(`/api/campaigns/${campaign.id}/track`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "GENERATE" }),
        });
        const data = await res.json().catch(() => ({}));
        if (data.stats) {
          setStats({
            generationsCount: data.stats.generationsCount,
            downloadsCount: data.stats.downloadsCount,
          });
        }
      }

      const dlRes = await fetch(`/api/campaigns/${campaign.id}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DOWNLOAD" }),
      });
      const dlData = await dlRes.json().catch(() => ({}));
      if (dlData.stats) {
        setStats({
          generationsCount: dlData.stats.generationsCount,
          downloadsCount: dlData.stats.downloadsCount,
        });
      }

      setNotice(
        "Your personalized PNG flyer has been downloaded. Your photo was never uploaded or saved."
      );
    } catch (err) {
      console.error("Flyer export error:", err);
      setNotice("Could not render PNG. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  async function handleShareLink() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${campaign.headline} — ${event.title}`,
          text: `Create your own ${event.title} flyer!`,
          url,
        });
      } catch {
        // cancelled
      }
    } else {
      await navigator.clipboard.writeText(url);
      setNotice("Campaign link copied to clipboard!");
    }
    fetch(`/api/campaigns/${campaign.id}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SHARE" }),
    }).catch(() => {});
  }

  const formattedDate = new Date(event.startDate).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const locationLabel = event.isOnline
    ? "Live Online Event"
    : [event.venueName, event.city].filter(Boolean).join(" • ") || "Venue TBA";

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/events/${event.slug}`}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-orange-200 text-sm font-bold text-slate-700 hover:bg-orange-50 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-sage-700" />
          Back to {event.title}
        </Link>

        <div className="inline-flex items-center gap-2 rounded-full bg-sage-100 border border-sage-300 px-4 py-1.5 text-xs font-bold text-sage-900">
          <ShieldCheck className="w-4 h-4 text-sage-700" />
          Privacy Guarantee: Your photo stays in your browser and is NEVER saved
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Participant Photo Upload, Zoom & Crop Controls ONLY */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-700 text-white px-3 py-1 text-xs font-black uppercase tracking-wider">
                <Lock className="w-3 h-3" />
                {campaign.headline}
              </span>
              <span className="text-xs font-bold text-slate-500">
                {stats.generationsCount} generated • {stats.downloadsCount} downloaded
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
              {event.title}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Upload your photo, zoom and crop it inside the frame, and download your flyer. The
              flyer design is locked by {event.organizerName}.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-5">
            {tpl.nameSlot.enabled && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  1. Your Name
                </label>
                <input
                  type="text"
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                  placeholder="Enter your name"
                  maxLength={40}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                />
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                {tpl.nameSlot.enabled ? "2." : "1."} Upload Your Photo (Browser-Only)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-bold cursor-pointer shadow-sm transition-colors">
                  <ImagePlus className="w-4 h-4" />
                  {photoDataUrl ? "Change Photo" : "Choose Photo from Device"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLocalPhotoSelect}
                    className="hidden"
                  />
                </label>

                {photoDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoDataUrl(null);
                      setZoom(1);
                      setOffsetX(0);
                      setOffsetY(0);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Photo
                  </button>
                )}
              </div>
              <p className="text-xs text-sage-800 font-semibold">
                {campaign.consentText}
              </p>
            </div>

            {photoDataUrl && (
              <div className="rounded-xl bg-orange-50 border border-orange-200 p-4 space-y-3">
                <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-sage-700" />
                  Zoom &amp; Crop Photo (or drag directly on your photo)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                      <ZoomIn className="w-3 h-3" /> Zoom ({zoom.toFixed(1)}x)
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.05}
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="w-full accent-sage-600"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">
                      Crop X ({offsetX}px)
                    </label>
                    <input
                      type="range"
                      min={-250}
                      max={250}
                      step={4}
                      value={offsetX}
                      onChange={(e) => setOffsetX(Number(e.target.value))}
                      className="w-full accent-sage-600"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">
                      Crop Y ({offsetY}px)
                    </label>
                    <input
                      type="range"
                      min={-250}
                      max={250}
                      step={4}
                      value={offsetY}
                      onChange={(e) => setOffsetY(Number(e.target.value))}
                      className="w-full accent-sage-600"
                    />
                  </div>
                </div>
              </div>
            )}

            {notice && (
              <div className="rounded-xl bg-sage-50 border border-sage-200 px-4 py-3 text-xs font-bold text-sage-800">
                {notice}
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={handleGenerateAndDownload}
                disabled={exporting}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                {exporting ? "Rendering PNG..." : "Download My Flyer (PNG)"}
              </button>

              <button
                type="button"
                onClick={handleShareLink}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-orange-300 hover:bg-orange-400 text-slate-950 text-sm font-black transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share Link
              </button>
            </div>
          </div>
        </div>

        {/* Right: Creator's Locked Design + Participant Photo Slot */}
        <div className="lg:col-span-6 flex flex-col items-center">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Live Preview (Drag photo inside frame to crop)
          </div>
          <div
            style={{
              width: Math.round(tpl.width * scale),
              height: Math.round(tpl.height * scale),
            }}
            className="relative rounded-3xl overflow-hidden shadow-xl border border-orange-200"
          >
            <div
              ref={flyerRef}
              style={{
                width: tpl.width,
                height: tpl.height,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                background: tpl.backgroundGradient || tpl.backgroundColor,
              }}
              className="relative select-none overflow-hidden"
            >
              {tpl.readyMadeImageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={tpl.readyMadeImageUrl}
                  alt={event.title}
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <>
                  <div className="pointer-events-none absolute top-16 left-16 right-16 flex justify-between items-center">
                    <span className="rounded-full bg-orange-300 text-slate-950 px-8 py-3 text-2xl font-black uppercase tracking-wider">
                      {tpl.headlineText || campaign.headline}
                    </span>
                    <span className="rounded-full bg-white/25 text-white px-6 py-2.5 text-xl font-bold uppercase">
                      {event.category}
                    </span>
                  </div>

                  {tpl.showEventFooter && (
                    <div className="pointer-events-none absolute bottom-16 left-16 right-16 rounded-3xl bg-slate-950/80 border-2 border-white/25 p-8 text-white">
                      <div className="text-4xl font-black truncate">{event.title}</div>
                      <div className="mt-3 flex flex-wrap items-center gap-6 text-2xl font-semibold text-orange-100">
                        <span className="inline-flex items-center gap-2">
                          <Calendar className="w-6 h-6 text-orange-300" />
                          {formattedDate}
                        </span>
                        <span className="inline-flex items-center gap-2">
                          {event.isOnline ? (
                            <Globe className="w-6 h-6 text-orange-300" />
                          ) : (
                            <MapPin className="w-6 h-6 text-orange-300" />
                          )}
                          {locationLabel}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Participant Photo Slot (Interactive Pan/Crop when photo loaded) */}
              <div
                onPointerDown={(e) => {
                  if (!photoDataUrl) return;
                  panRef.current = {
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: offsetX,
                    origY: offsetY,
                  };
                }}
                style={{
                  position: "absolute",
                  left: tpl.photoSlot.x,
                  top: tpl.photoSlot.y,
                  width: tpl.photoSlot.width,
                  height: tpl.photoSlot.height,
                  borderRadius: tpl.photoSlot.borderRadius,
                  border: `${tpl.photoSlot.borderWidth}px solid ${tpl.photoSlot.borderColor}`,
                  overflow: "hidden",
                  backgroundColor: photoDataUrl ? "transparent" : "rgba(15, 23, 42, 0.35)",
                  cursor: photoDataUrl ? "grab" : "default",
                }}
                className="flex flex-col items-center justify-center text-white"
              >
                {photoDataUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={photoDataUrl}
                    alt="Your cropped photo"
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none"
                    style={{
                      transform: `translate(${offsetX}px, ${offsetY}px) scale(${zoom})`,
                    }}
                  />
                ) : (
                  <div className="text-center px-6">
                    <UserCheck className="w-24 h-24 mx-auto opacity-80" />
                    <p className="mt-3 text-2xl font-black uppercase tracking-wider opacity-90">
                      Your Photo Here
                    </p>
                  </div>
                )}
              </div>

              {/* Participant Name Slot */}
              {tpl.nameSlot.enabled && (
                <div
                  style={{
                    position: "absolute",
                    left: tpl.nameSlot.x,
                    top: tpl.nameSlot.y,
                    width: tpl.nameSlot.width,
                    height: tpl.nameSlot.height,
                    fontSize: tpl.nameSlot.fontSize,
                    color: tpl.nameSlot.color,
                    backgroundColor: tpl.nameSlot.backgroundColor,
                    borderRadius: tpl.nameSlot.borderRadius,
                    textAlign: tpl.nameSlot.align,
                  }}
                  className="pointer-events-none flex items-center justify-center font-black px-6"
                >
                  {participantName.trim() || "Your Name"}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

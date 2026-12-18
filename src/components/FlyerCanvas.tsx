"use client";

import React from "react";
import { Calendar, MapPin, Globe, Layers, UserCheck } from "lucide-react";
import { getFlyerTheme } from "@/lib/themes";

export interface FlyerRenderData {
  title: string;
  tagline?: string | null;
  category: string;
  theme?: string | null;
  layout?: string | null;
  coverImageUrl?: string | null;
  flyerBadge?: string | null;
  startDate: string | Date;
  endDate?: string | Date | null;
  isOnline?: boolean;
  venueName?: string | null;
  city?: string | null;
  country?: string | null;
  organizerName: string;
  tags?: string[];
  isFree?: boolean;
  aspectRatioClass?: string;
}

function formatFlyerDate(d: string | Date) {
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "Date TBA";
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatFlyerTime(d: string | Date) {
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export const FlyerCanvas = React.forwardRef<
  HTMLDivElement,
  {
    flyer: FlyerRenderData;
    compact?: boolean;
    className?: string;
  }
>(function FlyerCanvas({ flyer, compact = false, className = "" }, ref) {
  const theme = getFlyerTheme(flyer.theme);
  const layout = flyer.layout || "poster";
  const isLightTheme = theme.id === "arctic-prism" || theme.id === "sunny-amber";

  const locationLabel = flyer.isOnline
    ? "Live Online Event"
    : [flyer.venueName, flyer.city].filter(Boolean).join(" • ") || "Venue TBA";

  const dateText = formatFlyerDate(flyer.startDate);
  const timeText = formatFlyerTime(flyer.startDate);
  const aspect = flyer.aspectRatioClass || "aspect-[4/5]";

  return (
    <div
      ref={ref}
      className={`relative overflow-hidden rounded-none shadow-lg select-none ${theme.surfaceClass} ${theme.textOnBg} ${
        compact ? "aspect-[4/5]" : `${aspect} w-full`
      } flex flex-col justify-between ${className}`}
    >
      {/* Solid geometric corner accents (no gradients) */}
      <div
        className={`pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full ${
          isLightTheme ? "bg-sky-200/70" : "bg-white/15"
        }`}
      />
      <div
        className={`pointer-events-none absolute -bottom-14 -left-14 h-40 w-40 rounded-full ${
          isLightTheme ? "bg-cyan-200/60" : "bg-slate-950/15"
        }`}
      />

      {/* Cover Image for non-split layouts */}
      {flyer.coverImageUrl && layout !== "split" && (
        <div className="absolute inset-0 z-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={flyer.coverImageUrl}
            alt={flyer.title}
            className="h-full w-full object-cover"
          />
          <div
            className={`absolute inset-0 ${
              isLightTheme ? "bg-white/75" : "bg-slate-950/60"
            }`}
          />
        </div>
      )}

      {/* Top Bar: Category & Badge */}
      <div
        className={`relative z-10 flex items-center justify-between gap-2 ${
          compact ? "p-3.5" : "p-5 sm:p-6"
        }`}
      >
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${theme.badgeClass}`}
        >
          <Layers className="w-3 h-3" />
          {flyer.category}
        </span>

        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider shadow-sm ${
            isLightTheme ? "bg-slate-900 text-white" : "bg-white text-slate-900"
          }`}
        >
          {flyer.flyerBadge || "FREE ENTRY"}
        </span>
      </div>

      {/* Split Layout Media Frame */}
      {layout === "split" && (
        <div
          className={`relative z-10 ${
            compact ? "mx-3.5 h-28" : "mx-5 sm:mx-6 h-44 sm:h-52"
          } rounded-xl overflow-hidden border-2 border-white/40 shadow-md bg-slate-900/15 flex items-center justify-center`}
        >
          {flyer.coverImageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={flyer.coverImageUrl}
              alt={flyer.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="text-center px-4">
              <Layers className="w-8 h-8 mx-auto mb-1 opacity-85" />
              <p className="text-xs font-bold uppercase tracking-widest opacity-85">
                {flyer.category}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Center Typography */}
      <div
        className={`relative z-10 my-auto ${
          compact ? "px-3.5 py-2" : "px-5 sm:px-6 py-4"
        }`}
      >
        <h3
          className={`font-black tracking-tight leading-[1.08] ${
            layout === "bold"
              ? compact
                ? "text-xl sm:text-2xl uppercase"
                : "text-3xl sm:text-4xl uppercase"
              : compact
              ? "text-lg sm:text-xl"
              : "text-2xl sm:text-3xl"
          } line-clamp-3`}
        >
          {flyer.title || "Your Event Title"}
        </h3>

        {flyer.tagline && (
          <p
            className={`mt-2 ${theme.mutedOnBg} ${
              compact ? "text-xs line-clamp-2" : "text-sm sm:text-base line-clamp-3"
            } font-semibold leading-snug`}
          >
            {flyer.tagline}
          </p>
        )}

        {!compact && flyer.tags && flyer.tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {flyer.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                  isLightTheme
                    ? "bg-sky-100 text-sky-900 border border-sky-200"
                    : "bg-slate-950/25 text-white border border-white/20"
                }`}
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Metadata Strip */}
      <div
        className={`relative z-10 ${
          compact ? "m-3 p-3" : "m-4 sm:m-5 p-4"
        } rounded-xl border ${
          isLightTheme
            ? "bg-white border-sky-200 text-slate-900 shadow-sm"
            : "bg-slate-950/75 border-white/25 text-white"
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Calendar
              className={`w-3.5 h-3.5 shrink-0 ${
                isLightTheme ? "text-sky-600" : "text-cyan-300"
              }`}
            />
            <span className="truncate">
              {dateText} {timeText ? `• ${timeText}` : ""}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium opacity-95">
            {flyer.isOnline ? (
              <Globe
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLightTheme ? "text-sky-600" : "text-cyan-300"
                }`}
              />
            ) : (
              <MapPin
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLightTheme ? "text-sky-600" : "text-cyan-300"
                }`}
              />
            )}
            <span className="truncate">{locationLabel}</span>
          </div>
          {!compact && (
            <div className="pt-1.5 mt-1.5 border-t border-current/15 flex items-center justify-between text-[11px] font-semibold opacity-95">
              <span className="inline-flex items-center gap-1.5 truncate">
                <UserCheck
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isLightTheme ? "text-emerald-600" : "text-emerald-300"
                  }`}
                />
                Hosted by {flyer.organizerName || "Organizer"}
              </span>
              <span
                className={`uppercase tracking-wider font-extrabold ${
                  isLightTheme ? "text-sky-700" : "text-cyan-300"
                }`}
              >
                RSVP Open
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

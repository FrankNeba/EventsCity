"use client";

import React from "react";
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
  ticketPrice?: number;
  currency?: string;
  aspectRatioClass?: string;
}

/**
 * Clean Event Flyer Renderer.
 * - When an event has an uploaded/designed flyer (`coverImageUrl`), render ONLY the
 *   clean, unobstructed flyer artwork — NEVER slap location, time, tags, or badges over it.
 * - When no flyer image is uploaded yet, render a clean minimal typographic cover
 *   with ONLY the title/tagline/organizer (no location, time, or tags clutter).
 */
export const FlyerCanvas = React.forwardRef<
  HTMLDivElement,
  {
    flyer: FlyerRenderData;
    compact?: boolean;
    className?: string;
  }
>(function FlyerCanvas({ flyer, compact = false, className = "" }, ref) {
  const theme = getFlyerTheme(flyer.theme);
  const isLightTheme = theme.id === "arctic-prism" || theme.id === "sunny-amber";
  const aspect = flyer.aspectRatioClass || "aspect-[4/5]";

  if (flyer.coverImageUrl) {
    return (
      <div
        ref={ref}
        className={`relative overflow-hidden rounded-2xl bg-slate-950 shadow-md select-none ${
          compact ? "aspect-[4/5]" : "w-full"
        } ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={flyer.coverImageUrl}
          alt={flyer.title || "Event Flyer"}
          className={
            compact
              ? "h-full w-full object-cover"
              : "w-full h-auto max-h-[680px] object-contain mx-auto block"
          }
        />
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={`relative overflow-hidden rounded-2xl shadow-md select-none ${theme.surfaceClass} ${theme.textOnBg} ${
        compact ? "aspect-[4/5]" : `${aspect} w-full`
      } flex flex-col justify-between ${className}`}
    >
      {/* Subtle geometric accents */}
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

      {/* Minimal Title Focus (no location, time, or tags stamped on the flyer) */}
      <div
        className={`relative z-10 my-auto text-center ${
          compact ? "px-4 py-6" : "px-6 sm:px-8 py-10"
        }`}
      >
        <h3
          className={`font-black tracking-tight leading-[1.08] ${
            compact ? "text-xl sm:text-2xl" : "text-3xl sm:text-4xl"
          } line-clamp-4`}
        >
          {flyer.title || "Your Event Title"}
        </h3>

        {flyer.tagline && (
          <p
            className={`mt-3 ${theme.mutedOnBg} ${
              compact ? "text-xs line-clamp-2" : "text-sm sm:text-base line-clamp-3"
            } font-semibold leading-snug`}
          >
            {flyer.tagline}
          </p>
        )}
      </div>

      {!compact && flyer.organizerName && (
        <div className="relative z-10 px-6 pb-5 text-center text-xs font-bold opacity-85">
          {flyer.organizerName}
        </div>
      )}
    </div>
  );
});

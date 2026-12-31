"use client";

import React from "react";
import Link from "next/link";
import { Users, Calendar, ArrowUpRight, MapPin, Globe } from "lucide-react";
import { FlyerCanvas, FlyerRenderData } from "./FlyerCanvas";

export interface EventCardItem extends FlyerRenderData {
  id: string;
  slug: string;
  viewsCount: number;
  sharesCount: number;
  isFeatured?: boolean;
  isFree?: boolean;
  ticketPrice?: number;
  currency?: string;
  _count?: {
    rsvps: number;
    bookmarks: number;
    campaigns?: number;
  };
}

export function EventCard({ event }: { event: EventCardItem }) {
  const rsvpCount = event._count?.rsvps ?? 0;
  const isPaid = event.isFree === false && (event.ticketPrice ?? 0) > 0;
  const dateLabel = new Date(event.startDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  return (
    <Link
      href={`/events/${event.slug}`}
      className="group flex flex-col rounded-2xl bg-white border border-orange-200 p-3 shadow-sm hover:shadow-lg hover:border-sage-500 transition-all duration-200"
    >
      <FlyerCanvas flyer={event} compact />

      <div className="pt-3 px-1.5 pb-1 flex flex-col flex-1 justify-between gap-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sage-700 truncate">
              {event.category}
            </span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black ${
                isPaid
                  ? "bg-orange-100 text-sage-950"
                  : "bg-emerald-50 text-emerald-800"
              }`}
            >
              {isPaid
                ? `${Math.round(event.ticketPrice || 0).toLocaleString()} ${event.currency || "XAF"}`
                : "Free"}
            </span>
          </div>

          <h4 className="font-extrabold text-slate-900 text-base leading-snug line-clamp-1 group-hover:text-sage-700 transition-colors">
            {event.title}
          </h4>

          <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-sage-600" />
              {dateLabel}
            </span>
            <span className="inline-flex items-center gap-1 truncate">
              {event.isOnline ? (
                <>
                  <Globe className="w-3.5 h-3.5 text-sage-600 shrink-0" />
                  Online
                </>
              ) : (
                <>
                  <MapPin className="w-3.5 h-3.5 text-sage-600 shrink-0" />
                  <span className="truncate">{event.city || "TBA"}</span>
                </>
              )}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-orange-100 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1 font-semibold text-sage-800">
            <Users className="w-3.5 h-3.5" />
            {rsvpCount} Going
          </span>
          <span className="inline-flex items-center gap-0.5 font-black text-sage-700 group-hover:translate-x-0.5 transition-transform">
            Register
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

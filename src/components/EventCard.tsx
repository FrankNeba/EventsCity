"use client";

import React from "react";
import Link from "next/link";
import { Users, Eye, ArrowUpRight, MapPin, Globe } from "lucide-react";
import { FlyerCanvas, FlyerRenderData } from "./FlyerCanvas";

export interface EventCardItem extends FlyerRenderData {
  id: string;
  slug: string;
  viewsCount: number;
  sharesCount: number;
  isFeatured?: boolean;
  _count?: {
    rsvps: number;
    bookmarks: number;
    campaigns?: number;
  };
}

export function EventCard({ event }: { event: EventCardItem }) {
  const rsvpCount = event._count?.rsvps ?? 0;

  return (
    <Link
      href={`/events/${event.slug}`}
      className="group flex flex-col rounded-2xl bg-white border border-orange-200 p-3 shadow-sm hover:shadow-lg hover:border-sage-500 transition-all duration-200"
    >
      <div className="relative">
        <FlyerCanvas flyer={event} compact />
        {event.isFeatured && (
          <span className="absolute bottom-5 right-5 z-20 rounded-full bg-orange-300 text-slate-950 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider shadow-sm">
            Featured
          </span>
        )}
      </div>

      <div className="pt-3 px-1.5 pb-1 flex flex-col flex-1 justify-between gap-2.5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sage-700">
              {event.category}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
              {event.isOnline ? (
                <>
                  <Globe className="w-3.5 h-3.5 text-sage-600" />
                  Online
                </>
              ) : (
                <>
                  <MapPin className="w-3.5 h-3.5 text-sage-600" />
                  {event.city || "TBA"}
                </>
              )}
            </span>
          </div>
          <h4 className="mt-1 font-extrabold text-slate-900 text-base leading-snug line-clamp-1 group-hover:text-sage-700 transition-colors">
            {event.title}
          </h4>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-orange-100 text-xs text-slate-600">
          <div className="flex items-center gap-3 font-semibold">
            <span className="inline-flex items-center gap-1 text-sage-800">
              <Users className="w-3.5 h-3.5" />
              {rsvpCount} Registered
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Eye className="w-3.5 h-3.5" />
              {event.viewsCount}
            </span>
          </div>
          <span className="inline-flex items-center gap-0.5 font-bold text-sage-700 group-hover:translate-x-0.5 transition-transform">
            Open
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

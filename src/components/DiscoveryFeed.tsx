"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Zap,
  PlusCircle,
  Calendar,
  MapPin,
  ArrowRight,
  SlidersHorizontal,
  Megaphone,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { EVENT_CATEGORIES } from "@/lib/themes";
import { EventCard, EventCardItem } from "./EventCard";
import { FlyerCanvas } from "./FlyerCanvas";

export interface DiscoveryCampaignItem {
  id: string;
  slug: string;
  title: string;
  headline: string;
  accentColor: string;
  generationsCount: number;
  eventTitle: string;
  eventSlug: string;
  city?: string | null;
}

export function DiscoveryFeed({
  initialEvents,
}: {
  initialEvents: EventCardItem[];
}) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedCity, setSelectedCity] = useState("All");

  const cities = useMemo(() => {
    const set = new Set<string>();
    initialEvents.forEach((e) => {
      if (e.city) set.add(e.city);
    });
    return ["All", ...Array.from(set).sort()];
  }, [initialEvents]);

  const filteredEvents = useMemo(() => {
    return initialEvents.filter((ev) => {
      if (selectedCategory !== "All" && ev.category !== selectedCategory) {
        return false;
      }
      if (selectedCity !== "All" && (ev.city || "").toLowerCase() !== selectedCity.toLowerCase()) {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hay = [
          ev.title,
          ev.tagline,
          ev.category,
          ev.city,
          ev.venueName,
          ev.organizerName,
          ...(ev.tags || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialEvents, query, selectedCategory, selectedCity]);

  const heroFeatured = initialEvents.find((e) => e.isFeatured) || initialEvents[0];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-10">
      {/* Full-Width Peach & Sage Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-sage-700 text-white shadow-lg p-6 sm:p-10 lg:p-12 border border-sage-600">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-orange-300 text-slate-950 px-4 py-1.5 text-xs font-black uppercase tracking-wider">
              <Zap className="w-3.5 h-3.5" />
              Upcoming Events on EventsCity
            </div>

            <h1 className="text-3xl sm:text-5xl xl:text-6xl font-black tracking-tight leading-[1.05]">
              Discover upcoming events, register in seconds, and get your QR pass.
            </h1>

            <p className="text-base sm:text-lg text-orange-50 max-w-3xl leading-relaxed font-medium">
              Browse published physical, virtual, and hybrid events. Register with instant PDF
              receipts and participate in each event&apos;s I Will Be There campaign.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/create"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-orange-300 text-slate-950 font-black text-sm shadow-sm hover:bg-orange-200 transition-colors"
              >
                <PlusCircle className="w-4 h-4" />
                Create an Event
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800 transition-colors"
              >
                My Studio
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#discover-grid"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-sage-800 border border-orange-300 text-white font-bold text-sm hover:bg-sage-900 transition-colors"
              >
                Browse Events ({initialEvents.length})
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-3 text-xs sm:text-sm font-semibold text-orange-100">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-orange-300" />
                {initialEvents.length} Published Upcoming Events
              </span>
              <span className="inline-flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-orange-300" />
                Instant QR Pass &amp; PDF Receipt
              </span>
            </div>
          </div>

          {heroFeatured && (
            <div className="lg:col-span-4 flex justify-center lg:justify-end">
              <Link
                href={`/events/${heroFeatured.slug}`}
                className="w-full max-w-[330px] block group"
              >
                <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-orange-200">
                  <span>Featured Upcoming Event</span>
                  <span className="group-hover:translate-x-0.5 transition-transform">
                    View Page &rarr;
                  </span>
                </div>
                <FlyerCanvas
                  flyer={heroFeatured}
                  compact
                  className="ring-4 ring-white/30 group-hover:scale-[1.01] transition-transform"
                />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Search & Filter Bar */}
      <section
        id="discover-grid"
        className="rounded-2xl bg-white border border-orange-200 p-4 sm:p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-sage-700 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search upcoming events by title, venue, city, organizer, or tag..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-orange-200 bg-orange-50 text-xs font-semibold text-slate-700">
              <MapPin className="w-3.5 h-3.5 text-sage-700" />
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                aria-label="Filter by city"
                className="bg-transparent focus:outline-none font-bold text-slate-800 cursor-pointer"
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c === "All" ? "All Cities" : c}
                  </option>
                ))}
              </select>
            </div>

            {(query || selectedCategory !== "All" || selectedCity !== "All") && (
              <button
                onClick={() => {
                  setQuery("");
                  setSelectedCategory("All");
                  setSelectedCity("All");
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-sage-800 bg-orange-100 hover:bg-orange-200 transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 shrink-0 pr-1">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Category:
          </span>
          {["All", ...EVENT_CATEGORIES].map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-sage-700 text-white shadow-sm"
                    : "bg-orange-50 text-slate-700 border border-orange-200 hover:bg-orange-100"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Full-Width Events Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              {selectedCategory === "All" ? "Upcoming Event Flyers" : selectedCategory}
            </h2>
            <p className="text-sm text-slate-500">
              Showing {filteredEvents.length} {filteredEvents.length === 1 ? "event" : "events"}
            </p>
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="rounded-3xl bg-white border border-sky-200 p-12 text-center space-y-4">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center">
              <Calendar className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">No matching event flyers found</h3>
            <p className="text-sm text-slate-500">
              Try clearing your search filters or design a brand-new flyer in the studio.
            </p>
            <Link
              href="/create"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-bold hover:bg-sky-700 transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              Create Event Flyer
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
            {filteredEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>

      {/* Bottom CTA Strip */}
      <section className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <h3 className="text-xl font-black text-slate-900">
            Hosting a conference, meetup, concert, or workshop?
          </h3>
          <p className="text-sm text-slate-600">
            Create your event, design your flyer, launch campaigns, and manage QR check-in in one studio.
          </p>
        </div>
        <Link
          href="/create"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-bold text-sm shadow-sm shrink-0 transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          Create Event
        </Link>
      </section>
    </div>
  );
}

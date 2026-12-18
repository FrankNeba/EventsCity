"use client";

import React from "react";
import { usePathname } from "next/navigation";

export function SiteFooter() {
  const pathname = usePathname();
  const isEventPublicPage =
    (pathname.startsWith("/events/") && pathname !== "/events") ||
    pathname.startsWith("/org/");

  if (isEventPublicPage) {
    return (
      <footer className="w-full border-t border-orange-200 bg-white py-6 px-4 sm:px-6 lg:px-8 mt-16">
        <div className="w-full flex items-center justify-center gap-2 text-sm text-slate-600">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-sage-700 text-orange-200 font-black text-[10px]">
            EC
          </span>
          <span className="font-bold text-slate-700">Powered by EventsCity</span>
        </div>
      </footer>
    );
  }

  return (
    <footer className="w-full border-t border-orange-200 bg-white py-8 px-4 sm:px-6 lg:px-8 mt-16">
      <div className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-slate-600">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sage-700 text-orange-200 font-black text-xs">
            EC
          </span>
          <span className="font-bold text-slate-900">EventsCity</span>
          <span className="text-sage-900 bg-orange-100 border border-orange-200 px-2.5 py-0.5 rounded-full text-xs font-semibold">
            Events Management System
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-6 font-medium">
          <a href="/dashboard" className="hover:text-sage-700 transition-colors">
            My Studio
          </a>
          <a href="/create" className="hover:text-sage-700 transition-colors">
            Create Event
          </a>
          <a href="/events" className="hover:text-sage-700 transition-colors">
            Upcoming Events
          </a>
          <a href="/pricing" className="hover:text-sage-700 transition-colors">
            Plans &amp; Billing
          </a>
        </div>
      </div>
    </footer>
  );
}

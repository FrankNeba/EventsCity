"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mail, MessageCircle } from "lucide-react";

export function SiteFooter({ isSubdomain = false }: { isSubdomain?: boolean }) {
  const pathname = usePathname();
  const isEventPublicPage =
    isSubdomain ||
    (pathname.startsWith("/events/") && pathname !== "/events") ||
    pathname.startsWith("/org/") ||
    pathname.startsWith("/c/");

  if (isEventPublicPage) {
    const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "eventscity.online")
      .split(":")[0]
      .trim();
    const createHref = isSubdomain ? `https://${rootDomain}/create` : "/create";

    return (
      <footer className="w-full border-t border-orange-200 bg-white py-6 px-4 sm:px-6 lg:px-8 mt-16">
        <div className="w-full flex flex-wrap items-center justify-center gap-3 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt="EventsCity"
              className="h-6 w-6 rounded-md object-contain bg-white border border-orange-200 p-0.5"
            />
            <span className="font-bold text-slate-700">Powered by EventsCity</span>
          </div>
          <span className="text-slate-300">•</span>
          <a
            href={createHref}
            className="font-extrabold text-sage-800 hover:text-sage-950 underline underline-offset-2"
          >
            Have an event?
          </a>
        </div>
      </footer>
    );
  }

  return (
    <footer className="w-full border-t border-orange-200 bg-white pt-12 pb-8 px-4 sm:px-6 lg:px-8 mt-16">
      <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-orange-100">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt="EventsCity"
              className="h-9 w-9 rounded-xl object-contain bg-white border border-orange-200 p-0.5"
            />
            <div>
              <div className="font-black text-slate-900 text-base leading-none">EventsCity</div>
              <div className="text-[11px] font-bold text-sage-700 mt-0.5">
                Events &amp; Ticketing OS
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed max-w-xs">
            Create events, design custom flyers, run browser-only I Will Be There campaigns, collect
            MTN MoMo &amp; Orange Money ticket sales, and check in guests with QR passes.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">Platform</h3>
          <ul className="space-y-2 text-sm font-medium text-slate-600">
            <li>
              <Link href="/dashboard" className="hover:text-sage-700 transition-colors">
                My Studio
              </Link>
            </li>
            <li>
              <Link href="/create" className="hover:text-sage-700 transition-colors">
                Create Event
              </Link>
            </li>
            <li>
              <Link href="/events" className="hover:text-sage-700 transition-colors">
                Upcoming Events
              </Link>
            </li>
            <li>
              <Link href="/pricing" className="hover:text-sage-700 transition-colors">
                Plans &amp; Billing
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
            Company &amp; Legal
          </h3>
          <ul className="space-y-2 text-sm font-medium text-slate-600">
            <li>
              <Link href="/about" className="hover:text-sage-700 transition-colors">
                About EventsCity
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-sage-700 transition-colors">
                Contact &amp; Support
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="hover:text-sage-700 transition-colors">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-sage-700 transition-colors">
                Terms &amp; Conditions
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
            Direct Support
          </h3>
          <div className="space-y-2.5 text-sm text-slate-600">
            <a
              href="https://wa.me/237677482442"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 font-semibold text-sage-800 hover:underline"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              WhatsApp: +237 677 482 442
            </a>
            <a
              href="mailto:ngwafranklin29@gmail.com"
              className="flex items-center gap-2 font-semibold text-slate-700 hover:text-sage-800 hover:underline"
            >
              <Mail className="w-4 h-4 shrink-0" />
              ngwafranklin29@gmail.com
            </a>
          </div>
        </div>
      </div>

      <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-medium">
        <span>© {new Date().getFullYear()} EventsCity. All rights reserved.</span>
        <span>MTN MoMo &amp; Orange Money Ticketing • eventscity.online</span>
      </div>
    </footer>
  );
}

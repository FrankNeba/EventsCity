import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Globe, Palette, QrCode, Wallet } from "lucide-react";
import { FaqSection } from "@/components/FaqSection";

export const metadata: Metadata = {
  title: "About EventsCity",
  description:
    "Learn how EventsCity helps event creators design flyers, sell tickets with MTN MoMo & Orange Money, run viral campaigns, and manage QR check-in.",
};

export default function AboutPage() {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-8 space-y-10">
      <section className="rounded-3xl bg-sage-700 text-white p-8 sm:p-12 shadow-lg space-y-4">
        <span className="inline-block rounded-full bg-orange-300 text-slate-950 px-3.5 py-1 text-xs font-black uppercase tracking-wider">
          About EventsCity
        </span>
        <h1 className="text-3xl sm:text-5xl font-black tracking-tight max-w-4xl leading-tight">
          Built to power modern events, ticketing, and viral attendee campaigns.
        </h1>
        <p className="text-orange-50 text-base sm:text-lg max-w-3xl leading-relaxed">
          EventsCity brings together event creation, Canva-grade flyer design, browser-only &ldquo;I
          Will Be There&rdquo; attendee flyers, MTN MoMo &amp; Orange Money ticketing, and door QR
          check-in into one unified organizer studio.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/create"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-300 hover:bg-orange-200 text-slate-950 font-black text-sm"
          >
            Create an Event
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-sage-800 border border-sage-400 hover:bg-sage-900 text-white font-bold text-sm"
          >
            Contact Support
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          {
            icon: Palette,
            title: "Visual Flyer Studio",
            desc: "Design custom flyers with brand hex colors, templates, and sharp-edge exports, or upload ready-made artwork.",
          },
          {
            icon: Wallet,
            title: "MoMo Ticketing (92% Payout)",
            desc: "Collect ticket payments via MTN MoMo & Orange Money with an 8% platform fee and fast MoMo withdrawals.",
          },
          {
            icon: QrCode,
            title: "Gate QR Check-In",
            desc: "Large-QR PDF tickets, camera scanning, manual ticket entry, and instant checked-in CSV exports.",
          },
          {
            icon: Globe,
            title: "Organization Subdomains",
            desc: "Dedicated <org>.eventscity.online portals showcasing upcoming and past events for your brand.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-3"
            >
              <div className="h-11 w-11 rounded-xl bg-orange-100 text-sage-800 flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-base font-black text-slate-900">{item.title}</h2>
              <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          );
        })}
      </section>

      <section className="rounded-3xl bg-white border border-orange-200 p-8 shadow-sm space-y-4">
        <h2 className="text-xl font-black text-slate-900">Why Organizers Choose EventsCity</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm font-semibold text-slate-700">
          {[
            "Up to 3 active/upcoming events free forever (past events not counted)",
            "WhatsApp & social rich flyer previews on every shared event link",
            "Team invites for Event Admins and Check-In-only gate staff",
            "Full CRUD on speakers, sessions, sponsors, and registration fields",
          ].map((pt) => (
            <div key={pt} className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-sage-700 shrink-0 mt-0.5" />
              <span>{pt}</span>
            </div>
          ))}
        </div>
      </section>

      <FaqSection />
    </div>
  );
}

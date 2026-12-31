import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { FaqSection } from "@/components/FaqSection";
import {
  ArrowRight,
  Calendar,
  Megaphone,
  Palette,
  PlusCircle,
  QrCode,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-10">
      {/* Bright Solid Full-Width Hero */}
      <section className="rounded-3xl bg-sage-700 text-white p-8 sm:p-12 lg:p-16 shadow-lg space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-orange-300 text-slate-950 px-4 py-1.5 text-xs font-black uppercase tracking-wider">
          <Zap className="w-3.5 h-3.5" />
          EventsCity — All-in-One Events &amp; Ticketing OS
        </div>

        <h1 className="text-3xl sm:text-5xl xl:text-6xl font-black tracking-tight leading-[1.06] max-w-5xl">
          Launch events in minutes. Design flyers, sell MoMo tickets, and scan QR passes at the gate.
        </h1>

        <p className="text-base sm:text-lg text-orange-50 max-w-3xl leading-relaxed font-medium">
          As generous as Google Forms — built for Cameroon events: unlimited free events &amp;
          registrations, 1-tap attendee checkout, MTN MoMo &amp; Orange Money ticketing (keep 100%
          with buyer-paid fees), secure online check-in, custom certificates, and viral I Will Be
          There flyers.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/create"
            className="inline-flex items-center gap-2 px-6 py-4 rounded-xl bg-orange-300 hover:bg-orange-200 text-slate-950 font-black text-sm shadow-sm transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Create an Event
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-6 py-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors"
          >
            Sign In to Your Studio
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/events"
            className="inline-flex items-center gap-2 px-5 py-4 rounded-xl bg-sage-800 border border-sage-400 hover:bg-sage-900 text-white font-bold text-sm transition-colors"
          >
            <Calendar className="w-4 h-4 text-orange-300" />
            Upcoming Events
          </Link>
        </div>
      </section>

      {/* How EventsCity Works: Event-First Workflow */}
      <section className="space-y-4">
        <h2 className="text-2xl font-black text-slate-900">
          Built as a Complete Event-First Workflow
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-3">
            <div className="h-11 w-11 rounded-xl bg-sage-700 text-white flex items-center justify-center font-black">
              <Calendar className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-black text-slate-900">1. Create Your Event</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Set up your physical, virtual, or hybrid event with schedule, capacity, speakers,
              programme, and registration rules.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-3">
            <div className="h-11 w-11 rounded-xl bg-sage-700 text-white flex items-center justify-center font-black">
              <Palette className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-black text-slate-900">2. Design or Upload Flyer</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Inside your Event Studio, design a custom flyer on the interactive canvas or upload a
              ready-made flyer in one click.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-3">
            <div className="h-11 w-11 rounded-xl bg-sage-600 text-white flex items-center justify-center font-black">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-black text-slate-900">3. Promote &amp; Register</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Share your event page, run privacy-first I Will Be There campaigns, and track
              ambassador referrals.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-3">
            <div className="h-11 w-11 rounded-xl bg-orange-300 text-slate-950 flex items-center justify-center font-black">
              <QrCode className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-black text-slate-900">4. Door QR Check-In</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Validate attendee QR passes at the gate, prevent duplicate check-ins, and export
              audited CSV reports.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-10 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-8 space-y-3">
          <span className="inline-block rounded-full bg-orange-100 text-sage-900 px-3 py-1 text-xs font-black uppercase tracking-wider">
            About EventsCity
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
            Built for organizers who want full control from flyer design to gate check-in.
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Run unlimited free events &amp; registrations at 0 XAF forever, sell tickets via MTN
            MoMo &amp; Orange Money with 0 XAF upfront, issue custom verified certificates with
            Event Pro (3,000 XAF/event), or launch Organization Pro (10,000 XAF/month) with your
            own <span className="font-mono font-bold text-sage-800">&lt;org&gt;.eventscity.online</span>{" "}
            portal.
          </p>
        </div>
        <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
          <Link
            href="/about"
            className="px-5 py-3 rounded-xl bg-orange-100 hover:bg-orange-200 text-sage-950 text-sm font-black transition-colors"
          >
            Learn More
          </Link>
          <Link
            href="/contact"
            className="px-5 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black transition-colors"
          >
            Contact Us
          </Link>
        </div>
      </section>

      <FaqSection />

      <section className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-sage-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-lg font-black text-slate-900">
              Privacy Guarantee on Participant Flyers
            </h3>
            <p className="text-sm text-slate-600">
              Photos uploaded by participants for I Will Be There flyers are processed in their
              browser and never saved on EventsCity servers.
            </p>
          </div>
        </div>
        <Link
          href="/register"
          className="shrink-0 px-5 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black transition-colors"
        >
          Create Organizer Account
        </Link>
      </section>
    </div>
  );
}

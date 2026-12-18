import type { Metadata } from "next";
import { Mail, MessageCircle, Phone, MapPin } from "lucide-react";

export const metadata: Metadata = {
  title: "Contact EventsCity",
  description:
    "Reach EventsCity support via WhatsApp (+237 677 482 442) or email for event setup, payouts, and enterprise onboarding.",
};

export default function ContactPage() {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <section className="rounded-3xl bg-sage-700 text-white p-8 sm:p-12 shadow-lg space-y-3">
          <span className="inline-block rounded-full bg-orange-300 text-slate-950 px-3.5 py-1 text-xs font-black uppercase tracking-wider">
            Contact &amp; Support
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            We&apos;re here to help your event succeed.
          </h1>
          <p className="text-orange-50 text-sm sm:text-base max-w-2xl">
            Need help setting up paid ticketing, activating an organization subdomain, or requesting
            a MoMo payout? Reach us directly on WhatsApp or by email.
          </p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <div className="h-11 w-11 rounded-xl bg-sage-100 text-sage-800 flex items-center justify-center">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">WhatsApp Support</h2>
              <p className="text-xs text-slate-500 mt-1">
                Fastest response for organizers, payouts, and event-day assistance.
              </p>
            </div>
            <div className="text-base font-mono font-black text-sage-900">+237 677 482 442</div>
            <a
              href="https://wa.me/237677482442"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black"
            >
              <Phone className="w-3.5 h-3.5" />
              Chat on WhatsApp (677482442)
            </a>
          </div>

          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <div className="h-11 w-11 rounded-xl bg-orange-100 text-sage-800 flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">Email Support</h2>
              <p className="text-xs text-slate-500 mt-1">
                For partnerships, custom organization onboarding, and billing inquiries.
              </p>
            </div>
            <div className="space-y-1 text-sm font-bold text-slate-800">
              <div>ngwafranklin29@gmail.com</div>
              <div className="text-xs text-slate-500">WhatsApp / Phone: 677482442</div>
            </div>
            <a
              href="mailto:ngwafranklin29@gmail.com?subject=EventsCity%20Support"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-200 hover:bg-orange-300 text-sage-950 text-xs font-black"
            >
              <Mail className="w-3.5 h-3.5" />
              Send Email
            </a>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-orange-200 p-6 flex items-center gap-3 text-sm text-slate-600">
          <MapPin className="w-5 h-5 text-sage-700 shrink-0" />
          <span>
            <strong>EventsCity</strong> • Operating globally at{" "}
            <span className="font-bold text-slate-900">eventscity.online</span>
          </span>
        </div>
      </div>
    </div>
  );
}

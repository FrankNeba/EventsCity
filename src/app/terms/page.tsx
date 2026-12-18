import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "EventsCity Terms and Conditions for event organizers, ticket buyers, per-event plans, 8% ticketing fee, and payouts.",
};

export default function TermsPage() {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-8">
      <div className="max-w-4xl mx-auto rounded-3xl bg-white border border-orange-200 p-8 sm:p-12 shadow-sm space-y-6">
        <div className="space-y-2 border-b border-orange-100 pb-6">
          <span className="inline-block rounded-full bg-orange-100 text-sage-900 px-3 py-1 text-xs font-black uppercase tracking-wider">
            Legal
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900">
            Terms and Conditions
          </h1>
          <p className="text-xs font-semibold text-slate-500">
            Effective: December 18, 2026 • EventsCity (eventscity.online)
          </p>
        </div>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-black text-slate-900">1. Platform Usage</h2>
          <p>
            By creating an account or publishing an event on EventsCity, you agree to provide
            accurate event information and comply with all applicable local laws. EventsCity reserves
            the right to suspend fraudulent, misleading, or abusive events.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-black text-slate-900">2. Per-Event Plans &amp; Free Limits</h2>
          <p>
            Organizers on the Free Event plan may maintain up to 3 active or upcoming events at a
            time (past events are not counted). Creating additional active events requires upgrading
            an event to a paid per-event plan (starting at 1,000 XAF) or deleting an active event.
            Organization subdomains (`&lt;slug&gt;.eventscity.online`) activate once an event under the
            organization is paid on the 2,000 XAF Growth Event plan or higher.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-black text-slate-900">
            3. Paid Event Ticketing, 8% Fee &amp; Payouts
          </h2>
          <p>
            Ticket payments are collected via MTN Mobile Money and Orange Money. EventsCity deducts
            an <strong>8% platform fee</strong> on each paid ticket transaction, and the remaining{" "}
            <strong>92%</strong> is credited to the organizer&apos;s Event Balance for withdrawal via
            MTN MoMo or Orange Money.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-black text-slate-900">4. Organizer Responsibility</h2>
          <p>
            Organizers are solely responsible for event delivery, venue safety, attendee
            communications, and honoring valid QR tickets issued through EventsCity.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-black text-slate-900">5. Contact</h2>
          <p>
            Questions regarding these terms may be sent to{" "}
            <a href="mailto:ngwafranklin29@gmail.com" className="font-bold text-sage-800 underline">
              ngwafranklin29@gmail.com
            </a>{" "}
            or via WhatsApp at{" "}
            <a href="https://wa.me/237677482442" className="font-bold text-sage-800 underline">
              +237 677 482 442
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}

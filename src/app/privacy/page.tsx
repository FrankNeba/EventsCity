import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Read the EventsCity Privacy Policy covering account data, event registrations, payment security, and browser-only I Will Be There photo processing.",
};

export default function PrivacyPage() {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-8">
      <div className="max-w-4xl mx-auto rounded-3xl bg-white border border-orange-200 p-8 sm:p-12 shadow-sm space-y-6">
        <div className="space-y-2 border-b border-orange-100 pb-6">
          <span className="inline-block rounded-full bg-orange-100 text-sage-900 px-3 py-1 text-xs font-black uppercase tracking-wider">
            Legal
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900">Privacy Policy</h1>
          <p className="text-xs font-semibold text-slate-500">
            Last updated: December 18, 2026 • EventsCity (eventscity.online)
          </p>
        </div>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-black text-slate-900">1. Information We Collect</h2>
          <p>
            When you create an EventsCity organizer account, we collect your name, email address,
            optional organization name, and a securely hashed password. When attendees register for
            an event, we collect the name, email, optional phone number, and any custom registration
            fields configured by the event organizer.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-black text-slate-900">
            2. Browser-Only &ldquo;I Will Be There&rdquo; Photo Processing
          </h2>
          <p>
            Participant photos uploaded to personalized &ldquo;I Will Be There&rdquo; campaign
            flyers are cropped and rendered strictly inside the participant&apos;s web browser.
            EventsCity never uploads, stores, or retains participant profile photos on its servers.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-black text-slate-900">3. Payments &amp; Financial Data</h2>
          <p>
            Paid event tickets and organizer plan payments are processed via PayUnit (MTN Mobile
            Money &amp; Orange Money). EventsCity stores transaction references, amounts, and
            status for organizer balance accounting and payout verification, and never stores raw
            payment PINs or sensitive card credentials.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-black text-slate-900">4. Emails &amp; Security</h2>
          <p>
            We send transactional emails (such as email verification links, password reset links,
            and team invitations) via Resend. Passwords are hashed using bcrypt, and verification/reset
            tokens are stored as one-way SHA-256 hashes with automatic expiration.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-black text-slate-900">5. Contact Us</h2>
          <p>
            For privacy inquiries or data deletion requests, contact us at{" "}
            <a href="mailto:ngwafranklin29@gmail.com" className="font-bold text-sage-800 underline">
              ngwafranklin29@gmail.com
            </a>{" "}
            or WhatsApp{" "}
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

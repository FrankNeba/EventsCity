"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQ_ITEMS = [
  {
    q: "How many events can I create on the Free plan?",
    a: "On the Free Event plan (0 XAF), you can have up to 3 active or upcoming events at the same time. Past events are not counted toward this limit. To launch a 4th active event, simply upgrade an event (starting at 1,000 XAF) or delete one active event.",
  },
  {
    q: "How do paid event tickets and payouts work?",
    a: "Attendees pay for tickets using MTN Mobile Money or Orange Money. EventsCity deducts an 8% platform fee per paid ticket, and 92% is credited directly to your Event Balance. You can request a Mobile Money withdrawal anytime from your event workspace.",
  },
  {
    q: "Are participant photos for 'I Will Be There' flyers saved on your servers?",
    a: "No. Participant photos uploaded to generate 'I Will Be There' flyers are processed and cropped 100% locally in the user's browser and are never saved on EventsCity servers.",
  },
  {
    q: "How do Organization subdomains work?",
    a: "Create an organization in My Studio with your preferred subdomain slug. Once you create an event under that organization and pay for a Growth Event (2,000 XAF) plan or higher, your dedicated portal (<slug>.eventscity.online) activates automatically with all your upcoming and past events.",
  },
  {
    q: "How does door QR ticket check-in work?",
    a: "Every registered attendee receives a unique Reference Code, Ticket Token, and a PDF ticket with a large scannable QR code. At the gate, you or your invited Check-In Staff can scan the QR code with any phone camera or enter the ticket number manually. Duplicate scans are automatically blocked.",
  },
  {
    q: "Can I edit event dates and details after publishing?",
    a: "Yes. You can update your event title, description, start and end dates, venue, capacity, ticket pricing, brand hex colors, speakers, sessions, sponsors, and custom registration fields at any time from your Event Workspace.",
  },
];

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section id="faq" className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-10 shadow-sm space-y-6">
      <div className="space-y-2 max-w-2xl">
        <span className="inline-block rounded-full bg-orange-100 text-sage-900 px-3 py-1 text-xs font-black uppercase tracking-wider">
          Frequently Asked Questions
        </span>
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
          Everything you need to know about EventsCity
        </h2>
      </div>

      <div className="divide-y divide-orange-100 border-t border-b border-orange-100">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className="py-4">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                aria-expanded={isOpen}
                className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <span className="text-sm sm:text-base font-extrabold text-slate-900">
                  {item.q}
                </span>
                <ChevronDown
                  className={`w-5 h-5 text-sage-700 shrink-0 transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isOpen && (
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-4xl">
                  {item.a}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { safeExternalHref } from "@/lib/url-safe";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  MapPin,
  Megaphone,
} from "lucide-react";

interface FieldItem {
  id: string;
  label: string;
  fieldKey: string;
  type: string;
  required: boolean;
  options: string[];
}

export function CampaignLandingClient({
  campaign,
  event,
}: {
  campaign: {
    id: string;
    slug: string;
    title: string;
    type: string;
    objective?: string | null;
    description?: string | null;
    headline: string;
    subheadline?: string | null;
    ctaLabel?: string | null;
    ctaUrl?: string | null;
    fields: FieldItem[];
  };
  event: {
    slug: string;
    title: string;
    startDate: string;
    isOnline: boolean;
    venueName?: string | null;
    city?: string | null;
    organizerName: string;
  };
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [answers, setAnswers] = useState<Record<string, string | boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    fetch(`/api/campaigns/${campaign.id}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "VIEW" }),
    }).catch(() => {});
  }, [campaign.id]);

  useEffect(() => {
    if (campaign.type !== "COUNTDOWN") return;
    const target = new Date(event.startDate).getTime();
    const tick = () => {
      const diff = Math.max(0, target - Date.now());
      setCountdown({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        mins: Math.floor((diff / (1000 * 60)) % 60),
        secs: Math.floor((diff / 1000) % 60),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [campaign.type, event.startDate]);

  const isApplicationType =
    campaign.type === "VOLUNTEER_RECRUITMENT" ||
    campaign.type === "AMBASSADOR_RECRUITMENT";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit application");
        return;
      }
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-8">
      <Link
        href={`/events/${event.slug}`}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-orange-200 text-sm font-bold text-slate-700 hover:bg-orange-50"
      >
        <ArrowLeft className="w-4 h-4 text-sage-700" />
        Back to {event.title}
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 rounded-3xl bg-sage-700 text-white p-8 sm:p-10 shadow-lg space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-300 text-slate-950 px-3.5 py-1 text-xs font-black uppercase tracking-wider">
            <Megaphone className="w-3.5 h-3.5" />
            {campaign.type.replace(/_/g, " ")}
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            {campaign.title}
          </h1>
          {campaign.objective && (
            <p className="text-orange-100 text-base font-semibold">{campaign.objective}</p>
          )}
          {campaign.description && (
            <p className="text-orange-50 text-sm leading-relaxed whitespace-pre-line">
              {campaign.description}
            </p>
          )}

          {campaign.type === "COUNTDOWN" && (
            <div className="grid grid-cols-4 gap-3 pt-2">
              {[
                { label: "Days", val: countdown.days },
                { label: "Hours", val: countdown.hours },
                { label: "Mins", val: countdown.mins },
                { label: "Secs", val: countdown.secs },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl bg-sage-800 border border-orange-300/40 p-4 text-center"
                >
                  <div className="text-3xl font-black text-orange-300">{item.val}</div>
                  <div className="text-[11px] font-bold uppercase text-orange-100 mt-1">
                    {item.label}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 flex flex-wrap gap-4 text-xs font-semibold text-orange-100">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-orange-300" />
              {new Date(event.startDate).toLocaleDateString()}
            </span>
            <span className="inline-flex items-center gap-1.5">
              {event.isOnline ? (
                <Globe className="w-4 h-4 text-orange-300" />
              ) : (
                <MapPin className="w-4 h-4 text-orange-300" />
              )}
              {event.isOnline ? "Online" : [event.venueName, event.city].filter(Boolean).join(", ")}
            </span>
          </div>

          <div className="pt-2">
            <Link
              href={safeExternalHref(campaign.ctaUrl, `/events/${event.slug}`)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-300 hover:bg-orange-200 text-slate-950 font-black text-sm"
            >
              {campaign.ctaLabel || "View Event & Register"}
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-5">
          {isApplicationType ? (
            <>
              <h2 className="text-xl font-black text-slate-900">
                {campaign.type === "VOLUNTEER_RECRUITMENT"
                  ? "Volunteer Application"
                  : "Ambassador Application"}
              </h2>
              {submitted ? (
                <div className="rounded-2xl bg-sage-50 border border-sage-200 p-5 space-y-2">
                  <div className="flex items-center gap-2 font-black text-sage-900">
                    <CheckCircle2 className="w-5 h-5 text-sage-700" />
                    Application Submitted
                  </div>
                  <p className="text-xs text-sage-800">
                    Thank you! The event organizer ({event.organizerName}) will review your
                    application.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {error && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">
                      {error}
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full Name *"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                  />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address *"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone Number (Optional)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                  />

                  {campaign.fields.map((f) => (
                    <div key={f.id} className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">
                        {f.label} {f.required ? "*" : ""}
                      </label>
                      {f.type === "DROPDOWN" ? (
                        <select
                          required={f.required}
                          value={String(answers[f.fieldKey] || "")}
                          onChange={(e) =>
                            setAnswers({ ...answers, [f.fieldKey]: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                        >
                          <option value="">Select...</option>
                          {f.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          required={f.required}
                          value={String(answers[f.fieldKey] || "")}
                          onChange={(e) =>
                            setAnswers({ ...answers, [f.fieldKey]: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                        />
                      )}
                    </div>
                  ))}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      "Submit Application"
                    )}
                  </button>
                </form>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                <Clock className="w-4 h-4 text-sage-700" />
                Event Details
              </div>
              <p className="text-sm text-slate-600">
                Hosted by <strong>{event.organizerName}</strong>. Visit the main event page to view
                the full schedule, speakers, and register for your QR pass.
              </p>
              <Link
                href={`/events/${event.slug}`}
                className="w-full inline-flex items-center justify-center py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black"
              >
                Go to Event Registration
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

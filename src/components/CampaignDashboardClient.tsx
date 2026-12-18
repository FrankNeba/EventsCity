"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Copy,
  ExternalLink,
  Megaphone,
  Palette,
  Settings,
  Share2,
  Users,
  XCircle,
} from "lucide-react";
import {
  createDefaultIWillBeThereTemplate,
  iWillBeThereTemplateSchema,
} from "@/lib/design-schema";
import { CampaignDesigner } from "./CampaignDesigner";

interface SubmissionRow {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  answers?: Record<string, unknown> | null;
  status: string;
  createdAt: string;
}

interface AmbassadorRow {
  id: string;
  name: string;
  email: string;
  referralCode: string;
  clicksCount: number;
  registrationsCount: number;
}

export function CampaignDashboardClient({
  event,
  campaign: initialCampaign,
  initialSubmissions,
  ambassadors,
}: {
  event: { id: string; slug: string; title: string };
  campaign: {
    id: string;
    slug: string;
    title: string;
    type: string;
    status: string;
    visibility: string;
    objective?: string | null;
    description?: string | null;
    headline: string;
    subheadline?: string | null;
    ctaLabel?: string | null;
    ctaUrl?: string | null;
    participationLimit?: number | null;
    generationLimit?: number | null;
    approvalRequired: boolean;
    templateDesignJson?: unknown;
    viewsCount: number;
    generationsCount: number;
    downloadsCount: number;
    sharesCount: number;
  };
  initialSubmissions: SubmissionRow[];
  ambassadors: AmbassadorRow[];
}) {
  const router = useRouter();
  const [campaign, setCampaign] = useState(initialCampaign);
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const isIWillBeThere = campaign.type === "I_WILL_BE_THERE";
  const [tab, setTab] = useState<
    "overview" | "participants" | "design" | "referrals" | "analytics" | "settings"
  >(isIWillBeThere ? "design" : "overview");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState("");

  const parsedTpl = iWillBeThereTemplateSchema.safeParse(campaign.templateDesignJson);
  const initialTpl = parsedTpl.success
    ? parsedTpl.data
    : createDefaultIWillBeThereTemplate(campaign.headline);

  async function handleSubmissionStatus(subId: string, status: "APPROVED" | "REJECTED") {
    const res = await fetch(`/api/campaigns/${campaign.id}/submissions/${subId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setSubmissions((prev) =>
        prev.map((s) => (s.id === subId ? { ...s, status } : s))
      );
      router.refresh();
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg("");
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: campaign.title,
          objective: campaign.objective,
          description: campaign.description,
          status: campaign.status,
          visibility: campaign.visibility,
          participationLimit: campaign.participationLimit || null,
          generationLimit: campaign.generationLimit || null,
          approvalRequired: campaign.approvalRequired,
          ctaLabel: campaign.ctaLabel,
          ctaUrl: campaign.ctaUrl,
        }),
      });
      if (res.ok) {
        setSettingsMsg("Campaign settings saved.");
        router.refresh();
      } else {
        setSettingsMsg("Failed to save settings.");
      }
    } finally {
      setSavingSettings(false);
    }
  }

  type CampaignTabId =
    | "overview"
    | "participants"
    | "design"
    | "referrals"
    | "analytics"
    | "settings";

  const tabs: Array<{
    id: CampaignTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = isIWillBeThere
    ? [
        { id: "design", label: "Design", icon: Palette },
        { id: "overview", label: "Overview", icon: Megaphone },
        { id: "participants", label: `Participants (${submissions.length})`, icon: Users },
        { id: "referrals", label: `Referral Links (${ambassadors.length})`, icon: Share2 },
        { id: "analytics", label: "Analytics", icon: BarChart3 },
        { id: "settings", label: "Settings", icon: Settings },
      ]
    : [
        { id: "overview", label: "Overview", icon: Megaphone },
        { id: "participants", label: `Participants (${submissions.length})`, icon: Users },
        { id: "design", label: "Design", icon: Palette },
        { id: "referrals", label: `Referral Links (${ambassadors.length})`, icon: Share2 },
        { id: "analytics", label: "Analytics", icon: BarChart3 },
        { id: "settings", label: "Settings", icon: Settings },
      ];

  return (
    <div className="w-full px-3 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-10 space-y-3 sm:space-y-5 overflow-x-hidden">
      {/* Compact Mobile-First Header */}
      <div className="rounded-2xl bg-white border border-orange-200 p-3 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs font-bold">
            <Link
              href={`/dashboard/events/${event.id}`}
              className="inline-flex items-center gap-1 text-sage-700 hover:underline max-w-full truncate"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{event.title}</span>
            </Link>
            <span className="rounded-full bg-orange-100 text-sage-900 px-2 py-0.5 uppercase text-[10px]">
              {campaign.type.replace(/_/g, " ")}
            </span>
          </div>
          <h1 className="text-base sm:text-2xl font-black text-slate-900 truncate">
            {campaign.title}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              navigator.clipboard?.writeText(`${window.location.origin}/c/${campaign.slug}`)
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl bg-orange-50 border border-orange-200 text-sage-900 text-xs font-bold hover:bg-orange-100 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy URL
          </button>
          <Link
            href={`/c/${campaign.slug}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black"
          >
            Open Page
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Sleek scrollable tabs directly under header so Design appears immediately on mobile */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer ${
                active
                  ? "bg-sage-700 text-white"
                  : "bg-white border border-orange-200 text-slate-700 hover:bg-orange-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* KPI Row: shown prominently on Overview/Analytics or desktop; kept out of the way above Design on mobile */}
      {tab !== "design" && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl bg-white border border-orange-200 p-4 sm:p-5 shadow-sm">
            <div className="text-xs font-bold uppercase text-slate-500">Page Visits</div>
            <div className="mt-1 text-2xl sm:text-3xl font-black text-slate-900">
              {campaign.viewsCount}
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-orange-200 p-4 sm:p-5 shadow-sm">
            <div className="text-xs font-bold uppercase text-slate-500">Flyers Generated</div>
            <div className="mt-1 text-2xl sm:text-3xl font-black text-sage-700">
              {campaign.generationsCount}
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-orange-200 p-4 sm:p-5 shadow-sm">
            <div className="text-xs font-bold uppercase text-slate-500">Downloads</div>
            <div className="mt-1 text-2xl sm:text-3xl font-black text-sage-800">
              {campaign.downloadsCount}
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-orange-200 p-4 sm:p-5 shadow-sm">
            <div className="text-xs font-bold uppercase text-slate-500">Submissions</div>
            <div className="mt-1 text-2xl sm:text-3xl font-black text-orange-600">
              {submissions.length}
            </div>
          </div>
        </div>
      )}

      {tab === "overview" && (
        <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-slate-900">Campaign Overview</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-orange-50/60 border border-orange-200 p-4">
              <div className="text-xs font-bold uppercase text-slate-500">Objective</div>
              <div className="mt-1 font-semibold text-slate-900">
                {campaign.objective || "Promote event engagement and participation."}
              </div>
            </div>
            <div className="rounded-xl bg-orange-50/60 border border-orange-200 p-4">
              <div className="text-xs font-bold uppercase text-slate-500">Public Slug</div>
              <div className="mt-1 font-mono font-bold text-sage-800">/c/{campaign.slug}</div>
            </div>
          </div>
          {campaign.description && (
            <p className="text-sm text-slate-700 leading-relaxed">{campaign.description}</p>
          )}
        </div>
      )}

      {tab === "participants" && (
        <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-slate-900">
            Campaign Submissions ({submissions.length})
          </h2>
          {submissions.length === 0 ? (
            <p className="text-sm text-slate-500">No form submissions recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {submissions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-orange-200 bg-orange-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-slate-900">{s.name}</span>
                      <span className="rounded-full bg-sage-100 text-sage-900 px-2.5 py-0.5 text-[11px] font-bold">
                        {s.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      {s.email} {s.phone ? `• ${s.phone}` : ""}
                    </div>
                    {s.answers && (
                      <div className="text-xs text-slate-700 pt-1">
                        {Object.entries(s.answers).map(([k, v]) => (
                          <span key={k} className="mr-3">
                            <strong>{k}:</strong> {String(v)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSubmissionStatus(s.id, "APPROVED")}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sage-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubmissionStatus(s.id, "REJECTED")}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "design" && (
        <CampaignDesigner
          campaignId={campaign.id}
          eventTitle={event.title}
          initialTemplate={initialTpl}
          onSaved={(savedTpl) => {
            setCampaign((prev) => ({ ...prev, templateDesignJson: savedTpl }));
            router.refresh();
          }}
        />
      )}

      {tab === "referrals" && (
        <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-black text-slate-900">Ambassador Referral Links</h2>
          {ambassadors.map((a) => (
            <div
              key={a.id}
              className="rounded-xl border border-orange-200 bg-orange-50/40 p-4 flex items-center justify-between"
            >
              <div>
                <div className="font-bold text-slate-900">{a.name}</div>
                <div className="text-xs text-slate-600">
                  Code: <span className="font-mono font-bold">{a.referralCode}</span> •{" "}
                  {a.clicksCount} clicks • {a.registrationsCount} registrations
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigator.clipboard.writeText(
                    `${window.location.origin}/events/${event.slug}?ref=${a.referralCode}`
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-white border border-orange-200 text-xs font-bold cursor-pointer"
              >
                Copy Referral URL
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "analytics" && (
        <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-black text-slate-900">Campaign Performance</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="p-4 rounded-xl bg-orange-50 font-bold flex justify-between">
              <span>Page Visits</span>
              <span>{campaign.viewsCount}</span>
            </div>
            <div className="p-4 rounded-xl bg-orange-50 font-bold flex justify-between">
              <span>Flyer Generations</span>
              <span>{campaign.generationsCount}</span>
            </div>
            <div className="p-4 rounded-xl bg-orange-50 font-bold flex justify-between">
              <span>Flyer Downloads</span>
              <span>{campaign.downloadsCount}</span>
            </div>
            <div className="p-4 rounded-xl bg-orange-50 font-bold flex justify-between">
              <span>Share Clicks</span>
              <span>{campaign.sharesCount}</span>
            </div>
          </div>
        </div>
      )}

      {tab === "settings" && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4 max-w-3xl"
        >
          <h2 className="text-lg font-black text-slate-900">Campaign Settings</h2>
          {settingsMsg && (
            <div className="rounded-xl bg-sage-50 border border-sage-200 px-4 py-2 text-xs font-bold text-sage-800">
              {settingsMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-slate-600">Campaign Name</label>
              <input
                type="text"
                value={campaign.title}
                onChange={(e) => setCampaign({ ...campaign, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-orange-200 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-slate-600">Status</label>
              <select
                value={campaign.status}
                onChange={(e) => setCampaign({ ...campaign, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-orange-200 text-sm"
              >
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="PAUSED">Paused</option>
                <option value="COMPLETED">Completed</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-slate-600">Visibility</label>
              <select
                value={campaign.visibility}
                onChange={(e) => setCampaign({ ...campaign, visibility: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-orange-200 text-sm"
              >
                <option value="PUBLIC">Public</option>
                <option value="UNLISTED">Unlisted</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-slate-600">
                Participation Limit
              </label>
              <input
                type="number"
                value={campaign.participationLimit ?? ""}
                onChange={(e) =>
                  setCampaign({
                    ...campaign,
                    participationLimit: e.target.value ? Number(e.target.value) : null,
                  })
                }
                placeholder="Unlimited"
                className="w-full px-3 py-2 rounded-xl border border-orange-200 text-sm"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-bold uppercase text-slate-600">Objective</label>
              <input
                type="text"
                value={campaign.objective || ""}
                onChange={(e) => setCampaign({ ...campaign, objective: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-orange-200 text-sm"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-bold uppercase text-slate-600">Description</label>
              <textarea
                rows={3}
                value={campaign.description || ""}
                onChange={(e) => setCampaign({ ...campaign, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-orange-200 text-sm"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={campaign.approvalRequired}
              onChange={(e) =>
                setCampaign({ ...campaign, approvalRequired: e.target.checked })
              }
              className="h-4 w-4 accent-sage-600"
            />
            Require approval for participant submissions
          </label>
          <button
            type="submit"
            disabled={savingSettings}
            className="px-6 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black cursor-pointer"
          >
            {savingSettings ? "Saving..." : "Save Campaign Settings"}
          </button>
        </form>
      )}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CopyLinkButton } from "../CopyLinkButton";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
  X,
} from "lucide-react";

export interface PricingPlanItem {
  id: string;
  code: string;
  name: string;
  description: string;
  amount: number;
  currency: string;
  features: string[];
}

export interface AdminUserDetail {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  bio: string | null;
  organization: string | null;
  role: "USER" | "ADMIN";
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  organizations: Array<{
    membershipId: string;
    role: string;
    joinedAt: string;
    id: string;
    name: string;
    slug: string;
    description: string | null;
    brandColor: string;
    secondaryColor?: string;
    websiteUrl: string | null;
    subdomainActive: boolean;
    membersCount: number;
    eventsCount: number;
    isSoleOwner: boolean;
  }>;
  events: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    format: string;
    visibility: string;
    status: string;
    planCode: string;
    isFeatured: boolean;
    isFree: boolean;
    ticketPrice: number;
    currency: string;
    startDate: string;
    city: string | null;
    country: string | null;
    viewsCount: number;
    sharesCount: number;
    rsvpsCount: number;
    campaignsCount: number;
    organization: { id: string; name: string; slug: string; subdomainActive: boolean } | null;
    payments: Array<{
      id: string;
      transactionId: string;
      planCode: string | null;
      amount: number;
      currency: string;
      status: string;
      provider: string;
      paidAt: string | null;
      createdAt: string;
    }>;
    createdAt: string;
  }>;
  payments: Array<{
    id: string;
    transactionId: string;
    eventId: string | null;
    planCode: string | null;
    amount: number;
    currency: string;
    provider: string;
    paymentChannel: string | null;
    status: string;
    paidAt: string | null;
    createdAt: string;
    event: { id: string; title: string; slug: string; planCode: string } | null;
  }>;
  counts: {
    events: number;
    paidEvents: number;
    organizations: number;
    rsvps: number;
    bookmarks: number;
    payments: number;
  };
  deletionImpact: {
    eventsOrphaned: number;
    paidEventsAffected: number;
    orgMembershipsRemoved: number;
    soleOwnerOrganizations: Array<{ id: string; name: string; slug: string }>;
    rsvpsUnlinked: number;
    paymentsUnlinked: number;
  };
}

export interface AdminOrgItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  brandColor: string;
  secondaryColor?: string;
  websiteUrl: string | null;
  subdomainActive: boolean;
  createdAt: string;
  counts: { members: number; events: number; invites: number };
  members: Array<{
    id: string;
    role: string;
    joinedAt: string;
    user: { id: string; name: string; email: string; role: string };
  }>;
  events: Array<{
    id: string;
    slug: string;
    title: string;
    status: string;
    planCode: string;
    isFeatured: boolean;
    startDate: string;
    viewsCount: number;
    rsvpsCount: number;
    campaignsCount: number;
  }>;
}

export interface AdminEventItem {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  category: string;
  format: string;
  visibility: string;
  status: string;
  planCode: string;
  isFeatured: boolean;
  isFree: boolean;
  ticketPrice: number;
  currency: string;
  capacity: number | null;
  startDate: string;
  endDate: string | null;
  venueName: string | null;
  city: string | null;
  country: string | null;
  isOnline: boolean;
  organizerName: string;
  organizerEmail: string | null;
  viewsCount: number;
  sharesCount: number;
  createdAt: string;
  author: { id: string; name: string; email: string; role: string } | null;
  organization: { id: string; name: string; slug: string; subdomainActive: boolean } | null;
  counts: { rsvps: number; campaigns: number; bookmarks: number };
  payments: Array<{
    id: string;
    transactionId: string;
    planCode: string | null;
    amount: number;
    currency: string;
    provider: string;
    paymentChannel: string | null;
    status: string;
    paidAt: string | null;
    createdAt: string;
  }>;
}

const PLAN_RANK: Record<string, number> = {
  FREE_LAUNCH: 0,
  STARTER_1K: 1,
  GROWTH_2K: 2,
  PRO_PROMOTE: 3,
  FEATURED_BOOST: 4,
};

export function planBadgeStyle(planCode: string) {
  switch (planCode) {
    case "FEATURED_BOOST":
      return "bg-purple-100 text-purple-900 border-purple-200";
    case "PRO_PROMOTE":
      return "bg-amber-100 text-amber-900 border-amber-300";
    case "GROWTH_2K":
      return "bg-emerald-100 text-emerald-900 border-emerald-300";
    case "STARTER_1K":
      return "bg-sky-100 text-sky-900 border-sky-300";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export function planLabel(planCode: string) {
  switch (planCode) {
    case "FEATURED_BOOST":
      return "Hero Spotlight (15,000 XAF)";
    case "PRO_PROMOTE":
      return "Pro Boost (5,000 XAF)";
    case "GROWTH_2K":
      return "Growth Event (2,000 XAF)";
    case "STARTER_1K":
      return "Starter Event (1,000 XAF)";
    case "FREE_LAUNCH":
      return "Free Event (0 XAF)";
    default:
      return planCode;
  }
}

/* ===========================
 * CREATE / EDIT USER MODAL
 * =========================== */
export function UserFormModal({
  mode,
  initial,
  currentAdminId,
  onClose,
  onSaved,
}: {
  mode: "create" | "edit";
  initial?: {
    id: string;
    name: string;
    email: string;
    role: "USER" | "ADMIN";
    organization: string | null;
    bio: string | null;
    emailVerified: boolean;
  };
  currentAdminId: string;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const [name, setName] = useState(initial?.name || "");
  const [email, setEmail] = useState(initial?.email || "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"USER" | "ADMIN">(initial?.role || "USER");
  const [organization, setOrganization] = useState(initial?.organization || "");
  const [bio, setBio] = useState(initial?.bio || "");
  const [emailVerified, setEmailVerified] = useState(initial?.emailVerified ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isSelf = mode === "edit" && initial?.id === currentAdminId;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const url = mode === "create" ? "/api/admin/users" : `/api/admin/users/${initial!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const payload =
        mode === "create"
          ? { name, email, password, role, organization: organization || null, bio: bio || null, emailVerified }
          : {
              name,
              email,
              role,
              organization: organization || null,
              bio: bio || null,
              emailVerified,
              ...(password.trim() ? { newPassword: password } : {}),
            };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save user");
        return;
      }
      onSaved(mode === "create" ? `User ${email} created.` : `User ${email} updated.`);
    } catch {
      setError("Network error while saving user.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-orange-200 shadow-2xl overflow-hidden">
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <h3 className="text-lg font-black flex items-center gap-2">
            <UserIcon className="w-5 h-5 text-orange-300" />
            {mode === "create" ? "Create Registered User" : "Edit User Account"}
          </h3>
          <button onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-slate-600">Full Name *</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-slate-600">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-slate-600">
                {mode === "create" ? "Password (min 8 chars) *" : "Reset Password (optional)"}
              </label>
              <input
                type="password"
                required={mode === "create"}
                minLength={mode === "create" ? 8 : undefined}
                placeholder={mode === "edit" ? "Leave blank to keep current" : "••••••••"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-slate-600">Platform Role</label>
              <select
                value={role}
                disabled={isSelf}
                onChange={(e) => setRole(e.target.value as "USER" | "ADMIN")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/30 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600 disabled:opacity-60"
              >
                <option value="USER">USER (Standard Organizer)</option>
                <option value="ADMIN">ADMIN (Platform Admin)</option>
              </select>
              {isSelf && (
                <p className="text-[11px] text-amber-700 font-semibold">
                  You cannot demote your own admin account.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-slate-600">
              Organization / Company Label
            </label>
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="Optional organization label"
              className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-slate-600">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short profile bio..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600"
            />
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-orange-200 bg-orange-50/40 px-4 py-3 cursor-pointer">
            <input
              type="checkbox"
              checked={emailVerified}
              onChange={(e) => setEmailVerified(e.target.checked)}
              className="w-4 h-4 accent-sage-700"
            />
            <span className="text-xs font-bold text-slate-800">
              Mark email as verified (allows immediate login)
            </span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-orange-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "create" ? "Create User" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ===========================
 * DELETE USER WARNING MODAL
 * =========================== */
export function DeleteUserWarningModal({
  userDetail,
  loadingDetail,
  onClose,
  onDeleted,
}: {
  userDetail: AdminUserDetail | null;
  loadingDetail: boolean;
  onClose: () => void;
  onDeleted: (msg: string) => void;
}) {
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const matches =
    Boolean(userDetail) &&
    confirmText.trim().toLowerCase() === userDetail!.email.toLowerCase();

  async function handleDelete() {
    if (!userDetail || !matches) return;
    setError("");
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/users/${userDetail.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmEmail: confirmText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to delete user");
        return;
      }
      onDeleted(data.message || `Deleted ${userDetail.email}`);
    } catch {
      setError("Network error while deleting user.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-white border-2 border-rose-300 shadow-2xl overflow-hidden">
        <div className="bg-rose-700 text-white px-6 py-4 flex items-center justify-between">
          <h3 className="text-base sm:text-lg font-black flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-200" />
            Permanent User Deletion Warning
          </h3>
          <button onClick={onClose} className="text-rose-100 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {loadingDetail || !userDetail ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm font-bold text-slate-600">
              <Loader2 className="w-5 h-5 animate-spin text-rose-600" />
              Calculating deletion impact...
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 space-y-2 text-xs text-rose-900">
                <div className="font-black text-sm">
                  You are about to permanently delete {userDetail.name} ({userDetail.email}).
                </div>
                <p className="leading-relaxed">
                  This action <strong>cannot be undone</strong>. The user will immediately lose
                  access and all associated memberships &amp; bookmarks will be removed:
                </p>
                <ul className="list-disc pl-5 space-y-1 font-semibold">
                  <li>
                    <strong>{userDetail.deletionImpact.eventsOrphaned}</strong> created event(s) will
                    have no author ({userDetail.deletionImpact.paidEventsAffected} on paid plans)
                  </li>
                  <li>
                    <strong>{userDetail.deletionImpact.orgMembershipsRemoved}</strong> organization
                    membership(s) will be removed
                  </li>
                  <li>
                    <strong>{userDetail.deletionImpact.rsvpsUnlinked}</strong> attendee RSVP(s) and{" "}
                    <strong>{userDetail.deletionImpact.paymentsUnlinked}</strong> payment record(s)
                    will be unlinked from this account
                  </li>
                </ul>

                {userDetail.deletionImpact.soleOwnerOrganizations.length > 0 && (
                  <div className="mt-2 rounded-lg bg-amber-100 border border-amber-300 p-3 text-amber-950 font-bold">
                    CRITICAL WARNING: This user is the SOLE OWNER of{" "}
                    {userDetail.deletionImpact.soleOwnerOrganizations.length} organization(s):{" "}
                    {userDetail.deletionImpact.soleOwnerOrganizations.map((o) => o.name).join(", ")}.
                  </div>
                )}
              </div>

              {error && (
                <div className="rounded-xl bg-rose-100 border border-rose-300 px-4 py-2.5 text-xs font-bold text-rose-800">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Type <span className="font-mono font-black text-rose-700">{userDetail.email}</span>{" "}
                  below to confirm permanent deletion:
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={userDetail.email}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-rose-200 text-sm font-mono focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!matches || deleting}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {deleting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  Permanently Delete User
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ===========================
 * EVENT PLAN UPGRADE / DOWNGRADE / CANCEL MODAL
 * =========================== */
export function EventPlanModal({
  event,
  plans,
  initialAction,
  onClose,
  onUpdated,
}: {
  event: {
    id: string;
    title: string;
    slug: string;
    planCode: string;
    organization?: { name: string; slug: string; subdomainActive: boolean } | null;
  };
  plans: PricingPlanItem[];
  initialAction: "UPGRADE" | "DOWNGRADE" | "CANCEL";
  onClose: () => void;
  onUpdated: (msg: string) => void;
}) {
  const currentRank = PLAN_RANK[event.planCode] ?? 0;

  const upgradeOptions = plans.filter((p) => (PLAN_RANK[p.code] ?? 0) > currentRank);
  const downgradeOptions = plans.filter(
    (p) => (PLAN_RANK[p.code] ?? 0) < currentRank && p.code !== "FREE_LAUNCH"
  );

  const [action, setAction] = useState<"UPGRADE" | "DOWNGRADE" | "CANCEL">(initialAction);
  const [selectedPlan, setSelectedPlan] = useState<string>(() => {
    if (initialAction === "UPGRADE") return upgradeOptions[0]?.code || "";
    if (initialAction === "DOWNGRADE") return downgradeOptions[downgradeOptions.length - 1]?.code || "";
    return "FREE_LAUNCH";
  });
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function switchAction(next: "UPGRADE" | "DOWNGRADE" | "CANCEL") {
    setAction(next);
    setError("");
    if (next === "UPGRADE") setSelectedPlan(upgradeOptions[0]?.code || "");
    else if (next === "DOWNGRADE")
      setSelectedPlan(downgradeOptions[downgradeOptions.length - 1]?.code || "");
    else setSelectedPlan("FREE_LAUNCH");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/events/${event.id}/plan`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          planCode: action === "CANCEL" ? "FREE_LAUNCH" : selectedPlan,
          reason: reason.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to change plan");
        return;
      }
      onUpdated(data.message || "Event plan updated.");
    } catch {
      setError("Network error updating plan.");
    } finally {
      setSubmitting(false);
    }
  }

  const options = action === "UPGRADE" ? upgradeOptions : downgradeOptions;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl bg-white border border-orange-200 shadow-2xl overflow-hidden">
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
              Admin Plan Control
            </div>
            <h3 className="text-base sm:text-lg font-black truncate max-w-md">{event.title}</h3>
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-orange-50/70 border border-orange-200 px-4 py-3 text-xs">
            <span className="font-bold text-slate-600">Current Event Plan:</span>
            <span
              className={`rounded-full border px-3 py-1 font-black ${planBadgeStyle(event.planCode)}`}
            >
              {planLabel(event.planCode)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={upgradeOptions.length === 0}
              onClick={() => switchAction("UPGRADE")}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-black border transition-colors cursor-pointer disabled:opacity-40 ${
                action === "UPGRADE"
                  ? "bg-emerald-600 text-white border-emerald-700"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-emerald-50"
              }`}
            >
              <ArrowUpCircle className="w-4 h-4" />
              Upgrade
            </button>
            <button
              type="button"
              disabled={downgradeOptions.length === 0}
              onClick={() => switchAction("DOWNGRADE")}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-black border transition-colors cursor-pointer disabled:opacity-40 ${
                action === "DOWNGRADE"
                  ? "bg-amber-600 text-white border-amber-700"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-amber-50"
              }`}
            >
              <ArrowDownCircle className="w-4 h-4" />
              Downgrade
            </button>
            <button
              type="button"
              disabled={event.planCode === "FREE_LAUNCH"}
              onClick={() => switchAction("CANCEL")}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-black border transition-colors cursor-pointer disabled:opacity-40 ${
                action === "CANCEL"
                  ? "bg-rose-600 text-white border-rose-700"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-rose-50"
              }`}
            >
              <Ban className="w-4 h-4" />
              Cancel Plan
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}

          {action === "CANCEL" ? (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 space-y-1.5 text-xs text-rose-900">
              <div className="font-black flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                Cancel Paid Plan &amp; Revert to Free Event (0 XAF)
              </div>
              <p>
                This will immediately downgrade the event to <strong>FREE_LAUNCH</strong>, remove
                featured discovery placement, and automatically deactivate the organization&apos;s
                subdomain if no other qualifying Growth+ event exists under{" "}
                <strong>{event.organization?.name || "this organization"}</strong>.
              </p>
            </div>
          ) : options.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs font-semibold text-slate-600">
              No {action === "UPGRADE" ? "higher" : "lower paid"} plan tiers available for this
              event.
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase text-slate-600">
                Select Target Plan
              </label>
              <div className="space-y-2">
                {options.map((plan) => (
                  <label
                    key={plan.code}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                      selectedPlan === plan.code
                        ? "border-sage-700 bg-sage-50/70"
                        : "border-orange-200 hover:bg-orange-50/40"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="targetPlan"
                        value={plan.code}
                        checked={selectedPlan === plan.code}
                        onChange={() => setSelectedPlan(plan.code)}
                        className="mt-1 accent-sage-700"
                      />
                      <div>
                        <div className="text-sm font-black text-slate-900">{plan.name}</div>
                        <div className="text-xs text-slate-600">{plan.description}</div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-black text-sage-800">
                        {plan.amount.toLocaleString()} {plan.currency}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">{plan.code}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-slate-600">
              Admin Audit Note / Reason (optional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Customer support upgrade, refund cancellation, promo grant..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-orange-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting || (action !== "CANCEL" && !selectedPlan)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer disabled:opacity-40 ${
                action === "CANCEL"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : action === "DOWNGRADE"
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-sage-700 hover:bg-sage-800"
              }`}
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {action === "CANCEL"
                ? "Confirm Plan Cancellation"
                : action === "DOWNGRADE"
                ? "Confirm Downgrade"
                : "Confirm Upgrade"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ===========================
 * USER DETAIL MODAL
 * =========================== */
export function UserDetailModal({
  userDetail,
  loading,
  onClose,
  onEdit,
  onDelete,
  onManageEventPlan,
}: {
  userDetail: AdminUserDetail | null;
  loading: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onManageEventPlan: (
    ev: {
      id: string;
      title: string;
      slug: string;
      planCode: string;
      organization?: { name: string; slug: string; subdomainActive: boolean } | null;
    },
    action: "UPGRADE" | "DOWNGRADE" | "CANCEL"
  ) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-4xl rounded-2xl bg-white border border-orange-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-300 text-slate-950 flex items-center justify-center font-black text-base">
              {userDetail ? userDetail.name.slice(0, 2).toUpperCase() : ".."}
            </div>
            <div>
              <h3 className="text-lg font-black">{userDetail?.name || "Loading User..."}</h3>
              <p className="text-xs text-slate-300 flex items-center gap-2">
                <Mail className="w-3.5 h-3.5" />
                {userDetail?.email}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {userDetail && (
              <>
                <button
                  onClick={onEdit}
                  className="px-3 py-1.5 rounded-lg bg-sage-700 hover:bg-sage-600 text-white text-xs font-bold cursor-pointer"
                >
                  Edit User
                </button>
                <button
                  onClick={onDelete}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                >
                  Delete
                </button>
              </>
            )}
            <button onClick={onClose} className="text-slate-300 hover:text-white p-1 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {loading || !userDetail ? (
            <div className="py-16 flex items-center justify-center gap-2 text-sm font-bold text-slate-600">
              <Loader2 className="w-5 h-5 animate-spin text-sage-700" />
              Loading full user profile, organizations, events &amp; billing...
            </div>
          ) : (
            <>
              {/* Profile Metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-orange-50/50 border border-orange-200 p-3.5">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Role &amp; Status</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
                        userDetail.role === "ADMIN"
                          ? "bg-slate-900 text-orange-300"
                          : "bg-sage-100 text-sage-900"
                      }`}
                    >
                      {userDetail.role}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        userDetail.emailVerified
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {userDetail.emailVerified ? "Verified" : "Unverified"}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl bg-orange-50/50 border border-orange-200 p-3.5">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Organizations</div>
                  <div className="mt-1 text-xl font-black text-slate-900">
                    {userDetail.counts.organizations}
                  </div>
                </div>
                <div className="rounded-xl bg-orange-50/50 border border-orange-200 p-3.5">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Events (Paid)</div>
                  <div className="mt-1 text-xl font-black text-sage-800">
                    {userDetail.counts.events}{" "}
                    <span className="text-xs font-bold text-amber-700">
                      ({userDetail.counts.paidEvents} paid)
                    </span>
                  </div>
                </div>
                <div className="rounded-xl bg-orange-50/50 border border-orange-200 p-3.5">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Joined</div>
                  <div className="mt-1 text-xs font-black text-slate-900">
                    {new Date(userDetail.createdAt).toLocaleDateString()}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {userDetail.organization || "No org label"}
                  </div>
                </div>
              </div>

              {userDetail.bio && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-700">
                  <span className="font-bold text-slate-900">Bio: </span>
                  {userDetail.bio}
                </div>
              )}

              {/* User Organizations */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-sage-700" />
                  Organizations ({userDetail.organizations.length})
                </h4>
                {userDetail.organizations.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">Not a member of any organization.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {userDetail.organizations.map((org) => (
                      <div
                        key={org.membershipId}
                        className="rounded-xl border border-orange-200 p-3.5 bg-white flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-black text-sm text-slate-900 flex items-center gap-2">
                            <span className="inline-flex items-center -space-x-1 shrink-0">
                              <span
                                className="w-3 h-3 rounded-full border border-white"
                                style={{ backgroundColor: org.brandColor }}
                              />
                              <span
                                className="w-3 h-3 rounded-full border border-white"
                                style={{ backgroundColor: org.secondaryColor || "#fed7aa" }}
                              />
                            </span>
                            <span className="truncate">{org.name}</span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                            {org.slug}.eventscity.online
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
                            <span className="rounded-full bg-sage-100 text-sage-900 px-2 py-0.5">
                              {org.role}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 ${
                                org.subdomainActive
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {org.subdomainActive ? "Subdomain Active" : "Subdomain Pending"}
                            </span>
                            <span className="text-slate-500">
                              {org.eventsCount} events • {org.membersCount} members
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <CopyLinkButton
                            kind="org"
                            slug={org.slug}
                            subdomainActive={org.subdomainActive}
                            label="Copy"
                            compact
                          />
                          <Link
                            href={`/org/${org.slug}`}
                            target="_blank"
                            className="text-sage-800 hover:underline text-xs font-bold shrink-0 p-1"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* User Events & Plan Controls */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-sage-700" />
                  Events &amp; Event Plans ({userDetail.events.length})
                </h4>
                {userDetail.events.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">No events created yet.</p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-orange-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-orange-50/70 text-[11px] font-bold uppercase text-slate-600">
                        <tr>
                          <th className="py-2.5 px-3">Event</th>
                          <th className="py-2.5 px-3">Plan</th>
                          <th className="py-2.5 px-3">Stats</th>
                          <th className="py-2.5 px-3 text-right">Plan Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-orange-100">
                        {userDetail.events.map((ev) => (
                          <tr key={ev.id}>
                            <td className="py-2.5 px-3">
                              <Link
                                href={`/events/${ev.slug}`}
                                target="_blank"
                                className="font-bold text-slate-900 hover:text-sage-800 hover:underline"
                              >
                                {ev.title}
                              </Link>
                              <div className="text-[11px] text-slate-500">
                                {ev.status} • {ev.organization?.name || "Personal"} •{" "}
                                {new Date(ev.startDate).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-black ${planBadgeStyle(
                                  ev.planCode
                                )}`}
                              >
                                {ev.planCode}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 font-semibold">
                              {ev.rsvpsCount} RSVPs • {ev.viewsCount} views
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <CopyLinkButton
                                  kind="event"
                                  slug={ev.slug}
                                  orgSlug={ev.organization?.slug}
                                  subdomainActive={Boolean(ev.organization?.subdomainActive)}
                                  label="Copy"
                                  compact
                                />
                                {ev.planCode !== "FEATURED_BOOST" && (
                                  <button
                                    onClick={() => onManageEventPlan(ev, "UPGRADE")}
                                    className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold cursor-pointer"
                                  >
                                    Upgrade
                                  </button>
                                )}
                                {ev.planCode !== "FREE_LAUNCH" && ev.planCode !== "STARTER_1K" && (
                                  <button
                                    onClick={() => onManageEventPlan(ev, "DOWNGRADE")}
                                    className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold cursor-pointer"
                                  >
                                    Downgrade
                                  </button>
                                )}
                                {ev.planCode !== "FREE_LAUNCH" && (
                                  <button
                                    onClick={() => onManageEventPlan(ev, "CANCEL")}
                                    className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Payment History */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-sage-700" />
                  Payment Transactions ({userDetail.payments.length})
                </h4>
                {userDetail.payments.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">No payment transactions recorded.</p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-orange-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-orange-50/70 text-[11px] font-bold uppercase text-slate-600">
                        <tr>
                          <th className="py-2 px-3">Transaction</th>
                          <th className="py-2 px-3">Event / Plan</th>
                          <th className="py-2 px-3">Amount</th>
                          <th className="py-2 px-3">Status</th>
                          <th className="py-2 px-3">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-orange-100">
                        {userDetail.payments.map((tx) => (
                          <tr key={tx.id}>
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-700">
                              {tx.transactionId}
                              <div className="text-[10px] text-slate-400">{tx.provider}</div>
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-bold text-slate-900">
                                {tx.event?.title || "—"}
                              </div>
                              <div className="text-[11px] text-slate-500">{tx.planCode || "—"}</div>
                            </td>
                            <td className="py-2 px-3 font-black text-slate-900">
                              {tx.amount.toLocaleString()} {tx.currency}
                            </td>
                            <td className="py-2 px-3">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                                  tx.status === "SUCCESS"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : tx.status === "CANCELLED"
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {tx.status}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-slate-500">
                              {new Date(tx.paidAt || tx.createdAt).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ===========================
 * ORGANIZATION DETAIL MODAL
 * =========================== */
export function OrgDetailModal({
  org,
  onClose,
  onToggleSubdomain,
  toggling,
}: {
  org: AdminOrgItem;
  onClose: () => void;
  onToggleSubdomain: (orgId: string, nextActive: boolean) => void;
  toggling: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-3xl rounded-2xl bg-white border border-orange-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div
          className="px-6 py-4 text-white flex items-center justify-between shrink-0 border-b-4"
          style={{
            backgroundColor: org.brandColor || "#3d5c3d",
            borderBottomColor: org.secondaryColor || "#fed7aa",
          }}
        >
          <div>
            <div
              className="text-[11px] font-mono font-bold"
              style={{ color: org.secondaryColor || "#fed7aa" }}
            >
              {org.slug}.eventscity.online
            </div>
            <h3 className="text-lg font-black">{org.name}</h3>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-orange-50/60 border border-orange-200 p-4">
            <div className="space-y-0.5 text-xs">
              <div className="font-black text-slate-900 flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-sage-700" />
                Subdomain Status:{" "}
                <span className={org.subdomainActive ? "text-emerald-700" : "text-amber-700"}>
                  {org.subdomainActive ? "Active" : "Pending"}
                </span>
              </div>
              {org.description && <p className="text-slate-600">{org.description}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <CopyLinkButton
                kind="org"
                slug={org.slug}
                subdomainActive={org.subdomainActive}
                label="Copy Org Link"
                compact
              />
              <button
                type="button"
                disabled={toggling}
                onClick={() => onToggleSubdomain(org.id, !org.subdomainActive)}
                className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer disabled:opacity-50 ${
                  org.subdomainActive
                    ? "bg-rose-100 hover:bg-rose-200 text-rose-800"
                    : "bg-emerald-600 hover:bg-emerald-700 text-white"
                }`}
              >
                {toggling
                  ? "Updating..."
                  : org.subdomainActive
                  ? "Deactivate Subdomain"
                  : "Activate Subdomain"}
              </button>
              <Link
                href={`/org/${org.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Open Portal <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-black text-slate-900">
              Members ({org.members.length})
            </h4>
            <div className="overflow-x-auto rounded-xl border border-orange-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-orange-50/70 text-[11px] font-bold uppercase text-slate-600">
                  <tr>
                    <th className="py-2 px-3">User</th>
                    <th className="py-2 px-3">Org Role</th>
                    <th className="py-2 px-3">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-orange-100">
                  {org.members.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 px-3">
                        <div className="font-bold text-slate-900">{m.user.name}</div>
                        <div className="text-[11px] text-slate-500">{m.user.email}</div>
                      </td>
                      <td className="py-2 px-3">
                        <span className="rounded-full bg-sage-100 text-sage-900 px-2.5 py-0.5 text-[11px] font-black">
                          {m.role}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-500">
                        {new Date(m.joinedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-black text-slate-900">
              Organization Events ({org.events.length})
            </h4>
            {org.events.length === 0 ? (
              <p className="text-xs text-slate-500 italic">No events created under this organization.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-orange-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-orange-50/70 text-[11px] font-bold uppercase text-slate-600">
                    <tr>
                      <th className="py-2 px-3">Event</th>
                      <th className="py-2 px-3">Plan</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">RSVPs</th>
                      <th className="py-2 px-3 text-right">Link</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-orange-100">
                    {org.events.map((ev) => (
                      <tr key={ev.id}>
                        <td className="py-2 px-3">
                          <Link
                            href={`/events/${ev.slug}`}
                            target="_blank"
                            className="font-bold text-slate-900 hover:text-sage-800 hover:underline"
                          >
                            {ev.title}
                          </Link>
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-black ${planBadgeStyle(
                              ev.planCode
                            )}`}
                          >
                            {ev.planCode}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-700">{ev.status}</td>
                        <td className="py-2 px-3 font-bold">{ev.rsvpsCount}</td>
                        <td className="py-2 px-3 text-right">
                          <CopyLinkButton
                            kind="event"
                            slug={ev.slug}
                            orgSlug={org.slug}
                            subdomainActive={org.subdomainActive}
                            label="Copy"
                            compact
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ===========================
 * EVENT DETAIL MODAL
 * =========================== */
export function EventDetailModal({
  event,
  onClose,
  onManagePlan,
}: {
  event: AdminEventItem;
  onClose: () => void;
  onManagePlan: (action: "UPGRADE" | "DOWNGRADE" | "CANCEL") => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-3xl rounded-2xl bg-white border border-orange-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-orange-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {event.category} • {event.format}
            </div>
            <h3 className="text-lg font-black">{event.title}</h3>
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-orange-50/50 border border-orange-200 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-500">Current Plan</div>
              <div className="mt-1">
                <span
                  className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-black ${planBadgeStyle(
                    event.planCode
                  )}`}
                >
                  {event.planCode}
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-orange-50/50 border border-orange-200 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-500">Status / Visibility</div>
              <div className="mt-1 font-black text-slate-900">
                {event.status} • {event.visibility}
              </div>
            </div>
            <div className="rounded-xl bg-orange-50/50 border border-orange-200 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-500">Ticketing</div>
              <div className="mt-1 font-black text-slate-900">
                {event.isFree
                  ? "Free Event"
                  : `${event.ticketPrice.toLocaleString()} ${event.currency}`}
              </div>
            </div>
            <div className="rounded-xl bg-orange-50/50 border border-orange-200 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-500">Engagement</div>
              <div className="mt-1 font-black text-sage-800">
                {event.counts.rsvps} RSVPs • {event.viewsCount} views
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-orange-200 p-4 bg-white">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase text-slate-500">Owner / Organizer</div>
              <div className="font-black text-slate-900">
                {event.author?.name || event.organizerName}
              </div>
              <div className="text-slate-600">{event.author?.email || event.organizerEmail || "—"}</div>
              {event.organization && (
                <div className="text-sage-800 font-bold">
                  Org: {event.organization.name} ({event.organization.slug})
                </div>
              )}
            </div>
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase text-slate-500">Schedule &amp; Venue</div>
              <div className="font-bold text-slate-900">
                {new Date(event.startDate).toLocaleString()}
              </div>
              <div className="text-slate-600">
                {event.isOnline
                  ? "Online / Virtual"
                  : [event.venueName, event.city, event.country].filter(Boolean).join(", ") || "TBA"}
              </div>
              <div className="text-slate-500">
                Featured: <strong>{event.isFeatured ? "Yes" : "No"}</strong> • Capacity:{" "}
                <strong>{event.capacity ?? "Unlimited"}</strong>
              </div>
            </div>
          </div>

          {/* Plan Management Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 font-black text-slate-800">
              <ShieldCheck className="w-4 h-4 text-sage-700" />
              Manage Event Plan
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {event.planCode !== "FEATURED_BOOST" && (
                <button
                  onClick={() => onManagePlan("UPGRADE")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" /> Upgrade Plan
                </button>
              )}
              {event.planCode !== "FREE_LAUNCH" && event.planCode !== "STARTER_1K" && (
                <button
                  onClick={() => onManagePlan("DOWNGRADE")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                >
                  <ArrowDownCircle className="w-3.5 h-3.5" /> Downgrade Plan
                </button>
              )}
              {event.planCode !== "FREE_LAUNCH" && (
                <button
                  onClick={() => onManagePlan("CANCEL")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" /> Cancel Plan
                </button>
              )}
              <CopyLinkButton
                kind="event"
                slug={event.slug}
                orgSlug={event.organization?.slug}
                subdomainActive={Boolean(event.organization?.subdomainActive)}
                label="Copy Event Link"
                compact
              />
              <Link
                href={`/events/${event.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold"
              >
                Public Page <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <Link
                href={`/dashboard/events/${event.id}`}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sage-700 text-white font-bold"
              >
                Workspace
              </Link>
            </div>
          </div>

          {/* Payment History for this Event */}
          <div className="space-y-2">
            <h4 className="text-sm font-black text-slate-900">
              Event Payment &amp; Plan History ({event.payments.length})
            </h4>
            {event.payments.length === 0 ? (
              <p className="text-slate-500 italic">No payments recorded for this event.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-orange-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-orange-50/70 text-[11px] font-bold uppercase text-slate-600">
                    <tr>
                      <th className="py-2 px-3">Transaction ID</th>
                      <th className="py-2 px-3">Plan</th>
                      <th className="py-2 px-3">Amount</th>
                      <th className="py-2 px-3">Provider</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-orange-100">
                    {event.payments.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2 px-3 font-mono text-[11px]">{tx.transactionId}</td>
                        <td className="py-2 px-3 font-bold">{tx.planCode || "—"}</td>
                        <td className="py-2 px-3 font-black">
                          {tx.amount.toLocaleString()} {tx.currency}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {tx.provider} {tx.paymentChannel ? `(${tx.paymentChannel})` : ""}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-black inline-flex items-center gap-1 ${
                              tx.status === "SUCCESS"
                                ? "bg-emerald-100 text-emerald-800"
                                : tx.status === "CANCELLED"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {tx.status === "SUCCESS" && <CheckCircle2 className="w-3 h-3" />}
                            {tx.status}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-500">
                          {new Date(tx.paidAt || tx.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CopyLinkButton } from "./CopyLinkButton";
import {
  ArrowLeft,
  Building2,
  Calendar,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";

type OrgMemberItem = {
  id: string;
  role: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
  };
};

type OrgInviteItem = {
  id: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
};

type OrgEventItem = {
  id: string;
  slug: string;
  title: string;
  category: string;
  location: string;
  startDate: string;
  endDate: string | null;
  status: string;
  coverImageUrl: string | null;
  accentColor: string;
  isFree: boolean;
  ticketPrice: number;
  currency: string;
  planCode: string;
  capacity: number | null;
  registrationsCount: number;
  campaignsCount: number;
};

type OrgWorkspaceData = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  brandColor: string;
  secondaryColor: string;
  websiteUrl: string | null;
  subdomainActive: boolean;
  createdAt: string;
  members: OrgMemberItem[];
  invites: OrgInviteItem[];
  events: OrgEventItem[];
};

const ORG_ROLES = ["OWNER", "ADMIN", "MANAGER", "PROMOTER", "CHECKIN_STAFF", "VIEWER"];

export function OrgWorkspaceClient({
  organization: initialOrg,
  currentUserId,
  currentRole,
}: {
  organization: OrgWorkspaceData;
  currentUserId: string;
  currentRole: string;
}) {
  const router = useRouter();
  const [org, setOrg] = useState<OrgWorkspaceData>(initialOrg);
  const [activeTab, setActiveTab] = useState<"events" | "team" | "settings">("events");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("ADMIN");
  const [inviting, setInviting] = useState(false);

  // Settings form state
  const [name, setName] = useState(initialOrg.name);
  const [description, setDescription] = useState(initialOrg.description || "");
  const [brandColor, setBrandColor] = useState(initialOrg.brandColor || "#3d5c3d");
  const [secondaryColor, setSecondaryColor] = useState(initialOrg.secondaryColor || "#fed7aa");
  const [websiteUrl, setWebsiteUrl] = useState(initialOrg.websiteUrl || "");
  const [savingSettings, setSavingSettings] = useState(false);

  const isAdmin = currentRole === "OWNER" || currentRole === "ADMIN";
  const isOwner = currentRole === "OWNER";

  async function refreshOrganization() {
    const res = await fetch(`/api/organizations/${org.id}`);
    const data = await res.json();
    if (res.ok && data.organization) {
      setOrg({
        ...data.organization,
        events: data.organization.events.map(
          (
            ev: OrgEventItem & {
              isOnline?: boolean;
              venueName?: string | null;
              city?: string | null;
              country?: string | null;
              _count?: { rsvps: number; campaigns: number };
            }
          ) => ({
            ...ev,
            location:
              ev.location ||
              (ev.isOnline
                ? "Online Event"
                : [ev.venueName, ev.city, ev.country].filter(Boolean).join(", ") ||
                  "Location TBA"),
            registrationsCount: ev._count?.rsvps ?? ev.registrationsCount ?? 0,
            campaignsCount: ev._count?.campaigns ?? ev.campaignsCount ?? 0,
          })
        ),
      });
    }
  }

  async function handleInviteMember(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/organizations/${org.id}/invites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Failed to send invite.");
      } else {
        setInviteEmail("");
        setStatusMessage("Invitation sent successfully.");
        await refreshOrganization();
      }
    } catch {
      setErrorMessage("Network error while sending invitation.");
    } finally {
      setInviting(false);
    }
  }

  async function handleUpdateRole(memberId: string, role: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/organizations/${org.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_member_role", memberId, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Failed to update role.");
      } else {
        setStatusMessage("Member role updated.");
        await refreshOrganization();
      }
    } catch {
      setErrorMessage("Network error while updating role.");
    }
  }

  async function handleRemoveMember(memberId: string) {
    if (!confirm("Remove this member from the organization?")) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/organizations/${org.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove_member", memberId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Failed to remove member.");
      } else {
        setStatusMessage("Member removed.");
        await refreshOrganization();
      }
    } catch {
      setErrorMessage("Network error while removing member.");
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/organizations/${org.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke_invite", inviteId }),
      });
      if (res.ok) {
        setStatusMessage("Invite revoked.");
        await refreshOrganization();
      }
    } catch {
      setErrorMessage("Failed to revoke invite.");
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/organizations/${org.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, brandColor, secondaryColor, websiteUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Failed to save settings.");
      } else {
        setStatusMessage("Organization settings updated.");
        await refreshOrganization();
      }
    } catch {
      setErrorMessage("Network error while saving settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleDeleteEvent(eventId: string, eventTitle: string) {
    if (!confirm(`Delete "${eventTitle}"? This cannot be undone.`)) return;
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/events/${eventId}`, { method: "DELETE" });
      if (res.ok) {
        setOrg((prev) => ({
          ...prev,
          events: prev.events.filter((e) => e.id !== eventId),
        }));
        setStatusMessage(`Deleted "${eventTitle}".`);
      } else {
        const data = await res.json();
        setErrorMessage(data.error || "Failed to delete event.");
      }
    } catch {
      setErrorMessage("Network error while deleting event.");
    }
  }

  async function handleDeleteOrganization() {
    if (!confirm(`Permanently delete organization "${org.name}"? Events will remain unlinked or be deleted.`)) return;
    try {
      const res = await fetch(`/api/organizations/${org.id}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/dashboard");
      } else {
        const data = await res.json();
        setErrorMessage(data.error || "Failed to delete organization.");
      }
    } catch {
      setErrorMessage("Network error while deleting organization.");
    }
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Breadcrumb + Header */}
      <div className="rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-bold text-sage-800 hover:text-sage-950"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Personal Studio
          </Link>
          <span className="px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-xs font-bold text-orange-800 uppercase tracking-wide">
            Your Role: {currentRole}
          </span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl shrink-0 shadow-sm border-2"
              style={{
                backgroundColor: org.brandColor || "#3d5c3d",
                borderColor: org.secondaryColor || "#fed7aa",
                color: "#ffffff",
              }}
            >
              {org.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
                  {org.name}
                </h1>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                    org.subdomainActive
                      ? "bg-sage-100 text-sage-800 border border-sage-200"
                      : "bg-slate-100 text-slate-600 border border-slate-200"
                  }`}
                >
                  {org.subdomainActive ? "Organization Pro / Subdomain Active" : "Unlock with Org Pro (10,000 XAF/mo)"}
                </span>
              </div>
              <p className="text-sm text-slate-600 max-w-2xl">
                {org.description || "Organization workspace for managing events, flyers, and team members."}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5 font-mono text-sage-800">
                  <Globe className="w-3.5 h-3.5" />
                  {org.slug}.eventscity.online
                </span>
                <span>{org.events.length} Events</span>
                <span>{org.members.length} Team Members</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!org.subdomainActive && isAdmin && (
              <Link
                href={`/pricing?orgId=${encodeURIComponent(org.id)}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black transition-colors"
              >
                Activate Org Pro (10K/mo)
              </Link>
            )}
            <Link
              href={`/org/${org.slug}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              View Page
            </Link>
            <CopyLinkButton
              kind="org"
              slug={org.slug}
              subdomainActive={org.subdomainActive}
              label="Copy Link"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            />
            <Link
              href={`/create?orgId=${org.id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New Event
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-t border-orange-100 pt-4">
          <button
            type="button"
            onClick={() => setActiveTab("events")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              activeTab === "events"
                ? "bg-sage-700 text-white"
                : "bg-orange-50 text-slate-700 hover:bg-orange-100"
            }`}
          >
            <Calendar className="w-4 h-4" />
            Organization Events ({org.events.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("team")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              activeTab === "team"
                ? "bg-sage-700 text-white"
                : "bg-orange-50 text-slate-700 hover:bg-orange-100"
            }`}
          >
            <Users className="w-4 h-4" />
            Team & Admins ({org.members.length})
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeTab === "settings"
                  ? "bg-sage-700 text-white"
                  : "bg-orange-50 text-slate-700 hover:bg-orange-100"
              }`}
            >
              <Settings className="w-4 h-4" />
              Workspace Settings
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-2xl bg-sage-50 border border-sage-200 px-4 py-3 text-sm font-semibold text-sage-900">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700">
          {errorMessage}
        </div>
      )}

      {/* TAB 1: EVENTS */}
      {activeTab === "events" && (
        <div className="space-y-4">
          {org.events.length === 0 ? (
            <div className="rounded-3xl bg-white border border-orange-200 p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-600 mx-auto">
                <Building2 className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-black text-slate-900">
                No Events in {org.name} Yet
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Create your first event under this organization to publish flyers, track registrations, and showcase it on your organization page.
              </p>
              <Link
                href={`/create?orgId=${org.id}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black"
              >
                <Plus className="w-4 h-4" />
                Create Event
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {org.events.map((ev) => (
                <div
                  key={ev.id}
                  className="bg-white border border-orange-200 overflow-hidden shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/10] bg-orange-50 relative overflow-hidden border-b border-orange-100">
                      {ev.coverImageUrl ? (
                        <img
                          src={ev.coverImageUrl}
                          alt={ev.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center text-white font-black text-lg px-4 text-center"
                          style={{ backgroundColor: ev.accentColor || org.brandColor }}
                        >
                          {ev.title}
                        </div>
                      )}
                      <span className="absolute top-3 right-3 px-2.5 py-1 bg-white/95 text-slate-900 text-[11px] font-black uppercase border border-orange-200">
                        {ev.status}
                      </span>
                    </div>

                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-sage-800">
                          {ev.category}
                        </span>
                        <span className="text-[11px] font-bold text-orange-700">
                          {ev.isFree ? "Free" : `${ev.ticketPrice.toLocaleString()} ${ev.currency}`}
                        </span>
                      </div>
                      <h3 className="text-lg font-black text-slate-900 line-clamp-1">
                        {ev.title}
                      </h3>
                      <div className="text-xs text-slate-600 space-y-1">
                        <p className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-sage-700 shrink-0" />
                          {new Date(ev.startDate).toLocaleDateString()}
                        </p>
                        <p className="flex items-center gap-1.5 line-clamp-1">
                          <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                          {ev.location}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 pt-2 text-xs font-semibold text-slate-700">
                        <span>{ev.registrationsCount} Registered</span>
                        <span>{ev.campaignsCount} Campaigns</span>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/dashboard/events/${ev.id}`}
                        className="px-3 py-1.5 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold transition-colors"
                      >
                        Manage
                      </Link>
                      <Link
                        href={`/events/${ev.slug}`}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
                      >
                        View
                      </Link>
                      <CopyLinkButton
                        kind="event"
                        slug={ev.slug}
                        orgSlug={org.slug}
                        subdomainActive={org.subdomainActive}
                        label="Copy Link"
                        compact
                      />
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev.id, ev.title)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors cursor-pointer"
                        title="Delete event"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TEAM & ADMINS */}
      {activeTab === "team" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-3xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-sage-700" />
                Active Members ({org.members.length})
              </h2>
              <div className="divide-y divide-orange-100">
                {org.members.map((member) => (
                  <div
                    key={member.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {member.user.name}
                        {member.user.id === currentUserId && (
                          <span className="ml-2 text-[11px] font-bold text-sage-700">(You)</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">{member.user.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin ? (
                        <select
                          value={member.role}
                          onChange={(e) => handleUpdateRole(member.id, e.target.value)}
                          className="rounded-xl border border-orange-200 bg-orange-50/50 px-3 py-1.5 text-xs font-bold text-slate-800"
                        >
                          {ORG_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-orange-50 text-xs font-bold text-slate-700">
                          {member.role}
                        </span>
                      )}
                      {isAdmin && member.user.id !== currentUserId && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member.id)}
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                          title="Remove member"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Mail className="w-5 h-5 text-orange-600" />
                Invitations ({org.invites.length})
              </h2>
              {org.invites.length === 0 ? (
                <p className="text-sm text-slate-500">No invitations sent yet.</p>
              ) : (
                <div className="divide-y divide-orange-100">
                  {org.invites.map((inv) => (
                    <div
                      key={inv.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{inv.email}</p>
                        <p className="text-xs text-slate-500">
                          Role: {inv.role} • Status: {inv.status}
                        </p>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleRevokeInvite(inv.id)}
                          className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-bold hover:bg-red-50"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Invite Form */}
          <div className="rounded-3xl bg-white border border-orange-200 p-6 shadow-sm h-fit space-y-4">
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-sage-700" />
              Invite Team Member
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Invited users receive an email link. If they do not have an account yet, they can register and accept the invite immediately.
            </p>
            {isAdmin ? (
              <form onSubmit={handleInviteMember} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="teammate@company.com"
                    className="w-full rounded-xl border border-orange-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Role
                  </label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="w-full rounded-xl border border-orange-200 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sage-500"
                  >
                    <option value="ADMIN">ADMIN (Full Management)</option>
                    <option value="MANAGER">MANAGER (Manage Events)</option>
                    <option value="CHECKIN_STAFF">CHECKIN_STAFF (Ticket Scanning)</option>
                    <option value="PROMOTER">PROMOTER (Campaigns)</option>
                    <option value="VIEWER">VIEWER (Read Only)</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={inviting}
                  className="w-full py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 disabled:opacity-60 text-white text-sm font-black transition-colors"
                >
                  {inviting ? "Sending Invite..." : "Send Organization Invite"}
                </button>
              </form>
            ) : (
              <p className="text-xs font-semibold text-orange-700">
                Only organization owners or admins can invite new members.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SETTINGS */}
      {activeTab === "settings" && isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-2 rounded-3xl bg-white border border-orange-200 p-6 sm:p-8 shadow-sm space-y-5"
          >
            <h2 className="text-lg font-black text-slate-900">
              Organization Details & Branding
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Organization Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-orange-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Description (Optional — displayed on public organization page)
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell visitors what your organization is about..."
                className="w-full rounded-xl border border-orange-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Primary Brand Color (Hex)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="h-10 w-14 rounded-lg border border-orange-200 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    placeholder="#3d5c3d"
                    className="flex-1 rounded-xl border border-orange-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Secondary Brand Color (Hex)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    className="h-10 w-14 rounded-lg border border-orange-200 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    placeholder="#fed7aa"
                    className="flex-1 rounded-xl border border-orange-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Live Brand Preview */}
            <div
              className="rounded-2xl p-4 text-white flex flex-wrap items-center justify-between gap-3 border"
              style={{
                backgroundColor: brandColor || "#3d5c3d",
                borderColor: secondaryColor || "#fed7aa",
              }}
            >
              <div className="space-y-1">
                <span
                  className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950"
                  style={{ backgroundColor: secondaryColor || "#fed7aa" }}
                >
                  {org.slug}.eventscity.online
                </span>
                <div className="text-sm font-black">{name || org.name}</div>
              </div>
              <span
                className="px-3.5 py-1.5 rounded-xl text-xs font-black text-slate-950"
                style={{ backgroundColor: secondaryColor || "#fed7aa" }}
              >
                Live Portal Preview
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Website URL (Optional)
              </label>
              <input
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full rounded-xl border border-orange-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 disabled:opacity-60 text-white text-sm font-black"
            >
              {savingSettings ? "Saving..." : "Save Organization Settings"}
            </button>
          </form>

          {isOwner && (
            <div className="rounded-3xl bg-white border border-red-200 p-6 shadow-sm h-fit space-y-4">
              <h3 className="text-base font-black text-red-700">Danger Zone</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Deleting this organization removes team memberships and pending invitations permanently.
              </p>
              <button
                type="button"
                onClick={handleDeleteOrganization}
                className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black"
              >
                Delete Organization
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

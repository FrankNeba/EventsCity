"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Building2,
  CreditCard,
  ExternalLink,
  Eye,
  PlusCircle,
  Settings,
  Share2,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import { FlyerCanvas, FlyerRenderData } from "./FlyerCanvas";
import { CopyLinkButton } from "./CopyLinkButton";

export interface DashboardEventItem extends FlyerRenderData {
  id: string;
  slug: string;
  orgSlug?: string | null;
  orgSubdomainActive?: boolean;
  format: string;
  status: string;
  visibility?: string;
  planCode?: string;
  isFeatured: boolean;
  startDate: string;
  isOnline: boolean;
  viewsCount: number;
  sharesCount: number;
  rsvpCount: number;
  campaignsCount: number;
}

export interface DashboardOrgItem {
  id: string;
  name: string;
  slug: string;
  brandColor?: string;
  secondaryColor?: string;
  subdomainActive?: boolean;
  myRole: string;
  membersCount: number;
  eventsCount: number;
}

export function DashboardClient({
  userName,
  initialEvents,
  bookmarkedEvents,
  initialOrganizations = [],
}: {
  userName: string;
  initialEvents: DashboardEventItem[];
  bookmarkedEvents: DashboardEventItem[];
  initialOrganizations?: DashboardOrgItem[];
}) {
  const [events, setEvents] = useState(initialEvents);
  const [orgs, setOrgs] = useState(initialOrganizations);
  const [tab, setTab] = useState<"mine" | "saved" | "orgs">("mine");
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgSlug, setNewOrgSlug] = useState("");
  const [newOrgDescription, setNewOrgDescription] = useState("");
  const [newOrgPrimary, setNewOrgPrimary] = useState("#3d5c3d");
  const [newOrgSecondary, setNewOrgSecondary] = useState("#fed7aa");
  const [orgMsg, setOrgMsg] = useState("");
  const [creatingOrg, setCreatingOrg] = useState(false);
  const [orgInviteEmail, setOrgInviteEmail] = useState<Record<string, string>>({});
  const [orgInviteNotice, setOrgInviteNotice] = useState<Record<string, string>>({});

  const totalViews = events.reduce((s, e) => s + e.viewsCount, 0);
  const totalRsvps = events.reduce((s, e) => s + e.rsvpCount, 0);
  const totalShares = events.reduce((s, e) => s + e.sharesCount, 0);

  async function handleDelete(eventId: string) {
    if (!confirm("Delete this event flyer permanently?")) return;
    const res = await fetch(`/api/events/${eventId}`, { method: "DELETE" });
    if (res.ok) {
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
    }
  }

  async function handleStatusChange(eventId: string, newStatus: string) {
    const res = await fetch(`/api/events/${eventId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      setEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, status: newStatus } : e))
      );
    }
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    setCreatingOrg(true);
    setOrgMsg("");
    try {
      const cleanSlug = newOrgSlug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newOrgName.trim(),
          slug: cleanSlug || undefined,
          description: newOrgDescription.trim() || null,
          brandColor: newOrgPrimary,
          secondaryColor: newOrgSecondary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOrgMsg(data.error || "Could not create organization");
        return;
      }
      if (data.organization) {
        setOrgs((prev) => [
          {
            id: data.organization.id,
            name: data.organization.name,
            slug: data.organization.slug,
            brandColor: data.organization.brandColor,
            secondaryColor: data.organization.secondaryColor,
            subdomainActive: Boolean(data.organization.subdomainActive),
            myRole: data.organization.myRole,
            membersCount: data.organization._count?.members ?? 1,
            eventsCount: data.organization._count?.events ?? 0,
          },
          ...prev,
        ]);
        setNewOrgName("");
        setNewOrgSlug("");
        setNewOrgDescription("");
        setOrgMsg(`Organization created! Subdomain: https://${data.organization.slug}.eventscity.online`);
      }
    } finally {
      setCreatingOrg(false);
    }
  }

  async function handleInviteOrgAdmin(orgId: string) {
    const email = (orgInviteEmail[orgId] || "").trim();
    if (!email) return;
    const res = await fetch(`/api/organizations/${orgId}/invites`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role: "ADMIN" }),
    });
    const data = await res.json();
    if (res.ok && data.invite) {
      setOrgInviteEmail((p) => ({ ...p, [orgId]: "" }));
      setOrgInviteNotice((p) => ({
        ...p,
        [orgId]: `Admin invite sent to ${data.invite.email}. Link: /invites?token=${data.invite.token}`,
      }));
    } else {
      setOrgInviteNotice((p) => ({
        ...p,
        [orgId]: data.error || "Could not send organization admin invite",
      }));
    }
  }

  const displayed = tab === "mine" ? events : bookmarkedEvents;

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 border border-orange-200 px-3 py-1 text-xs font-bold text-sage-900">
            <Zap className="w-3.5 h-3.5 text-sage-700" />
            EventsCity Studio
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
            Welcome back, {userName}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage your events, open each event workspace for check-in &amp; campaigns, or organize teams.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/dashboard/billing"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
          >
            <CreditCard className="w-3.5 h-3.5 text-sage-700" />
            Billing
          </Link>
          <Link
            href="/create"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black shadow-sm transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            New Event
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            My Events
          </div>
          <div className="mt-1 text-3xl font-black text-slate-900">{events.length}</div>
        </div>
        <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-sage-700" /> Total Views
          </div>
          <div className="mt-1 text-3xl font-black text-sage-800">{totalViews}</div>
        </div>
        <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-sage-600" /> Total Registrations
          </div>
          <div className="mt-1 text-3xl font-black text-sage-600">{totalRsvps}</div>
        </div>
        <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Share2 className="w-3.5 h-3.5 text-sage-700" /> Total Shares
          </div>
          <div className="mt-1 text-3xl font-black text-sage-700">{totalShares}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-orange-200 pb-3">
        <button
          onClick={() => setTab("mine")}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
            tab === "mine"
              ? "bg-sage-700 text-white"
              : "bg-white text-slate-700 border border-orange-200 hover:bg-orange-50"
          }`}
        >
          My Events ({events.length})
        </button>
        <button
          onClick={() => setTab("saved")}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
            tab === "saved"
              ? "bg-sage-700 text-white"
              : "bg-white text-slate-700 border border-orange-200 hover:bg-orange-50"
          }`}
        >
          Saved Flyers ({bookmarkedEvents.length})
        </button>
        <button
          onClick={() => setTab("orgs")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
            tab === "orgs"
              ? "bg-sage-700 text-white"
              : "bg-white text-slate-700 border border-orange-200 hover:bg-orange-50"
          }`}
        >
          <Building2 className="w-4 h-4" />
          Organizations ({orgs.length})
        </button>
      </div>

      {tab === "orgs" ? (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateOrg}
            className="rounded-2xl bg-white border border-orange-200 p-5 space-y-3"
          >
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <input
                type="text"
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                placeholder="New organization name (e.g. AFRIQ Tech)"
                className="flex-1 px-4 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
              />
              <input
                type="text"
                value={newOrgSlug}
                onChange={(e) => setNewOrgSlug(e.target.value)}
                placeholder="Subdomain slug (e.g. afriq-tech)"
                className="sm:w-56 px-4 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
              />
              <div className="flex items-center gap-2">
                <label
                  title="Primary Brand Color"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-orange-200 bg-orange-50/40 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  <input
                    type="color"
                    value={newOrgPrimary}
                    onChange={(e) => setNewOrgPrimary(e.target.value)}
                    className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                  />
                  Primary
                </label>
                <label
                  title="Secondary Brand Color"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-orange-200 bg-orange-50/40 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  <input
                    type="color"
                    value={newOrgSecondary}
                    onChange={(e) => setNewOrgSecondary(e.target.value)}
                    className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                  />
                  Secondary
                </label>
              </div>
              <button
                type="submit"
                disabled={creatingOrg}
                className="px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {creatingOrg ? "Creating..." : "Create Organization"}
              </button>
            </div>
            <textarea
              rows={2}
              maxLength={500}
              value={newOrgDescription}
              onChange={(e) => setNewOrgDescription(e.target.value)}
              placeholder="Organization description (optional — displayed on your public organization page)"
              className="w-full px-4 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
            />
            {orgMsg && (
              <div className="text-xs font-bold text-sage-800">{orgMsg}</div>
            )}
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {orgs.map((org) => (
              <div
                key={org.id}
                className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/dashboard/organizations/${org.id}`}
                    className="font-black text-slate-900 hover:text-sage-800 text-base truncate flex items-center gap-2"
                  >
                    <span className="inline-flex items-center -space-x-1 shrink-0">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: org.brandColor || "#3d5c3d" }}
                        title={`Primary: ${org.brandColor || "#3d5c3d"}`}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: org.secondaryColor || "#fed7aa" }}
                        title={`Secondary: ${org.secondaryColor || "#fed7aa"}`}
                      />
                    </span>
                    <span className="truncate">{org.name}</span>
                  </Link>
                  <span className="rounded-full bg-orange-100 text-sage-900 px-2.5 py-0.5 text-[11px] font-bold">
                    {org.myRole}
                  </span>
                </div>
                <div className="text-xs text-slate-500 font-medium">
                  Subdomain:{" "}
                  <span className="font-mono font-bold text-sage-800">
                    {org.slug}.eventscity.online
                  </span>{" "}
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      org.subdomainActive
                        ? "bg-sage-100 text-sage-800"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {org.subdomainActive ? "Active" : "Needs 2k+ Paid Event"}
                  </span>{" "}
                  • {org.membersCount} members • {org.eventsCount} events
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/dashboard/organizations/${org.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold transition-colors"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      Manage
                    </Link>
                    <Link
                      href={`/org/${org.slug}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      View
                    </Link>
                  </div>
                  <CopyLinkButton
                    kind="org"
                    slug={org.slug}
                    subdomainActive={org.subdomainActive}
                    label="Copy Link"
                    compact
                  />
                </div>
                {(org.myRole === "OWNER" || org.myRole === "ADMIN") && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={orgInviteEmail[org.id] || ""}
                        onChange={(e) =>
                          setOrgInviteEmail((p) => ({ ...p, [org.id]: e.target.value }))
                        }
                        placeholder="Invite admin email..."
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sage-600"
                      />
                      <button
                        type="button"
                        onClick={() => handleInviteOrgAdmin(org.id)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        Invite
                      </button>
                    </div>
                    {orgInviteNotice[org.id] && (
                      <div className="text-[11px] font-semibold text-sage-800 break-all">
                        {orgInviteNotice[org.id]}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : displayed.length === 0 ? (
        <div className="rounded-3xl bg-white border border-orange-200 p-12 text-center space-y-4">
          <h3 className="text-lg font-extrabold text-slate-900">
            {tab === "mine" ? "You haven't created any flyers yet" : "No saved flyers yet"}
          </h3>
          <p className="text-sm text-slate-500">
            {tab === "mine"
              ? "Open the Flyer Studio to design and publish your first bright event flyer."
              : "Browse the discovery feed and save flyers you want to revisit."}
          </p>
          <Link
            href={tab === "mine" ? "/create" : "/"}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-bold"
          >
            {tab === "mine" ? "Create Event Flyer" : "Explore Flyers"}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {displayed.map((ev) => (
            <div
              key={ev.id}
              className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm flex flex-col justify-between gap-4 hover:border-sage-400 transition-colors"
            >
              <div className="space-y-3 min-w-0">
                <Link
                  href={tab === "mine" ? `/dashboard/events/${ev.id}` : `/events/${ev.slug}`}
                  className="block rounded-xl overflow-hidden"
                >
                  <FlyerCanvas flyer={ev} compact />
                </Link>

                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        ev.status === "PUBLISHED"
                          ? "bg-sage-100 text-sage-800"
                          : ev.status === "CANCELLED"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {ev.status}
                    </span>
                    <span className="rounded-full bg-orange-100 text-sage-900 px-2.5 py-0.5 text-[11px] font-bold uppercase">
                      {ev.format}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        ev.visibility === "PRIVATE" || ev.visibility === "UNLISTED"
                          ? "bg-slate-900 text-orange-200"
                          : "bg-emerald-100 text-emerald-900"
                      }`}
                    >
                      {ev.visibility === "PRIVATE" || ev.visibility === "UNLISTED"
                        ? "Private • Link Only"
                        : "Public"}
                    </span>
                    <span className="rounded-full bg-orange-200 text-sage-950 px-2.5 py-0.5 text-[11px] font-bold">
                      {ev.planCode || "FREE_LAUNCH"}
                    </span>
                    <span className="text-xs font-bold text-sage-800">{ev.category}</span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-500">
                      {new Date(ev.startDate).toLocaleDateString()}
                    </span>
                  </div>
                  <Link
                    href={tab === "mine" ? `/dashboard/events/${ev.id}` : `/events/${ev.slug}`}
                    className="text-lg font-extrabold text-slate-900 hover:text-sage-800 truncate block"
                  >
                    {ev.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-semibold">
                    <span>{ev.viewsCount} views</span>
                    <span>{ev.rsvpCount} registrations</span>
                    <span>{ev.campaignsCount} campaigns</span>
                    <span>{ev.sharesCount} shares</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-1.5">
                  {tab === "mine" && (
                    <>
                      <Link
                        href={`/dashboard/events/${ev.id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold transition-colors"
                      >
                        <Settings className="w-3.5 h-3.5" />
                        Manage
                      </Link>
                      <Link
                        href={`/pricing?eventId=${ev.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                      >
                        <CreditCard className="w-3.5 h-3.5 text-sage-700" />
                        Upgrade
                      </Link>
                      <select
                        value={ev.status}
                        onChange={(e) => handleStatusChange(ev.id, e.target.value)}
                        aria-label="Event status"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        <option value="PUBLISHED">Published</option>
                        <option value="DRAFT">Draft</option>
                        <option value="ONGOING">Ongoing</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/events/${ev.slug}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
                  >
                    View
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                  <CopyLinkButton
                    kind="event"
                    slug={ev.slug}
                    orgSlug={ev.orgSlug}
                    subdomainActive={Boolean(ev.orgSubdomainActive)}
                    label="Copy Link"
                    compact
                  />
                  {tab === "mine" && (
                    <button
                      onClick={() => handleDelete(ev.id)}
                      title="Delete event"
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

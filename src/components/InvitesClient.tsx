"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, LogIn, Mail, ShieldCheck, UserPlus, XCircle } from "lucide-react";

interface InviteItem {
  id: string;
  eventId: string;
  email: string;
  role: "ADMIN" | "CHECKIN";
  token: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED";
  createdAt: string;
  event: {
    id: string;
    title: string;
    slug: string;
    startDate: string;
    organizerName: string;
  };
}

interface OrgInviteItem {
  id: string;
  organizationId: string;
  email: string;
  role: string;
  token: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED";
  createdAt: string;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
}

export function InvitesClient({ token }: { token?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [invites, setInvites] = useState<InviteItem[]>([]);
  const [orgInvites, setOrgInvites] = useState<OrgInviteItem[]>([]);
  const [tokenInvite, setTokenInvite] = useState<InviteItem | null>(null);
  const [tokenOrgInvite, setTokenOrgInvite] = useState<OrgInviteItem | null>(null);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const url = token ? `/api/invites?token=${encodeURIComponent(token)}` : "/api/invites";
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        setAuthenticated(Boolean(data.authenticated));
        setUserEmail(data.userEmail || "");
        setInvites(data.invites || []);
        setOrgInvites(data.orgInvites || []);
        setTokenInvite(data.tokenInvite || null);
        setTokenOrgInvite(data.tokenOrgInvite || null);
      })
      .finally(() => setLoading(false));
  }, [token]);

  async function handleRespond(invite: InviteItem, action: "ACCEPT" | "DECLINE") {
    setRespondingId(invite.id);
    setMessage(null);
    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteId: invite.id, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ ok: false, text: data.error || "Failed to update invite" });
        return;
      }
      setInvites((prev) => {
        const exists = prev.some((i) => i.id === data.invite.id);
        return exists
          ? prev.map((i) => (i.id === data.invite.id ? data.invite : i))
          : [data.invite, ...prev];
      });
      if (tokenInvite?.id === data.invite.id) {
        setTokenInvite(data.invite);
      }
      setMessage({
        ok: true,
        text:
          action === "ACCEPT"
            ? `Accepted invite to ${invite.event.title}! You can now open the event workspace.`
            : `Declined invite to ${invite.event.title}.`,
      });
      router.refresh();
    } finally {
      setRespondingId(null);
    }
  }

  async function handleRespondOrg(inv: OrgInviteItem, action: "ACCEPT" | "DECLINE") {
    setRespondingId(inv.id);
    setMessage(null);
    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "org", inviteId: inv.id, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ ok: false, text: data.error || "Failed to update invite" });
        return;
      }
      setOrgInvites((prev) =>
        prev.map((i) => (i.id === data.orgInvite.id ? data.orgInvite : i))
      );
      setMessage({
        ok: true,
        text:
          action === "ACCEPT"
            ? `You are now an Admin of ${inv.organization.name}!`
            : `Declined organization invite to ${inv.organization.name}.`,
      });
      router.refresh();
    } finally {
      setRespondingId(null);
    }
  }

  if (loading) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-8">
        <div className="rounded-3xl bg-white border border-orange-200 p-8 text-sm font-bold text-slate-600">
          Loading invitations...
        </div>
      </div>
    );
  }

  if (!authenticated) {
    const nextPath = token ? `/invites?token=${encodeURIComponent(token)}` : "/invites";
    const activeEmail = tokenInvite?.email || tokenOrgInvite?.email;
    const regHref = activeEmail
      ? `/register?email=${encodeURIComponent(activeEmail)}&next=${encodeURIComponent(nextPath)}`
      : `/register?next=${encodeURIComponent(nextPath)}`;
    const loginHref = `/login?next=${encodeURIComponent(nextPath)}`;

    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-8">
        <div className="max-w-2xl mx-auto rounded-3xl bg-white border border-orange-200 p-8 shadow-sm space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-orange-100 text-sage-900 px-3.5 py-1 text-xs font-black uppercase tracking-wider">
            <Mail className="w-4 h-4 text-sage-700" />
            Event Team Invitation
          </div>

          {tokenInvite ? (
            <>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
                You&apos;re invited to {tokenInvite.event.title}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                <strong>{tokenInvite.event.organizerName}</strong> invited{" "}
                <strong className="text-slate-900">{tokenInvite.email}</strong> as{" "}
                <span className="inline-block rounded-full bg-sage-100 text-sage-900 px-2.5 py-0.5 text-xs font-bold">
                  {tokenInvite.role === "ADMIN" ? "Event Admin" : "Check-In Staff"}
                </span>
                . Create an account with this email or sign in to accept the invitation.
              </p>
            </>
          ) : tokenOrgInvite ? (
            <>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
                You&apos;re invited to manage {tokenOrgInvite.organization.name}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                <strong className="text-slate-900">{tokenOrgInvite.email}</strong> has been invited
                as an <strong>Organization {tokenOrgInvite.role}</strong>. Create an account with
                this email or sign in to accept the invitation.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
                Sign In or Create an Account to View Invites
              </h1>
              <p className="text-sm text-slate-600">
                View and accept event admin or ticket check-in invitations sent to your email.
              </p>
            </>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href={regHref}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              Create Account &amp; Accept
            </Link>
            <Link
              href={loginHref}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-100 text-sage-950 text-sm font-bold"
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
      <div className="rounded-3xl bg-sage-700 text-white p-7 sm:p-10 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-300 text-slate-950 px-3 py-0.5 text-xs font-black uppercase tracking-wider">
            <Mail className="w-3.5 h-3.5" />
            My Invitations
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-2">
            Event Team Invites
          </h1>
          <p className="text-orange-100 text-sm mt-1">
            Showing invitations sent to <strong>{userEmail}</strong>.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="px-5 py-2.5 rounded-xl bg-orange-300 hover:bg-orange-200 text-slate-950 text-xs font-black"
        >
          Back to My Studio
        </Link>
      </div>

      {message && (
        <div
          className={`rounded-2xl border px-5 py-4 text-sm font-bold ${
            message.ok
              ? "bg-sage-50 border-sage-300 text-sage-900"
              : "bg-rose-50 border-rose-300 text-rose-800"
          }`}
        >
          {message.text}
        </div>
      )}

      {invites.length === 0 && orgInvites.length === 0 ? (
        <div className="rounded-3xl bg-white border border-orange-200 p-10 text-center space-y-2">
          <h2 className="text-lg font-black text-slate-900">No invitations yet</h2>
          <p className="text-sm text-slate-500">
            When an event or organization organizer invites you as an Admin or Check-In Staff, it will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {orgInvites.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-600">
                Organization Admin Invites ({orgInvites.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {orgInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 text-sage-950 px-2.5 py-0.5 text-xs font-bold">
                          Organization {inv.role}
                        </span>
                        <span className="rounded-full bg-slate-100 text-slate-700 px-2.5 py-0.5 text-[11px] font-bold uppercase">
                          {inv.status}
                        </span>
                      </div>
                      <h3 className="text-lg font-black text-slate-900">{inv.organization.name}</h3>
                      <p className="text-xs text-slate-500 font-mono">/org/{inv.organization.slug}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-orange-100">
                      {inv.status === "PENDING" && (
                        <>
                          <button
                            type="button"
                            disabled={respondingId === inv.id}
                            onClick={() => handleRespondOrg(inv, "ACCEPT")}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black cursor-pointer disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Accept Admin Invite
                          </button>
                          <button
                            type="button"
                            disabled={respondingId === inv.id}
                            onClick={() => handleRespondOrg(inv, "DECLINE")}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Decline
                          </button>
                        </>
                      )}
                      {inv.status === "ACCEPTED" && (
                        <Link
                          href={`/org/${inv.organization.slug}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 text-white text-xs font-black"
                        >
                          Open Organization Portal
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {invites.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-600">
                Event Invites ({invites.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {invites.map((inv) => (
            <div
              key={inv.id}
              className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 text-sage-950 px-2.5 py-0.5 text-xs font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 text-sage-700" />
                    {inv.role === "ADMIN" ? "Event Admin" : "Check-In Staff"}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      inv.status === "ACCEPTED"
                        ? "bg-sage-100 text-sage-800"
                        : inv.status === "DECLINED"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {inv.status}
                  </span>
                </div>
                <h3 className="text-lg font-black text-slate-900">{inv.event.title}</h3>
                <p className="text-xs text-slate-500 font-medium">
                  Organizer: {inv.event.organizerName} •{" "}
                  {new Date(inv.event.startDate).toLocaleDateString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-orange-100">
                {inv.status === "PENDING" && (
                  <>
                    <button
                      type="button"
                      disabled={respondingId === inv.id}
                      onClick={() => handleRespond(inv, "ACCEPT")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Accept Invite
                    </button>
                    <button
                      type="button"
                      disabled={respondingId === inv.id}
                      onClick={() => handleRespond(inv, "DECLINE")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Decline
                    </button>
                  </>
                )}
                {inv.status === "ACCEPTED" && (
                  <Link
                    href={
                      inv.role === "CHECKIN"
                        ? `/dashboard/events/${inv.eventId}?tab=checkin`
                        : `/dashboard/events/${inv.eventId}`
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black"
                  >
                    Open Event Workspace
                  </Link>
                )}
              </div>
            </div>
          ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

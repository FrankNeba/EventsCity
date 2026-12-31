"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  DoorOpen,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";

interface OnlineTicketRow {
  id: string;
  holderName: string;
  holderEmail: string | null;
  holderPhone: string | null;
  referenceCode: string;
  checkedInAt: string | null;
  checkInGate: string | null;
  attendanceVerifiedAt: string | null;
  certificateCode: string | null;
}

export function OnlineCheckInConsolePanel({ eventId }: { eventId: string }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"OPEN" | "OTP_REQUIRED" | "CODE_REQUIRED">("OTP_REQUIRED");
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [attendanceCode, setAttendanceCode] = useState<string | null>(null);
  const [codeExpiresAt, setCodeExpiresAt] = useState<string | null>(null);
  const [lobby, setLobby] = useState<OnlineTicketRow[]>([]);
  const [msg, setMsg] = useState("");

  async function refresh() {
    setLoading(true);
    try {
      const res = await fetch(`/api/events/${eventId}/online-checkin`);
      if (res.ok) {
        const d = await res.json();
        setMode(d.onlineCheckInMode || "OTP_REQUIRED");
        setDoorsOpen(Boolean(d.onlineDoorsOpen));
        setAttendanceCode(d.attendanceCode || null);
        setCodeExpiresAt(d.attendanceCodeExpiresAt || null);
        setLobby(d.checkedInTickets || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  async function sendAction(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(`/api/events/${eventId}/online-checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setMsg(successMsg);
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  const isCodeActive = Boolean(
    attendanceCode && codeExpiresAt && new Date(codeExpiresAt).getTime() > Date.now()
  );

  return (
    <div className="rounded-3xl bg-white border border-orange-200 p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-sage-700" />
            Secure Online Event Check-In Console
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Your meeting link is hidden publicly and only unlocks through each attendee&apos;s
            personal <span className="font-mono font-bold">/join/[token]</span> gate.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 border border-orange-200 text-xs font-bold text-slate-700 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Lobby
        </button>
      </div>

      {msg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Online Doors Control */}
        <div className="rounded-2xl bg-orange-50/50 border border-orange-200 p-4 space-y-3">
          <div className="text-xs font-black uppercase text-slate-600 flex items-center gap-1.5">
            <DoorOpen className="w-4 h-4 text-sage-700" />
            Online Doors
          </div>
          <p className="text-xs text-slate-600">
            Doors open automatically 15 min before start, or open them manually right now.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              sendAction(
                { action: "TOGGLE_DOORS", open: !doorsOpen },
                !doorsOpen ? "Online doors opened!" : "Online doors set to automatic schedule."
              )
            }
            className={`w-full py-2.5 rounded-xl text-xs font-black cursor-pointer ${
              doorsOpen
                ? "bg-emerald-700 text-white hover:bg-emerald-800"
                : "bg-sage-700 text-white hover:bg-sage-800"
            }`}
          >
            {doorsOpen ? "Doors Open Now (Tap to Close)" : "Open Online Doors Now"}
          </button>
        </div>

        {/* 2. Anti-Sharing Mode */}
        <div className="rounded-2xl bg-orange-50/50 border border-orange-200 p-4 space-y-3">
          <div className="text-xs font-black uppercase text-slate-600 flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-sage-700" />
            Anti-Sharing Mode
          </div>
          <select
            value={mode}
            disabled={busy}
            onChange={(e) =>
              sendAction(
                { action: "SET_MODE", mode: e.target.value },
                "Online check-in security mode updated!"
              )
            }
            className="w-full px-3 py-2.5 rounded-xl border border-orange-200 bg-white text-xs font-bold"
          >
            <option value="OTP_REQUIRED">OTP / Phone Verify + 1 Device Lock (Recommended)</option>
            <option value="OPEN">1-Click Check-In + 1 Device Lock</option>
          </select>
          <p className="text-[11px] text-slate-500">
            Blocks ticket links forwarded in WhatsApp groups.
          </p>
        </div>

        {/* 3. Live Attendance Secret Code (for Certificates) */}
        <div className="rounded-2xl bg-orange-50/50 border border-orange-200 p-4 space-y-3">
          <div className="text-xs font-black uppercase text-slate-600">
            Live Attendance Code (15 min)
          </div>
          {isCodeActive ? (
            <div className="space-y-2">
              <div className="rounded-xl bg-white border-2 border-sage-600 py-2 text-center font-mono text-xl font-black text-sage-900 tracking-wider">
                {attendanceCode}
              </div>
              <div className="text-[11px] text-slate-600 text-center">
                Announce this code live on your call! Valid until{" "}
                {codeExpiresAt ? new Date(codeExpiresAt).toLocaleTimeString() : ""}.
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  sendAction({ action: "CLEAR_ATTENDANCE_CODE" }, "Attendance code cleared.")
                }
                className="w-full py-2 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
              >
                End Code Early
              </button>
            </div>
          ) : (
            <>
              <p className="text-xs text-slate-600">
                Drop a live code mid-session to verify real attendance &amp; unlock certificates.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  sendAction(
                    { action: "DROP_ATTENDANCE_CODE", durationMinutes: 15 },
                    "Live attendance code is now active! Announce it to your attendees."
                  )
                }
                className="w-full py-2.5 rounded-xl bg-orange-300 hover:bg-orange-200 text-slate-950 text-xs font-black cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Drop Attendance Code
              </button>
            </>
          )}
        </div>
      </div>

      {/* Live Checked-In Lobby (Great for Zoom Waiting Room / Meet Host Approval) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-sage-700" />
            Verified Checked-In Lobby ({lobby.length})
          </h4>
          <span className="text-[11px] text-slate-500">
            Use this list to admit verified guests from your Zoom/Meet waiting room
          </span>
        </div>

        {lobby.length === 0 ? (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center text-xs text-slate-500">
            No attendees checked in yet.
          </div>
        ) : (
          <div className="max-h-60 overflow-y-auto rounded-xl border border-orange-200 divide-y divide-orange-100">
            {lobby.map((row) => (
              <div
                key={row.id}
                className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
              >
                <div>
                  <span className="font-extrabold text-slate-900">{row.holderName}</span>{" "}
                  <span className="font-mono text-slate-500">({row.referenceCode})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 px-2 py-0.5 font-bold">
                    {row.checkInGate || "Checked In"}
                  </span>
                  {row.attendanceVerifiedAt && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 text-sky-800 px-2 py-0.5 font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      Code Verified
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

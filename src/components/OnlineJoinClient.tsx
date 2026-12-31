"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Video,
} from "lucide-react";
import { downloadCertificatePdf } from "@/lib/pdf-certificate";

interface JoinData {
  ticket: {
    id: string;
    ticketNumber: number;
    referenceCode: string;
    holderName: string;
    maskedEmail: string | null;
    hasRealEmail: boolean;
    rsvpStatus: string;
    isEligibleStatus: boolean;
    checkedInAt: string | null;
    checkInGate: string | null;
    isCurrentDeviceSession: boolean;
    hasOtherActiveDevice: boolean;
    attendanceVerifiedAt: string | null;
    certificateCode: string | null;
  };
  event: {
    id: string;
    slug: string;
    title: string;
    tagline?: string | null;
    coverImageUrl?: string | null;
    accentColor: string;
    secondaryColor: string;
    startDate: string;
    endDate?: string | null;
    timezone: string;
    organizerName: string;
    onlineCheckInMode: "OPEN" | "OTP_REQUIRED" | "CODE_REQUIRED";
    hasOnlineLink: boolean;
    certificateEnabled: boolean;
    hasActiveAttendanceCode: boolean;
  };
  doorWindow: {
    state: "OPEN" | "TOO_EARLY" | "ENDED" | "CANCELLED";
    isOpen: boolean;
    opensAt?: string;
  };
}

export function OnlineJoinClient({ token }: { token: string }) {
  const [data, setData] = useState<JoinData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [busy, setBusy] = useState(false);

  const [attendanceCode, setAttendanceCode] = useState("");
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [downloadingCert, setDownloadingCert] = useState(false);

  async function loadGate() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/join/${encodeURIComponent(token)}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Invalid check-in link");
        return;
      }
      setData(json);
    } catch {
      setError("Could not reach EventsCity check-in server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Keep active device heartbeat alive every 2 minutes while on page
  useEffect(() => {
    if (!data?.ticket.isCurrentDeviceSession) return;
    const interval = setInterval(() => {
      fetch(`/api/join/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "HEARTBEAT" }),
      })
        .then((r) => {
          if (r.status === 401) loadGate();
        })
        .catch(() => {});
    }, 120_000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.ticket.isCurrentDeviceSession, token]);

  async function handleRequestOtp() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/join/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REQUEST_OTP" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not send verification code");
        return;
      }
      setOtpSent(true);
      setNotice(
        json.devOtpCode
          ? `${json.message} (Sandbox Code: ${json.devOtpCode})`
          : json.message
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckIn(forceTakeover = false) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/join/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CHECK_IN",
          otpCode: otpCode.trim() || undefined,
          forceTakeover,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Check-in failed");
        return;
      }
      setNotice("Checked in! Your private room link is now unlocked.");
      await loadGate();
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyAttendanceCode(e: React.FormEvent) {
    e.preventDefault();
    setVerifyingCode(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/join/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "VERIFY_ATTENDANCE_CODE",
          code: attendanceCode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Invalid attendance code");
        return;
      }
      setAttendanceCode("");
      setNotice(json.message || "Live attendance verified!");
      await loadGate();
    } finally {
      setVerifyingCode(false);
    }
  }

  async function handleDownloadCertificate() {
    setDownloadingCert(true);
    setError("");
    try {
      const res = await fetch(
        `/api/tickets/${encodeURIComponent(token)}/certificate`
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Certificate is not unlocked yet.");
        return;
      }
      await downloadCertificatePdf(json.certificate);
    } catch {
      setError("Failed to generate certificate PDF.");
    } finally {
      setDownloadingCert(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="flex items-center gap-2.5 text-slate-600 font-bold text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-sage-700" />
          Loading your secure check-in gate...
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-black text-slate-900">Ticket Not Found</h1>
        <p className="text-sm text-slate-600">{error || "Please check your personal link."}</p>
        <Link
          href="/events"
          className="inline-flex px-5 py-2.5 rounded-xl bg-sage-700 text-white text-sm font-bold"
        >
          Browse Events
        </Link>
      </div>
    );
  }

  const { ticket, event, doorWindow } = data;
  const needsOtp =
    event.onlineCheckInMode === "OTP_REQUIRED" && !ticket.isCurrentDeviceSession;
  const canDownloadCertificate =
    event.certificateEnabled &&
    Boolean(ticket.checkedInAt) &&
    Boolean(ticket.attendanceVerifiedAt || !event.hasActiveAttendanceCode);

  return (
    <div className="max-w-xl mx-auto px-4 py-8 space-y-6">
      {/* Header Card */}
      <div className="rounded-3xl bg-white border border-orange-200 shadow-sm overflow-hidden">
        <div className="bg-sage-700 text-white p-6 space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-300 text-slate-950 px-3 py-0.5 text-[11px] font-black uppercase">
            <ShieldCheck className="w-3.5 h-3.5" />
            Secure Online Check-In
          </div>
          <h1 className="text-2xl font-black leading-tight">{event.title}</h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-orange-100 font-semibold">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {new Date(event.startDate).toLocaleString()}
            </span>
            <span>• Hosted by {event.organizerName}</span>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Attendee Ticket Summary */}
          <div className="rounded-2xl bg-orange-50/70 border border-orange-200 p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase text-slate-500">Ticket Holder</div>
              <div className="text-base font-black text-slate-900">{ticket.holderName}</div>
              <div className="font-mono text-xs text-sage-800 font-bold">
                Ref: {ticket.referenceCode}
              </div>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-black ${
                ticket.checkedInAt
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {ticket.checkedInAt ? "Checked In" : "Not Checked In"}
            </span>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-800">
              {notice}
            </div>
          )}

          {!ticket.isEligibleStatus ? (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 text-center space-y-2">
              <div className="font-black text-amber-950">Registration Status: {ticket.rsvpStatus}</div>
              <p className="text-xs text-amber-900">
                Complete payment or wait for organizer approval before checking in online.
              </p>
            </div>
          ) : !doorWindow.isOpen ? (
            <div className="rounded-2xl bg-slate-100 border border-slate-200 p-5 text-center space-y-2">
              <Clock className="w-7 h-7 mx-auto text-sage-700" />
              <div className="font-black text-slate-900">
                {doorWindow.state === "TOO_EARLY"
                  ? "Online Check-In Opens Soon"
                  : doorWindow.state === "CANCELLED"
                  ? "Event Cancelled"
                  : "Event Session Ended"}
              </div>
              {doorWindow.opensAt && (
                <p className="text-xs text-slate-600">
                  Doors open automatically at{" "}
                  <strong>{new Date(doorWindow.opensAt).toLocaleString()}</strong> (15 min before
                  start).
                </p>
              )}
            </div>
          ) : ticket.isCurrentDeviceSession && ticket.checkedInAt ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-5 text-center space-y-3">
                <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
                <div>
                  <h2 className="text-lg font-black text-emerald-950">
                    You&apos;re Checked In!
                  </h2>
                  <p className="text-xs text-emerald-800">
                    This device is verified for your personal ticket. Tap below to enter the live
                    session.
                  </p>
                </div>

                {event.hasOnlineLink ? (
                  <a
                    href={`/api/join/${encodeURIComponent(token)}/access`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-4 px-5 rounded-2xl bg-sage-700 hover:bg-sage-800 text-white font-black text-base inline-flex items-center justify-center gap-2 shadow-md"
                  >
                    <Video className="w-5 h-5" />
                    Enter Live Online Event
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <div className="rounded-xl bg-white border border-emerald-200 p-3 text-xs font-bold text-slate-700">
                    The organizer hasn&apos;t added the live meeting link yet — check back shortly!
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Step: Verify & Check In */
            <div className="space-y-4">
              {ticket.hasOtherActiveDevice && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 p-3.5 text-xs font-semibold text-amber-950">
                  This ticket was previously checked in on another device. Verify below to transfer
                  your active session to this device.
                </div>
              )}

              {needsOtp && (
                <div className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                    <KeyRound className="w-4 h-4 text-sage-700" />
                    {ticket.hasRealEmail
                      ? "Step 1: Verify Your Identity"
                      : "Confirm Your Phone Number"}
                  </div>

                  {ticket.hasRealEmail ? (
                    <>
                      <p className="text-xs text-slate-600">
                        To prevent ticket link sharing, we&apos;ll send a quick 6-digit code to{" "}
                        <strong>{ticket.maskedEmail}</strong>.
                      </p>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleRequestOtp}
                        className="w-full py-2.5 px-4 rounded-xl bg-orange-200 hover:bg-orange-300 text-sage-950 font-black text-xs cursor-pointer disabled:opacity-60"
                      >
                        {otpSent ? "Resend 6-Digit Code" : "Send 6-Digit Code to My Email"}
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="Enter 6-digit code"
                        className="w-full px-4 py-3 rounded-xl border border-orange-300 bg-white text-center font-mono text-lg font-black tracking-widest"
                      />
                    </>
                  ) : (
                    <>
                      <p className="text-xs text-slate-600">
                        Enter the last 4 digits of the WhatsApp / phone number you registered with.
                      </p>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={10}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="Last 4 digits of your phone"
                        className="w-full px-4 py-3 rounded-xl border border-orange-300 bg-white text-center font-mono text-lg font-black tracking-widest"
                      />
                    </>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => handleCheckIn(ticket.hasOtherActiveDevice)}
                className="w-full py-4 px-5 rounded-2xl bg-sage-700 hover:bg-sage-800 text-white font-black text-base inline-flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
                Check In &amp; Unlock Online Event
              </button>
            </div>
          )}

          {/* Live Attendance Verification Code + Certificate Unlock */}
          {ticket.checkedInAt && (event.hasActiveAttendanceCode || event.certificateEnabled) && (
            <div className="pt-4 border-t border-orange-200 space-y-4">
              {!ticket.attendanceVerifiedAt && event.hasActiveAttendanceCode && (
                <form
                  onSubmit={handleVerifyAttendanceCode}
                  className="rounded-2xl bg-orange-50 border border-orange-200 p-4 space-y-3"
                >
                  <div className="text-sm font-black text-slate-900">
                    Enter Live Attendance Code
                  </div>
                  <p className="text-xs text-slate-600">
                    Enter the secret code announced by the host during the session to verify live
                    attendance{event.certificateEnabled ? " and unlock your certificate" : ""}.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={attendanceCode}
                      onChange={(e) => setAttendanceCode(e.target.value)}
                      placeholder="e.g. DLA-482"
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-orange-300 bg-white font-mono text-sm font-black uppercase"
                    />
                    <button
                      type="submit"
                      disabled={verifyingCode}
                      className="px-4 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black cursor-pointer disabled:opacity-60"
                    >
                      {verifyingCode ? "Checking..." : "Verify"}
                    </button>
                  </div>
                </form>
              )}

              {event.certificateEnabled && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-black text-emerald-950">
                    <Award className="w-5 h-5 text-emerald-700" />
                    Certificate of Attendance
                  </div>
                  {canDownloadCertificate ? (
                    <button
                      type="button"
                      disabled={downloadingCert}
                      onClick={handleDownloadCertificate}
                      className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {downloadingCert ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      Download My Verified Certificate (PDF)
                    </button>
                  ) : (
                    <p className="text-xs text-emerald-900">
                      Enter the organizer&apos;s live attendance code above to unlock your
                      certificate.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="text-center">
        <Link
          href={`/events/${event.slug}`}
          className="text-xs font-bold text-sage-800 hover:underline"
        >
          ← Back to Event Page
        </Link>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  Lock,
  Save,
  Trash2,
} from "lucide-react";
import {
  CertificateConfig,
  DEFAULT_CERTIFICATE_CONFIG,
  downloadCertificatePdf,
} from "@/lib/pdf-certificate";

export function CertificateStudioPanel({
  eventId,
  eventTitle,
  eventDate,
  organizerName,
  accentColor,
  secondaryColor,
}: {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  organizerName: string;
  accentColor: string;
  secondaryColor: string;
}) {
  const [loading, setLoading] = useState(true);
  const [hasPro, setHasPro] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [templateUrl, setTemplateUrl] = useState<string>("");
  const [config, setConfig] = useState<CertificateConfig>(DEFAULT_CERTIFICATE_CONFIG);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewName, setPreviewName] = useState("Marie-Claire Nguema");
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch(`/api/events/${eventId}/certificate`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setHasPro(Boolean(d.hasPro));
          setEnabled(Boolean(d.certificateEnabled));
          setTemplateUrl(d.certificateTemplateUrl || "");
          setConfig({
            ...DEFAULT_CERTIFICATE_CONFIG,
            ...(d.certificateConfigJson || {}),
          });
        }
      })
      .finally(() => setLoading(false));
  }, [eventId]);

  async function handleUploadTemplate(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ ok: false, text: data.error || "Upload failed" });
        return;
      }
      setTemplateUrl(data.url);
      setStatusMsg({
        ok: true,
        text: "Custom certificate design uploaded! Adjust name placement below and click Save.",
      });
    } catch {
      setStatusMsg({ ok: false, text: "Network error uploading design." });
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/events/${eventId}/certificate`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certificateEnabled: enabled,
          certificateTemplateUrl: templateUrl || null,
          certificateConfigJson: config,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ ok: false, text: data.error || "Could not save certificate settings" });
        return;
      }
      setStatusMsg({ ok: true, text: "Certificate settings saved!" });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestDownload() {
    await downloadCertificatePdf({
      attendeeName: previewName || "Sample Attendee",
      eventTitle,
      eventDate: new Date(eventDate).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
      organizerName,
      certificateCode: "CERT-SAMPLE01",
      verifyUrl: `${window.location.origin}/verify-certificate/CERT-SAMPLE01`,
      accentColor,
      secondaryColor,
      templateUrl: templateUrl || null,
      config,
    });
  }

  if (loading) {
    return (
      <div className="rounded-2xl bg-white border border-orange-200 p-8 text-center text-sm font-semibold text-slate-500">
        Loading Certificate Studio...
      </div>
    );
  }

  if (!hasPro) {
    return (
      <div className="rounded-3xl bg-white border-2 border-orange-300 p-6 sm:p-8 space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full bg-orange-100 text-sage-950 px-3.5 py-1 text-xs font-black uppercase">
          <Lock className="w-3.5 h-3.5" />
          Event Pro / Organization Pro Feature
        </div>
        <h3 className="text-2xl font-black text-slate-900">
          Upload Custom Attendance Certificates &amp; Auto-Issue to Checked-In Guests
        </h3>
        <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
          Upload your own custom certificate artwork (Canva/Photoshop PNG or JPG), position where the
          attendee&apos;s name &amp; verification QR appear, and EventsCity automatically issues
          tamper-proof PDF certificates <strong>only to attendees who actually checked in</strong>{" "}
          (physically at the gate or via verified online check-in).
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href={`/pricing?eventId=${encodeURIComponent(eventId)}`}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black"
          >
            <Award className="w-4 h-4" />
            Unlock with Event Pro (3,000 XAF) or Org Pro (10,000 XAF/mo)
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-orange-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-sage-700" />
              Attendance Certificates (Custom Design Upload)
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Upload your own certificate template or use our clean built-in design. Only verified
              checked-in attendees can download their certificate.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 cursor-pointer rounded-xl bg-orange-50 border border-orange-200 px-4 py-2.5">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="h-4 w-4 accent-sage-700"
            />
            <span className="text-sm font-extrabold text-slate-900">
              {enabled ? "Certificates Active" : "Enable Certificates"}
            </span>
          </label>
        </div>

        {statusMsg && (
          <div
            className={`rounded-xl px-4 py-3 text-sm font-bold ${
              statusMsg.ok
                ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                : "bg-rose-50 border border-rose-200 text-rose-700"
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Controls */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-orange-50/60 border border-orange-200 p-4 space-y-3">
              <div className="text-xs font-black uppercase tracking-wider text-slate-700">
                1. Certificate Background Design
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black cursor-pointer">
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImagePlus className="w-4 h-4" />
                  )}
                  {templateUrl ? "Replace Custom Design" : "Upload Custom Design (PNG/JPG)"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUploadTemplate}
                    className="hidden"
                  />
                </label>
                {templateUrl && (
                  <button
                    type="button"
                    onClick={() => setTemplateUrl("")}
                    className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Use Built-In
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Tip: Landscape A4 (1600×1131px or 2000×1414px) works best. Leave space in the middle
                for the attendee&apos;s name!
              </p>
            </div>

            <div className="rounded-2xl bg-orange-50/60 border border-orange-200 p-4 space-y-3">
              <div className="text-xs font-black uppercase tracking-wider text-slate-700">
                2. Attendee Name &amp; QR Placement
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>Name Vertical Position</span>
                  <span>{config.nameYPercent}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={85}
                  value={config.nameYPercent}
                  onChange={(e) =>
                    setConfig({ ...config, nameYPercent: Number(e.target.value) })
                  }
                  className="w-full accent-sage-700"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>Name Font Size</span>
                  <span>{config.nameFontSize}px</span>
                </div>
                <input
                  type="range"
                  min={32}
                  max={110}
                  value={config.nameFontSize}
                  onChange={(e) =>
                    setConfig({ ...config, nameFontSize: Number(e.target.value) })
                  }
                  className="w-full accent-sage-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Name Color</label>
                  <input
                    type="color"
                    value={config.nameColor}
                    onChange={(e) => setConfig({ ...config, nameColor: e.target.value })}
                    className="h-9 w-full rounded-lg border border-orange-200 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">QR Corner</label>
                  <select
                    value={config.qrPosition}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        qrPosition: e.target.value as CertificateConfig["qrPosition"],
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-orange-200 bg-white text-xs font-bold"
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-right">Top Right</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs font-bold text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.showDate}
                    onChange={(e) => setConfig({ ...config, showDate: e.target.checked })}
                  />
                  Show Date &amp; ID
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.showQr}
                    onChange={(e) => setConfig({ ...config, showQr: e.target.checked })}
                  />
                  Show Verification QR
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="flex-1 py-3 px-4 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Certificate Setup
              </button>
              <button
                type="button"
                onClick={handleTestDownload}
                className="py-3 px-4 rounded-xl bg-orange-100 hover:bg-orange-200 text-sage-950 text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Test PDF
              </button>
            </div>
          </div>

          {/* Live Preview */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-600">
                Live Certificate Preview
              </span>
              <input
                type="text"
                value={previewName}
                onChange={(e) => setPreviewName(e.target.value)}
                placeholder="Sample name..."
                className="px-3 py-1 rounded-lg border border-orange-200 bg-orange-50/40 text-xs font-bold text-slate-800 w-48"
              />
            </div>

            <div className="relative w-full aspect-[1600/1131] rounded-2xl overflow-hidden border-2 border-orange-200 bg-white shadow-inner">
              {templateUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={templateUrl}
                  alt="Custom Certificate Design"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div
                  className="w-full h-full flex flex-col justify-between p-6 sm:p-8 text-center"
                  style={{
                    backgroundColor: "#fffaf5",
                    border: `10px solid ${accentColor}`,
                  }}
                >
                  <div className="space-y-1">
                    <div
                      className="text-xs sm:text-sm font-black uppercase tracking-widest"
                      style={{ color: accentColor }}
                    >
                      Certificate of Participation
                    </div>
                    <div className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase">
                      This is to certify that
                    </div>
                  </div>
                  <div className="space-y-1 pb-6">
                    <div className="text-xs text-slate-500">attended</div>
                    <div className="text-sm sm:text-lg font-black text-slate-900">{eventTitle}</div>
                  </div>
                  <div className="text-left text-xs font-extrabold text-slate-800">
                    {organizerName}
                  </div>
                </div>
              )}

              {/* Attendee Name Live Overlay */}
              <div
                style={{
                  top: `${config.nameYPercent}%`,
                  left: `${config.nameXPercent}%`,
                  color: config.nameColor,
                  fontSize: `clamp(14px, ${Math.round(config.nameFontSize / 3)}px, 34px)`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 font-serif font-extrabold whitespace-nowrap text-center px-4"
              >
                {previewName || "Attendee Name"}
              </div>

              {config.showDate && (
                <div
                  style={{
                    top: `${config.dateYPercent}%`,
                    color: config.dateColor,
                  }}
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] sm:text-xs font-bold whitespace-nowrap"
                >
                  {new Date(eventDate).toLocaleDateString()} • ID: CERT-SAMPLE01
                </div>
              )}

              {config.showQr && (
                <div
                  className={`pointer-events-none absolute bg-white border border-slate-300 rounded p-1 text-[8px] font-mono font-bold text-slate-700 text-center ${
                    config.qrPosition === "bottom-left"
                      ? "bottom-3 left-3"
                      : config.qrPosition === "top-right"
                      ? "top-3 right-3"
                      : "bottom-3 right-3"
                  }`}
                >
                  <div className="h-10 w-10 bg-slate-900/10 flex items-center justify-center">
                    QR
                  </div>
                  <div>VERIFY</div>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
              Every issued certificate includes a scannable QR code linking to{" "}
              <span className="font-mono font-bold">/verify-certificate/[code]</span>.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

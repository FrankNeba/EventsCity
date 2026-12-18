"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  Move,
  Save,
  UserCheck,
} from "lucide-react";
import {
  BRIGHT_SOLID_PALETTE,
  GRADIENT_PRESETS,
  IWillBeThereTemplate,
} from "@/lib/design-schema";

export function CampaignDesigner({
  campaignId,
  eventTitle,
  initialTemplate,
  onSaved,
}: {
  campaignId: string;
  eventTitle: string;
  initialTemplate: IWillBeThereTemplate;
  onSaved?: (tpl: IWillBeThereTemplate) => void;
}) {
  const [tpl, setTpl] = useState<IWillBeThereTemplate>(initialTemplate);
  const [selectedSlot, setSelectedSlot] = useState<"photo" | "name">("photo");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [grad1, setGrad1] = useState("#06B6D4");
  const [grad2, setGrad2] = useState("#2563EB");

  const scale = 0.36; // 1080x1350 -> 389x486 preview
  const dragRef = useRef<{
    slot: "photo" | "name";
    mode: "move" | "resize";
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  useEffect(() => {
    function onMove(e: PointerEvent) {
      const st = dragRef.current;
      if (!st) return;
      const dx = (e.clientX - st.startX) / scale;
      const dy = (e.clientY - st.startY) / scale;

      if (st.slot === "photo") {
        if (st.mode === "move") {
          setTpl((prev) => ({
            ...prev,
            photoSlot: {
              ...prev.photoSlot,
              x: Math.round(st.origX + dx),
              y: Math.round(st.origY + dy),
            },
          }));
        } else {
          setTpl((prev) => ({
            ...prev,
            photoSlot: {
              ...prev.photoSlot,
              width: Math.max(100, Math.round(st.origW + dx)),
              height: Math.max(100, Math.round(st.origH + dy)),
            },
          }));
        }
      } else {
        if (st.mode === "move") {
          setTpl((prev) => ({
            ...prev,
            nameSlot: {
              ...prev.nameSlot,
              x: Math.round(st.origX + dx),
              y: Math.round(st.origY + dy),
            },
          }));
        } else {
          setTpl((prev) => ({
            ...prev,
            nameSlot: {
              ...prev.nameSlot,
              width: Math.max(180, Math.round(st.origW + dx)),
              height: Math.max(50, Math.round(st.origH + dy)),
            },
          }));
        }
      }
    }

    function onUp() {
      dragRef.current = null;
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  async function saveTemplateToServer(nextTpl: IWillBeThereTemplate) {
    setSaving(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headline: nextTpl.headlineText || "I WILL BE THERE",
          templateDesignJson: nextTpl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onSaved?.(nextTpl);
        return true;
      } else {
        setMsg(data.error || "Failed to save template.");
        return false;
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadDesign(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (res.ok && data.url) {
        const nextTpl: IWillBeThereTemplate = {
          ...tpl,
          readyMadeImageUrl: data.url,
          showEventFooter: false,
        };
        setTpl(nextTpl);
        const ok = await saveTemplateToServer(nextTpl);
        if (ok) {
          setMsg("Ready-made design uploaded & saved! Drag the Photo Box & Name Box into position, then click Save Template.");
        }
      } else {
        setMsg(data.error || "Upload failed.");
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    setMsg("");
    const ok = await saveTemplateToServer(tpl);
    if (ok) {
      setMsg("I Will Be There template saved! Participants will only upload & crop their photo.");
    }
  }

  return (
    <div className="rounded-2xl bg-white border-2 border-orange-200 p-6 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-slate-900">
            Design &ldquo;I Will Be There&rdquo; Template (Creator Only)
          </h3>
          <p className="text-xs text-slate-600">
            Upload your ready-made design or pick a solid/gradient background, then drag &amp; resize
            where participants&apos; photos and names will appear.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black shadow-sm cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Template
        </button>
      </div>

      {msg && (
        <div className="rounded-xl bg-sage-50 border border-sage-200 px-4 py-2.5 text-xs font-bold text-sage-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-sage-600" />
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls */}
        <div className="lg:col-span-6 space-y-5">
          {/* Step 1: Ready-made design OR Solid/Gradient background */}
          <div className="rounded-xl bg-orange-50 border border-orange-200 p-4 space-y-3">
            <div className="text-xs font-black uppercase tracking-wider text-slate-700">
              1. Background or Ready-Made Design
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-300 hover:bg-orange-400 text-slate-950 text-xs font-black cursor-pointer">
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ImagePlus className="w-4 h-4" />
                )}
                {tpl.readyMadeImageUrl ? "Replace Ready-Made Design" : "Upload Ready-Made Design"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadDesign}
                  className="hidden"
                />
              </label>

              {tpl.readyMadeImageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setTpl((p) => ({
                      ...p,
                      readyMadeImageUrl: undefined,
                      showEventFooter: true,
                    }))
                  }
                  className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
                >
                  Remove Image
                </button>
              )}
            </div>

            {!tpl.readyMadeImageUrl && (
              <div className="space-y-3 pt-2">
                <div className="text-[11px] font-bold text-slate-600">
                  Solid Colors &amp; Gradient Presets
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {BRIGHT_SOLID_PALETTE.slice(0, 6).map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        setTpl((p) => ({ ...p, backgroundColor: hex, backgroundGradient: undefined }))
                      }
                      className="h-8 rounded-lg border border-slate-300 cursor-pointer"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  {GRADIENT_PRESETS.slice(0, 6).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      title={g.name}
                      onClick={() => setTpl((p) => ({ ...p, backgroundGradient: g.css }))}
                      className="h-8 rounded-lg border border-slate-300 cursor-pointer"
                      style={{ background: g.css }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <span>Custom Gradient:</span>
                  <input
                    type="color"
                    value={grad1}
                    onChange={(e) => {
                      setGrad1(e.target.value);
                      setTpl((p) => ({
                        ...p,
                        backgroundGradient: `linear-gradient(135deg, ${e.target.value} 0%, ${grad2} 100%)`,
                      }));
                    }}
                    className="h-7 w-7 rounded border cursor-pointer"
                  />
                  <input
                    type="color"
                    value={grad2}
                    onChange={(e) => {
                      setGrad2(e.target.value);
                      setTpl((p) => ({
                        ...p,
                        backgroundGradient: `linear-gradient(135deg, ${grad1} 0%, ${e.target.value} 100%)`,
                      }));
                    }}
                    className="h-7 w-7 rounded border cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Photo Slot Controls */}
          <div
            onClick={() => setSelectedSlot("photo")}
            className={`rounded-xl border p-4 space-y-3 cursor-pointer ${
              selectedSlot === "photo"
                ? "border-sage-700 bg-orange-50/70"
                : "border-orange-200 bg-white"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5 text-sage-700" />
                2. Participant Photo Slot
              </span>
              <div className="flex gap-1.5">
                {[
                  { label: "Circle", r: 999 },
                  { label: "Rounded", r: 32 },
                  { label: "Square", r: 0 },
                ].map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() =>
                      setTpl((p) => ({ ...p, photoSlot: { ...p.photoSlot, borderRadius: s.r } }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-white border border-orange-200 text-[11px] font-bold hover:bg-orange-100 cursor-pointer"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="font-bold text-slate-600">
                Radius
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={tpl.photoSlot.borderRadius}
                  onChange={(e) =>
                    setTpl((p) => ({
                      ...p,
                      photoSlot: { ...p.photoSlot, borderRadius: Number(e.target.value) || 0 },
                    }))
                  }
                  className="mt-1 w-full px-2 py-1.5 rounded-lg border border-orange-200 bg-white"
                />
              </label>
              <label className="font-bold text-slate-600">
                Border Width
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={tpl.photoSlot.borderWidth}
                  onChange={(e) =>
                    setTpl((p) => ({
                      ...p,
                      photoSlot: { ...p.photoSlot, borderWidth: Number(e.target.value) || 0 },
                    }))
                  }
                  className="mt-1 w-full px-2 py-1.5 rounded-lg border border-orange-200 bg-white"
                />
              </label>
              <label className="font-bold text-slate-600">
                Border Color
                <input
                  type="color"
                  value={tpl.photoSlot.borderColor}
                  onChange={(e) =>
                    setTpl((p) => ({
                      ...p,
                      photoSlot: { ...p.photoSlot, borderColor: e.target.value },
                    }))
                  }
                  className="mt-1 h-8 w-full rounded-lg border border-orange-200 bg-white cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Step 3: Name Slot Controls */}
          <div
            onClick={() => setSelectedSlot("name")}
            className={`rounded-xl border p-4 space-y-3 cursor-pointer ${
              selectedSlot === "name"
                ? "border-sage-700 bg-orange-50/70"
                : "border-orange-200 bg-white"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                3. Participant Name Slot
              </span>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tpl.nameSlot.enabled}
                  onChange={(e) =>
                    setTpl((p) => ({
                      ...p,
                      nameSlot: { ...p.nameSlot, enabled: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-sage-600"
                />
                Show Name
              </label>
            </div>

            {tpl.nameSlot.enabled && (
              <div className="grid grid-cols-3 gap-2 text-xs">
                <label className="font-bold text-slate-600">
                  Font Size
                  <input
                    type="number"
                    min={18}
                    max={120}
                    value={tpl.nameSlot.fontSize}
                    onChange={(e) =>
                      setTpl((p) => ({
                        ...p,
                        nameSlot: { ...p.nameSlot, fontSize: Number(e.target.value) || 44 },
                      }))
                    }
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-orange-200 bg-white"
                  />
                </label>
                <label className="font-bold text-slate-600">
                  Text Color
                  <input
                    type="color"
                    value={tpl.nameSlot.color}
                    onChange={(e) =>
                      setTpl((p) => ({
                        ...p,
                        nameSlot: { ...p.nameSlot, color: e.target.value },
                      }))
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-orange-200 bg-white cursor-pointer"
                  />
                </label>
                <label className="font-bold text-slate-600">
                  Pill Bg
                  <div className="mt-1 flex items-center gap-1">
                    <input
                      type="color"
                      value={
                        tpl.nameSlot.backgroundColor === "transparent"
                          ? "#0F172A"
                          : tpl.nameSlot.backgroundColor
                      }
                      onChange={(e) =>
                        setTpl((p) => ({
                          ...p,
                          nameSlot: { ...p.nameSlot, backgroundColor: e.target.value },
                        }))
                      }
                      className="h-8 w-full rounded-lg border border-orange-200 bg-white cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setTpl((p) => ({
                          ...p,
                          nameSlot: { ...p.nameSlot, backgroundColor: "transparent" },
                        }))
                      }
                      className="px-1.5 py-1 rounded bg-slate-100 text-[10px] font-bold cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Interactive Visual Slot Positioner */}
        <div className="lg:col-span-6 flex flex-col items-center">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Drag &amp; Resize Photo / Name Slots on Design
          </div>
          <div
            style={{
              width: Math.round(tpl.width * scale),
              height: Math.round(tpl.height * scale),
            }}
            className="relative rounded-2xl overflow-hidden shadow-xl border border-orange-200"
          >
            <div
              style={{
                width: tpl.width,
                height: tpl.height,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                background: tpl.backgroundGradient || tpl.backgroundColor,
              }}
              className="relative select-none overflow-hidden"
            >
              {tpl.readyMadeImageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={tpl.readyMadeImageUrl}
                  alt="Ready-made campaign template"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <>
                  <div className="pointer-events-none absolute top-16 left-16 right-16 flex justify-between items-center">
                    <span className="rounded-full bg-orange-300 text-slate-950 px-8 py-3 text-2xl font-black uppercase tracking-wider">
                      {tpl.headlineText || "I WILL BE THERE"}
                    </span>
                  </div>
                  {tpl.showEventFooter && (
                    <div className="pointer-events-none absolute bottom-16 left-16 right-16 rounded-3xl bg-slate-950/80 border-2 border-white/25 p-8 text-white">
                      <div className="text-4xl font-black truncate">{eventTitle}</div>
                    </div>
                  )}
                </>
              )}

              {/* Draggable & Resizable Photo Slot */}
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedSlot("photo");
                  dragRef.current = {
                    slot: "photo",
                    mode: "move",
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: tpl.photoSlot.x,
                    origY: tpl.photoSlot.y,
                    origW: tpl.photoSlot.width,
                    origH: tpl.photoSlot.height,
                  };
                }}
                style={{
                  position: "absolute",
                  left: tpl.photoSlot.x,
                  top: tpl.photoSlot.y,
                  width: tpl.photoSlot.width,
                  height: tpl.photoSlot.height,
                  borderRadius: tpl.photoSlot.borderRadius,
                  border: `${tpl.photoSlot.borderWidth}px solid ${tpl.photoSlot.borderColor}`,
                  backgroundColor: "rgba(15, 23, 42, 0.45)",
                }}
                className={`flex flex-col items-center justify-center text-white cursor-move ${
                  selectedSlot === "photo" ? "ring-8 ring-orange-400" : ""
                }`}
              >
                <UserCheck className="w-24 h-24 opacity-85" />
                <span className="mt-3 text-2xl font-black uppercase tracking-wider">
                  User Photo Slot
                </span>

                {/* Resize handle */}
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedSlot("photo");
                    dragRef.current = {
                      slot: "photo",
                      mode: "resize",
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: tpl.photoSlot.x,
                      origY: tpl.photoSlot.y,
                      origW: tpl.photoSlot.width,
                      origH: tpl.photoSlot.height,
                    };
                  }}
                  className="absolute -bottom-5 -right-5 h-12 w-12 rounded-full bg-orange-300 border-4 border-slate-900 cursor-nwse-resize"
                />
              </div>

              {/* Draggable & Resizable Name Slot */}
              {tpl.nameSlot.enabled && (
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedSlot("name");
                    dragRef.current = {
                      slot: "name",
                      mode: "move",
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: tpl.nameSlot.x,
                      origY: tpl.nameSlot.y,
                      origW: tpl.nameSlot.width,
                      origH: tpl.nameSlot.height,
                    };
                  }}
                  style={{
                    position: "absolute",
                    left: tpl.nameSlot.x,
                    top: tpl.nameSlot.y,
                    width: tpl.nameSlot.width,
                    height: tpl.nameSlot.height,
                    fontSize: tpl.nameSlot.fontSize,
                    color: tpl.nameSlot.color,
                    backgroundColor: tpl.nameSlot.backgroundColor,
                    borderRadius: tpl.nameSlot.borderRadius,
                    textAlign: tpl.nameSlot.align,
                  }}
                  className={`flex items-center justify-center font-black px-6 cursor-move ${
                    selectedSlot === "name" ? "ring-8 ring-orange-400" : "ring-2 ring-white/50"
                  }`}
                >
                  Participant Name
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedSlot("name");
                      dragRef.current = {
                        slot: "name",
                        mode: "resize",
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: tpl.nameSlot.x,
                        origY: tpl.nameSlot.y,
                        origW: tpl.nameSlot.width,
                        origH: tpl.nameSlot.height,
                      };
                    }}
                    className="absolute -bottom-4 -right-4 h-10 w-10 rounded-full bg-orange-300 border-4 border-slate-900 cursor-nwse-resize"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

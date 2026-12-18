"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlignCenterHorizontal,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Maximize2,
  Minus,
  Move,
  Plus,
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

  // Responsive canvas sizing so ANY aspect ratio (portrait 9:16, square, landscape) fits cleanly on mobile with zero overflow
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const readyImgRef = useRef<HTMLImageElement>(null);
  const [availableWidth, setAvailableWidth] = useState(320);

  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setAvailableWidth(Math.max(240, Math.min(Math.floor(w), 420)));
      }
    };

    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Sync natural dimensions if ready-made image was already loaded from cache before onLoad attached
  useEffect(() => {
    const img = readyImgRef.current;
    if (
      tpl.readyMadeImageUrl &&
      img &&
      img.complete &&
      img.naturalWidth > 0 &&
      img.naturalHeight > 0 &&
      (img.naturalWidth !== tpl.width || img.naturalHeight !== tpl.height)
    ) {
      setTpl((prev) => ({
        ...prev,
        width: img.naturalWidth,
        height: img.naturalHeight,
      }));
    }
  }, [tpl.readyMadeImageUrl, tpl.width, tpl.height]);

  const maxPreviewHeight = 500;
  const scale = Math.min(availableWidth / tpl.width, maxPreviewHeight / tpl.height);
  const previewWidth = Math.round(tpl.width * scale);
  const previewHeight = Math.round(tpl.height * scale);
  const baseUnit = Math.min(tpl.width, tpl.height);
  const handleSize = Math.max(48, Math.round(baseUnit * 0.095));
  const scaleRef = useRef(scale);
  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  const dragRef = useRef<{
    pointerId: number;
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
      if (!st || e.pointerId !== st.pointerId) return;
      e.preventDefault();
      const s = scaleRef.current || 0.3;
      const dx = (e.clientX - st.startX) / s;
      const dy = (e.clientY - st.startY) / s;

      if (st.slot === "photo") {
        if (st.mode === "move") {
          setTpl((prev) => ({
            ...prev,
            photoSlot: {
              ...prev.photoSlot,
              x: Math.max(-40, Math.min(prev.width - 80, Math.round(st.origX + dx))),
              y: Math.max(-40, Math.min(prev.height - 80, Math.round(st.origY + dy))),
            },
          }));
        } else {
          setTpl((prev) => ({
            ...prev,
            photoSlot: {
              ...prev.photoSlot,
              width: Math.max(120, Math.min(prev.width, Math.round(st.origW + dx))),
              height: Math.max(120, Math.min(prev.height, Math.round(st.origH + dy))),
            },
          }));
        }
      } else {
        if (st.mode === "move") {
          setTpl((prev) => ({
            ...prev,
            nameSlot: {
              ...prev.nameSlot,
              x: Math.max(-40, Math.min(prev.width - 80, Math.round(st.origX + dx))),
              y: Math.max(-40, Math.min(prev.height - 50, Math.round(st.origY + dy))),
            },
          }));
        } else {
          setTpl((prev) => ({
            ...prev,
            nameSlot: {
              ...prev.nameSlot,
              width: Math.max(180, Math.min(prev.width, Math.round(st.origW + dx))),
              height: Math.max(60, Math.min(400, Math.round(st.origH + dy))),
            },
          }));
        }
      }
    }

    function onUp(e: PointerEvent) {
      if (dragRef.current && e.pointerId === dragRef.current.pointerId) {
        dragRef.current = null;
      }
    }

    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  function beginDrag(
    e: React.PointerEvent<HTMLDivElement>,
    slot: "photo" | "name",
    mode: "move" | "resize"
  ) {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    setSelectedSlot(slot);
    const target = slot === "photo" ? tpl.photoSlot : tpl.nameSlot;
    dragRef.current = {
      pointerId: e.pointerId,
      slot,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: target.x,
      origY: target.y,
      origW: target.width,
      origH: target.height,
    };
  }

  function nudgeSelected(dx: number, dy: number) {
    if (selectedSlot === "photo") {
      setTpl((p) => ({
        ...p,
        photoSlot: {
          ...p.photoSlot,
          x: Math.max(-40, Math.min(p.width - 80, p.photoSlot.x + dx)),
          y: Math.max(-40, Math.min(p.height - 80, p.photoSlot.y + dy)),
        },
      }));
    } else {
      setTpl((p) => ({
        ...p,
        nameSlot: {
          ...p.nameSlot,
          x: Math.max(-40, Math.min(p.width - 80, p.nameSlot.x + dx)),
          y: Math.max(-40, Math.min(p.height - 50, p.nameSlot.y + dy)),
        },
      }));
    }
  }

  function resizeSelected(dw: number, dh: number) {
    if (selectedSlot === "photo") {
      setTpl((p) => ({
        ...p,
        photoSlot: {
          ...p.photoSlot,
          width: Math.max(120, Math.min(p.width, p.photoSlot.width + dw)),
          height: Math.max(120, Math.min(p.height, p.photoSlot.height + dh)),
        },
      }));
    } else {
      setTpl((p) => ({
        ...p,
        nameSlot: {
          ...p.nameSlot,
          width: Math.max(180, Math.min(p.width, p.nameSlot.width + dw)),
          height: Math.max(60, Math.min(400, p.nameSlot.height + dh)),
        },
      }));
    }
  }

  function centerSelectedX() {
    if (selectedSlot === "photo") {
      setTpl((p) => ({
        ...p,
        photoSlot: {
          ...p.photoSlot,
          x: Math.round((p.width - p.photoSlot.width) / 2),
        },
      }));
    } else {
      setTpl((p) => ({
        ...p,
        nameSlot: {
          ...p.nameSlot,
          x: Math.round((p.width - p.nameSlot.width) / 2),
        },
      }));
    }
  }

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

  function readImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
    return new Promise((resolve) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        URL.revokeObjectURL(objectUrl);
        resolve(w > 0 && h > 0 ? { width: w, height: h } : null);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      };
      img.src = objectUrl;
    });
  }

  async function handleUploadDesign(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg("");
    try {
      const [dims, uploadRes] = await Promise.all([
        readImageDimensions(file),
        (async () => {
          const formData = new FormData();
          formData.append("file", file);
          return fetch("/api/upload", { method: "POST", body: formData });
        })(),
      ]);
      const data = await uploadRes.json();
      if (uploadRes.ok && data.url) {
        const nextW = dims?.width || tpl.width;
        const nextH = dims?.height || tpl.height;
        const minSide = Math.min(nextW, nextH);
        const photoSize = Math.max(120, Math.round(minSide * 0.42));
        const nameW = Math.max(180, Math.round(nextW * 0.68));
        const nameH = Math.max(60, Math.round(minSide * 0.1));
        const nameFont = Math.max(22, Math.round(minSide * 0.048));

        const nextTpl: IWillBeThereTemplate = {
          ...tpl,
          width: nextW,
          height: nextH,
          readyMadeImageUrl: data.url,
          showEventFooter: false,
          photoSlot: {
            ...tpl.photoSlot,
            width: photoSize,
            height: photoSize,
            x: Math.round((nextW - photoSize) / 2),
            y: Math.round(nextH * 0.22),
            borderRadius:
              tpl.photoSlot.borderRadius >= 200
                ? Math.round(photoSize / 2)
                : tpl.photoSlot.borderRadius,
          },
          nameSlot: {
            ...tpl.nameSlot,
            width: nameW,
            height: nameH,
            x: Math.round((nextW - nameW) / 2),
            y: Math.min(nextH - nameH - 20, Math.round(nextH * 0.22) + photoSize + Math.round(minSide * 0.04)),
            fontSize: nameFont,
          },
        };
        setTpl(nextTpl);
        const ok = await saveTemplateToServer(nextTpl);
        if (ok) {
          setMsg(
            `Ready-made design uploaded at original size (${nextW}×${nextH}px — zero cropping)! Drag the Photo & Name slots into position, then tap Save Template.`
          );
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
    <div className="rounded-2xl bg-white border-2 border-orange-200 p-3 sm:p-6 shadow-sm space-y-3 sm:space-y-5 overflow-hidden">
      {/* Compact Header Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-lg font-black text-slate-900 truncate">
            Design Template
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-600 hidden sm:block">
            Drag &amp; resize the Photo and Name slots directly on the design, or use the quick
            adjust buttons below.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black shadow-sm cursor-pointer disabled:opacity-60 shrink-0"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Save Template
        </button>
      </div>

      {msg && (
        <div className="rounded-xl bg-sage-50 border border-sage-200 px-3.5 py-2.5 text-xs font-bold text-sage-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-sage-600 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {/* Design Canvas FIRST on Mobile (order-1 lg:order-2), Controls BELOW on Mobile (order-2 lg:order-1) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Interactive Visual Slot Positioner */}
        <div
          ref={stageContainerRef}
          className="order-1 lg:order-2 lg:col-span-6 w-full min-w-0 flex flex-col items-center space-y-3"
        >
          <div className="w-full max-w-[400px] flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600">
            <span className="uppercase tracking-wider text-sage-900 font-black">
              Tap &amp; Drag Slots Directly
            </span>
            <div className="inline-flex items-center gap-1 rounded-lg bg-orange-50 border border-orange-200 p-0.5">
              <button
                type="button"
                onClick={() => setSelectedSlot("photo")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-black cursor-pointer transition-colors ${
                  selectedSlot === "photo"
                    ? "bg-sage-700 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Photo
              </button>
              {tpl.nameSlot.enabled && (
                <button
                  type="button"
                  onClick={() => setSelectedSlot("name")}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-black cursor-pointer transition-colors ${
                    selectedSlot === "name"
                      ? "bg-sage-700 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Name
                </button>
              )}
            </div>
          </div>

          {/* Responsive, touch-locked canvas stage */}
          <div
            style={{
              width: previewWidth,
              height: previewHeight,
              touchAction: "none",
            }}
            className="relative rounded-2xl overflow-hidden shadow-xl border-2 border-orange-200 touch-none select-none"
          >
            <div
              style={{
                width: tpl.width,
                height: tpl.height,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                background: tpl.readyMadeImageUrl
                  ? "#f1f5f9"
                  : tpl.backgroundGradient || tpl.backgroundColor,
                touchAction: "none",
              }}
              className="relative select-none overflow-hidden touch-none"
            >
              {tpl.readyMadeImageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  ref={readyImgRef}
                  src={tpl.readyMadeImageUrl}
                  alt="Ready-made campaign template"
                  draggable={false}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (
                      img.naturalWidth > 0 &&
                      img.naturalHeight > 0 &&
                      (img.naturalWidth !== tpl.width || img.naturalHeight !== tpl.height)
                    ) {
                      setTpl((prev) => ({
                        ...prev,
                        width: img.naturalWidth,
                        height: img.naturalHeight,
                      }));
                    }
                  }}
                  className="pointer-events-none absolute inset-0 w-full h-full object-contain"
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
                onPointerDown={(e) => beginDrag(e, "photo", "move")}
                style={{
                  position: "absolute",
                  left: tpl.photoSlot.x,
                  top: tpl.photoSlot.y,
                  width: tpl.photoSlot.width,
                  height: tpl.photoSlot.height,
                  borderRadius: tpl.photoSlot.borderRadius,
                  border: `${tpl.photoSlot.borderWidth}px solid ${tpl.photoSlot.borderColor}`,
                  backgroundColor: "rgba(15, 23, 42, 0.45)",
                  touchAction: "none",
                }}
                className={`flex flex-col items-center justify-center text-white cursor-move touch-none ${
                  selectedSlot === "photo" ? "ring-8 ring-orange-400" : ""
                }`}
              >
                <UserCheck className="w-24 h-24 opacity-85 pointer-events-none" />
                <span className="mt-3 text-2xl font-black uppercase tracking-wider pointer-events-none text-center px-4">
                  Drag Photo Slot
                </span>

                {/* Large Touch-Friendly Resize Handle */}
                <div
                  onPointerDown={(e) => beginDrag(e, "photo", "resize")}
                  style={{
                    touchAction: "none",
                    width: handleSize,
                    height: handleSize,
                    right: -Math.round(handleSize * 0.35),
                    bottom: -Math.round(handleSize * 0.35),
                  }}
                  aria-label="Resize photo slot"
                  className="absolute rounded-full bg-orange-300 border-[5px] border-slate-900 shadow-lg flex items-center justify-center text-slate-950 cursor-nwse-resize touch-none"
                >
                  <Maximize2
                    style={{
                      width: Math.round(handleSize * 0.45),
                      height: Math.round(handleSize * 0.45),
                    }}
                    className="pointer-events-none"
                  />
                </div>
              </div>

              {/* Draggable & Resizable Name Slot */}
              {tpl.nameSlot.enabled && (
                <div
                  onPointerDown={(e) => beginDrag(e, "name", "move")}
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
                    touchAction: "none",
                  }}
                  className={`flex items-center justify-center font-black px-6 cursor-move touch-none ${
                    selectedSlot === "name" ? "ring-8 ring-orange-400" : "ring-2 ring-white/50"
                  }`}
                >
                  <span className="pointer-events-none truncate">Participant Name</span>
                  {/* Large Touch-Friendly Resize Handle */}
                  <div
                    onPointerDown={(e) => beginDrag(e, "name", "resize")}
                    style={{
                      touchAction: "none",
                      width: Math.round(handleSize * 0.85),
                      height: Math.round(handleSize * 0.85),
                      right: -Math.round(handleSize * 0.3),
                      bottom: -Math.round(handleSize * 0.3),
                    }}
                    aria-label="Resize name slot"
                    className="absolute rounded-full bg-orange-300 border-[5px] border-slate-900 shadow-lg flex items-center justify-center text-slate-950 cursor-nwse-resize touch-none"
                  >
                    <Maximize2
                      style={{
                        width: Math.round(handleSize * 0.38),
                        height: Math.round(handleSize * 0.38),
                      }}
                      className="pointer-events-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mobile-Friendly Quick Position & Size Adjustment Pad */}
          <div className="w-full max-w-[400px] rounded-xl bg-orange-50/80 border border-orange-200 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-black text-slate-700">
              <span className="uppercase tracking-wider">
                Adjust {selectedSlot === "photo" ? "Photo Slot" : "Name Slot"}
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                {selectedSlot === "photo"
                  ? `${tpl.photoSlot.width}×${tpl.photoSlot.height}px`
                  : `${tpl.nameSlot.width}×${tpl.nameSlot.height}px`}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Position Nudge Buttons */}
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => nudgeSelected(-24, 0)}
                  aria-label="Move left"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-white border border-orange-200 text-slate-800 active:bg-orange-100 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => nudgeSelected(0, -24)}
                  aria-label="Move up"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-white border border-orange-200 text-slate-800 active:bg-orange-100 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => nudgeSelected(0, 24)}
                  aria-label="Move down"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-white border border-orange-200 text-slate-800 active:bg-orange-100 cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => nudgeSelected(24, 0)}
                  aria-label="Move right"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-white border border-orange-200 text-slate-800 active:bg-orange-100 cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={centerSelectedX}
                  title="Center horizontally"
                  aria-label="Center horizontally"
                  className="h-9 px-2.5 inline-flex items-center gap-1 rounded-lg bg-white border border-orange-200 text-[11px] font-bold text-slate-800 active:bg-orange-100 cursor-pointer"
                >
                  <AlignCenterHorizontal className="w-3.5 h-3.5 text-sage-700" />
                  Center
                </button>
              </div>

              {/* Size Buttons */}
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    selectedSlot === "photo"
                      ? resizeSelected(-30, -30)
                      : resizeSelected(-40, -10)
                  }
                  aria-label="Decrease size"
                  className="h-9 px-2.5 inline-flex items-center gap-1 rounded-lg bg-white border border-orange-200 text-[11px] font-bold text-slate-800 active:bg-orange-100 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" /> Size
                </button>
                <button
                  type="button"
                  onClick={() =>
                    selectedSlot === "photo"
                      ? resizeSelected(30, 30)
                      : resizeSelected(40, 10)
                  }
                  aria-label="Increase size"
                  className="h-9 px-2.5 inline-flex items-center gap-1 rounded-lg bg-sage-700 text-white text-[11px] font-bold active:bg-sage-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Size
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Controls Panel */}
        <div className="order-2 lg:order-1 lg:col-span-6 min-w-0 space-y-4 sm:space-y-5">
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
                      width: 1080,
                      height: 1350,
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
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700">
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
                    className="h-8 w-8 rounded border cursor-pointer"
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
                    className="h-8 w-8 rounded border cursor-pointer"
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5 text-sage-700" />
                2. Participant Photo Slot
              </span>
              <div className="flex flex-wrap gap-1.5">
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
              <label className="font-bold text-slate-600 min-w-0">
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
              <label className="font-bold text-slate-600 min-w-0">
                Border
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
              <label className="font-bold text-slate-600 min-w-0">
                Color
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
            <div className="flex flex-wrap items-center justify-between gap-2">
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
                <label className="font-bold text-slate-600 min-w-0">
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
                <label className="font-bold text-slate-600 min-w-0">
                  Text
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
                <label className="font-bold text-slate-600 min-w-0">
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
                      className="px-1.5 py-1 rounded bg-slate-100 text-[10px] font-bold cursor-pointer shrink-0"
                    >
                      Clear
                    </button>
                  </div>
                </label>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

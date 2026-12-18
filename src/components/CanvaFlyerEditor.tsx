"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { toPng } from "html-to-image";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Award,
  Bold,
  Briefcase,
  Calendar,
  Camera,
  Circle,
  Clock,
  Coffee,
  Compass,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flame,
  Globe,
  GraduationCap,
  Headphones,
  HeartHandshake,
  ImagePlus,
  Italic,
  Layers,
  LayoutTemplate,
  Loader2,
  Lock,
  MapPin,
  Megaphone,
  Mic,
  Minus,
  Music,
  Palette,
  Plus,
  QrCode,
  Redo2,
  RotateCw,
  Shapes,
  ShieldCheck,
  Square,
  Ticket,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Users,
  Utensils,
  Video,
  Volume2,
  Zap,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ASPECT_RATIOS,
  BRIGHT_SOLID_PALETTE,
  DesignElement,
  FLYER_TEMPLATE_PRESETS,
  FlyerDesignDocument,
  GRADIENT_PRESETS,
  TemplateEventInfo,
  buildTemplateDesign,
} from "@/lib/design-schema";

type ToolTab = "templates" | "text" | "elements" | "uploads" | "background" | "layers";

const FONT_FAMILIES = [
  { id: "sans", label: "Geist Sans", css: "var(--font-geist-sans), system-ui, sans-serif" },
  { id: "mono", label: "Geist Mono", css: "var(--font-geist-mono), monospace" },
  { id: "serif", label: "Editorial Serif", css: "Georgia, Cambria, serif" },
  { id: "impact", label: "Display Impact", css: "Impact, Haettenschweiler, sans-serif" },
] as const;

const ICON_LIBRARY = {
  Calendar,
  Clock,
  MapPin,
  Mic,
  Music,
  Ticket,
  Users,
  Award,
  Zap,
  Megaphone,
  Globe,
  Camera,
  Video,
  Headphones,
  Coffee,
  Utensils,
  Briefcase,
  GraduationCap,
  HeartHandshake,
  ShieldCheck,
  QrCode,
  Flame,
  Compass,
  Volume2,
} as const;

type IconName = keyof typeof ICON_LIBRARY;

export function CanvaFlyerEditor({
  design,
  onChange,
  uploadedGallery,
  onAddUploadedImage,
  onExportSuccess,
  eventInfo,
}: {
  design: FlyerDesignDocument;
  onChange: (next: FlyerDesignDocument) => void;
  uploadedGallery: string[];
  onAddUploadedImage: (url: string) => void;
  onExportSuccess?: () => void;
  eventInfo?: TemplateEventInfo;
}) {
  const artboardRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [activeTool, setActiveTool] = useState<ToolTab>("templates");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.46);
  const [fitZoom, setFitZoom] = useState(0.46);
  const [userZoomed, setUserZoomed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [snapLines, setSnapLines] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [gradColor1, setGradColor1] = useState("#06B6D4");
  const [gradColor2, setGradColor2] = useState("#2563EB");
  const [gradAngle, setGradAngle] = useState(135);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const updateFit = () => {
      const availW = el.clientWidth - 24;
      if (availW <= 0) return;
      const computed = Math.min(0.56, Math.max(0.2, Number((availW / design.width).toFixed(3))));
      setFitZoom(computed);
      if (!userZoomed) {
        setZoom(computed);
      }
    };
    updateFit();
    const ro = new ResizeObserver(updateFit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [design.width, userZoomed]);

  // History stack for Undo / Redo
  const [history, setHistory] = useState<FlyerDesignDocument[]>([]);
  const [future, setFuture] = useState<FlyerDesignDocument[]>([]);

  const commitDesign = useCallback(
    (next: FlyerDesignDocument, recordHistory = true) => {
      if (recordHistory) {
        setHistory((h) => [...h.slice(-30), design]);
        setFuture([]);
      }
      onChange(next);
    },
    [design, onChange]
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setFuture((f) => [design, ...f]);
    setHistory((h) => h.slice(0, -1));
    onChange(prev);
  }, [design, history, onChange]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setHistory((h) => [...h, design]);
    setFuture((f) => f.slice(1));
    onChange(next);
  }, [design, future, onChange]);

  const selectedElement = design.elements.find((el) => el.id === selectedId) || null;

  const updateElement = useCallback(
    (id: string, updater: (el: DesignElement) => DesignElement, record = true) => {
      const nextElements = design.elements.map((el) => (el.id === id ? updater(el) : el));
      commitDesign({ ...design, elements: nextElements }, record);
    },
    [commitDesign, design]
  );

  const deleteElement = useCallback(
    (id: string) => {
      commitDesign({
        ...design,
        elements: design.elements.filter((el) => el.id !== id),
      });
      if (selectedId === id) setSelectedId(null);
    },
    [commitDesign, design, selectedId]
  );

  const duplicateElement = useCallback(
    (id: string) => {
      const target = design.elements.find((el) => el.id === id);
      if (!target) return;
      const clone: DesignElement = {
        ...JSON.parse(JSON.stringify(target)),
        id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: `${target.name} Copy`,
        x: target.x + 28,
        y: target.y + 28,
        zIndex: Math.max(0, ...design.elements.map((e) => e.zIndex)) + 1,
      };
      commitDesign({ ...design, elements: [...design.elements, clone] });
      setSelectedId(clone.id);
    },
    [commitDesign, design]
  );

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (editingTextId) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && selectedId) {
        e.preventDefault();
        duplicateElement(selectedId);
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        const el = design.elements.find((x) => x.id === selectedId);
        if (el && !el.locked) {
          e.preventDefault();
          deleteElement(selectedId);
        }
      } else if (
        selectedId &&
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        const el = design.elements.find((x) => x.id === selectedId);
        if (!el || el.locked) return;
        e.preventDefault();
        const step = e.shiftKey ? 15 : 3;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        updateElement(selectedId, (cur) => ({ ...cur, x: cur.x + dx, y: cur.y + dy }));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    deleteElement,
    design.elements,
    duplicateElement,
    editingTextId,
    handleRedo,
    handleUndo,
    selectedId,
    updateElement,
  ]);

  // Pointer drag / resize state
  const interactionRef = useRef<{
    mode: "move" | "resize" | "rotate";
    handle?: string;
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRot: number;
    snapshot: FlyerDesignDocument;
  } | null>(null);

  useEffect(() => {
    function onPointerMove(e: PointerEvent) {
      const st = interactionRef.current;
      if (!st) return;

      const dx = (e.clientX - st.startX) / zoom;
      const dy = (e.clientY - st.startY) / zoom;

      if (st.mode === "move") {
        let nextX = Math.round(st.origX + dx);
        let nextY = Math.round(st.origY + dy);

        const centerX = st.snapshot.width / 2;
        const centerY = st.snapshot.height / 2;
        const elCenterX = nextX + st.origW / 2;
        const elCenterY = nextY + st.origH / 2;

        let snapX = false;
        let snapY = false;
        if (Math.abs(elCenterX - centerX) < 14) {
          nextX = Math.round(centerX - st.origW / 2);
          snapX = true;
        }
        if (Math.abs(elCenterY - centerY) < 14) {
          nextY = Math.round(centerY - st.origH / 2);
          snapY = true;
        }
        setSnapLines({ x: snapX, y: snapY });

        onChange({
          ...st.snapshot,
          elements: st.snapshot.elements.map((el) =>
            el.id === st.id ? { ...el, x: nextX, y: nextY } : el
          ),
        });
      } else if (st.mode === "resize") {
        let nextX = st.origX;
        let nextY = st.origY;
        let nextW = st.origW;
        let nextH = st.origH;
        const h = st.handle || "se";

        if (h.includes("e")) nextW = Math.max(40, Math.round(st.origW + dx));
        if (h.includes("s")) nextH = Math.max(24, Math.round(st.origH + dy));
        if (h.includes("w")) {
          const w = Math.max(40, Math.round(st.origW - dx));
          nextX = st.origX + (st.origW - w);
          nextW = w;
        }
        if (h.includes("n")) {
          const ht = Math.max(24, Math.round(st.origH - dy));
          nextY = st.origY + (st.origH - ht);
          nextH = ht;
        }

        onChange({
          ...st.snapshot,
          elements: st.snapshot.elements.map((el) =>
            el.id === st.id
              ? { ...el, x: nextX, y: nextY, width: nextW, height: nextH }
              : el
          ),
        });
      } else if (st.mode === "rotate") {
        const nextRot = Math.round((st.origRot + dx * 0.6) % 360);
        onChange({
          ...st.snapshot,
          elements: st.snapshot.elements.map((el) =>
            el.id === st.id ? { ...el, rotation: nextRot } : el
          ),
        });
      }
    }

    function onPointerUp() {
      const current = interactionRef.current;
      if (!current) return;
      const snap = current.snapshot;
      interactionRef.current = null;
      setSnapLines({ x: false, y: false });
      setHistory((h) => [...h.slice(-30), snap]);
      setFuture([]);
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [onChange, zoom]);

  function addTextElement(preset: "heading" | "subheading" | "body" | "pill") {
    const id = `el-txt-${Date.now()}`;
    const maxZ = Math.max(0, ...design.elements.map((e) => e.zIndex)) + 1;
    const isLight = design.backgroundColor === "#FFFFFF" || design.backgroundColor === "#FACC15";
    const defaultColor = isLight ? "#0F172A" : "#FFFFFF";

    const cfg =
      preset === "heading"
        ? { text: "HEADLINE TEXT", fontSize: 64, fontWeight: "black" as const, w: 720, h: 110, bg: "transparent", color: defaultColor, r: 8 }
        : preset === "subheading"
        ? { text: "Subheading details here", fontSize: 36, fontWeight: "bold" as const, w: 620, h: 72, bg: "transparent", color: defaultColor, r: 8 }
        : preset === "pill"
        ? { text: "VIP ACCESS", fontSize: 24, fontWeight: "black" as const, w: 260, h: 56, bg: "#FCD34D", color: "#0F172A", r: 999 }
        : { text: "Body copy or event schedule info", fontSize: 24, fontWeight: "normal" as const, w: 540, h: 64, bg: "transparent", color: defaultColor, r: 8 };

    const newEl: DesignElement = {
      id,
      name: preset === "pill" ? "Badge Pill" : `Text (${preset})`,
      type: "text",
      x: Math.round((design.width - cfg.w) / 2),
      y: Math.round((design.height - cfg.h) / 2),
      width: cfg.w,
      height: cfg.h,
      rotation: 0,
      zIndex: maxZ,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 1,
      properties: {
        text: cfg.text,
        fontFamily: "sans",
        fontSize: cfg.fontSize,
        fontWeight: cfg.fontWeight,
        fontStyle: "normal",
        textTransform: preset === "pill" ? "uppercase" : "none",
        letterSpacing: preset === "pill" ? 2 : 0,
        lineHeight: 1.15,
        color: cfg.color,
        backgroundColor: cfg.bg,
        padding: preset === "pill" ? 12 : 6,
        borderRadius: cfg.r,
        align: preset === "pill" ? "center" : "left",
      },
    };
    commitDesign({ ...design, elements: [...design.elements, newEl] });
    setSelectedId(id);
  }

  function addShapeElement(shape: "rectangle" | "circle" | "pill" | "line", fill = "#0284C7") {
    const id = `el-shp-${Date.now()}`;
    const maxZ = Math.max(0, ...design.elements.map((e) => e.zIndex)) + 1;
    const w = shape === "line" ? 500 : shape === "pill" ? 320 : 280;
    const h = shape === "line" ? 12 : shape === "pill" ? 80 : 280;

    const newEl: DesignElement = {
      id,
      name: `${shape.charAt(0).toUpperCase() + shape.slice(1)}`,
      type: "shape",
      x: Math.round((design.width - w) / 2),
      y: Math.round((design.height - h) / 2),
      width: w,
      height: h,
      rotation: 0,
      zIndex: maxZ,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 1,
      properties: {
        shape,
        fill,
        borderWidth: 0,
        borderColor: "#FFFFFF",
        borderRadius: shape === "circle" || shape === "pill" ? 999 : 20,
      },
    };
    commitDesign({ ...design, elements: [...design.elements, newEl] });
    setSelectedId(id);
  }

  function addImageElement(assetUrl: string) {
    const id = `el-img-${Date.now()}`;
    const maxZ = Math.max(0, ...design.elements.map((e) => e.zIndex)) + 1;
    const w = 480;
    const h = 480;
    const newEl: DesignElement = {
      id,
      name: "Image Layer",
      type: "image",
      x: Math.round((design.width - w) / 2),
      y: Math.round((design.height - h) / 2),
      width: w,
      height: h,
      rotation: 0,
      zIndex: maxZ,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 1,
      properties: {
        assetUrl,
        objectFit: "cover",
        borderRadius: 24,
        borderWidth: 0,
        borderColor: "#FFFFFF",
      },
    };
    commitDesign({ ...design, elements: [...design.elements, newEl] });
    setSelectedId(id);
  }

  function addLogoElement(assetUrl: string) {
    const id = `el-logo-${Date.now()}`;
    const maxZ = Math.max(0, ...design.elements.map((e) => e.zIndex)) + 1;
    const newEl: DesignElement = {
      id,
      name: "Event Logo",
      type: "image",
      x: 64,
      y: 136,
      width: 128,
      height: 128,
      rotation: 0,
      zIndex: maxZ,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 1,
      properties: {
        assetUrl,
        objectFit: "contain",
        borderRadius: 20,
        borderWidth: 0,
        borderColor: "#FFFFFF",
      },
    };
    commitDesign({ ...design, elements: [...design.elements, newEl] });
    setSelectedId(id);
  }

  async function handleLocalUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    mode: "layer" | "background" | "logo" = "layer"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || "Upload failed");
        return;
      }
      onAddUploadedImage(data.url);
      if (mode === "background") {
        commitDesign({ ...design, backgroundImageUrl: data.url });
      } else if (mode === "logo") {
        addLogoElement(data.url);
      } else {
        addImageElement(data.url);
      }
    } catch {
      setUploadError("Network error uploading image.");
    } finally {
      setUploading(false);
    }
  }

  function changeAspectRatio(ratioId: "4:5" | "1:1" | "9:16" | "16:9") {
    const ratio = ASPECT_RATIOS.find((r) => r.id === ratioId);
    if (!ratio) return;
    commitDesign({
      ...design,
      aspectRatio: ratio.id,
      width: ratio.width,
      height: ratio.height,
    });
  }

  function alignSelected(axis: "left" | "centerX" | "right" | "top" | "centerY" | "bottom") {
    if (!selectedElement) return;
    updateElement(selectedElement.id, (el) => {
      if (axis === "left") return { ...el, x: 48 };
      if (axis === "centerX") return { ...el, x: Math.round((design.width - el.width) / 2) };
      if (axis === "right") return { ...el, x: design.width - el.width - 48 };
      if (axis === "top") return { ...el, y: 48 };
      if (axis === "centerY") return { ...el, y: Math.round((design.height - el.height) / 2) };
      return { ...el, y: design.height - el.height - 48 };
    });
  }

  function reorderLayer(id: string, dir: "up" | "down") {
    const sorted = [...design.elements].sort((a, b) => a.zIndex - b.zIndex);
    const idx = sorted.findIndex((e) => e.id === id);
    if (idx === -1) return;
    const swapIdx = dir === "up" ? idx + 1 : idx - 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const a = sorted[idx];
    const b = sorted[swapIdx];
    const next = design.elements.map((el) => {
      if (el.id === a.id) return { ...el, zIndex: b.zIndex === a.zIndex ? (dir === "up" ? a.zIndex + 1 : a.zIndex - 1) : b.zIndex };
      if (el.id === b.id) return { ...el, zIndex: a.zIndex };
      return el;
    });
    commitDesign({ ...design, elements: next });
  }

  async function handleExportPng() {
    if (!artboardRef.current) return;
    const prevSelected = selectedId;
    setSelectedId(null);
    setEditingTextId(null);
    setExporting(true);
    try {
      await new Promise((r) => setTimeout(r, 60));
      const dataUrl = await toPng(artboardRef.current, {
        width: design.width,
        height: design.height,
        pixelRatio: 2,
        cacheBust: true,
        style: {
          transform: "scale(1)",
          transformOrigin: "top left",
        },
      });
      const link = document.createElement("a");
      link.download = `eventflyer-${design.aspectRatio.replace(":", "x")}-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      onExportSuccess?.();
    } catch (err) {
      console.error("PNG export failed:", err);
    } finally {
      setExporting(false);
      setSelectedId(prevSelected);
    }
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(design, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `eventflyer-design.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const sortedElements = [...design.elements].sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div className="w-full rounded-2xl border border-orange-200 bg-white shadow-sm overflow-hidden flex flex-col">
      {/* Top Contextual Properties Toolbar */}
      <div className="border-b border-orange-200 bg-orange-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            title="Undo (Ctrl+Z)"
            className="p-2 rounded-lg bg-white border border-orange-200 text-slate-700 hover:bg-orange-100 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={future.length === 0}
            title="Redo (Ctrl+Y)"
            className="p-2 rounded-lg bg-white border border-orange-200 text-slate-700 hover:bg-orange-100 disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="h-6 w-px bg-sky-200 mx-1" />

          {/* Aspect Ratio Switcher */}
          <select
            value={design.aspectRatio}
            onChange={(e) =>
              changeAspectRatio(e.target.value as "4:5" | "1:1" | "9:16" | "16:9")
            }
            aria-label="Canvas aspect ratio"
            className="px-3 py-1.5 rounded-lg bg-white border border-orange-200 text-xs font-bold text-slate-800 cursor-pointer"
          >
            {ASPECT_RATIOS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label} ({r.width}x{r.height})
              </option>
            ))}
          </select>

          {selectedElement && (
            <>
              <div className="h-6 w-px bg-sky-200 mx-1" />

              {selectedElement.type === "text" && (
                <>
                  <select
                    value={selectedElement.properties.fontFamily}
                    onChange={(e) =>
                      updateElement(selectedElement.id, (el) =>
                        el.type === "text"
                          ? { ...el, properties: { ...el.properties, fontFamily: e.target.value } }
                          : el
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-orange-200 text-xs font-bold"
                  >
                    {FONT_FAMILIES.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min={10}
                    max={200}
                    value={selectedElement.properties.fontSize}
                    onChange={(e) =>
                      updateElement(selectedElement.id, (el) =>
                        el.type === "text"
                          ? {
                              ...el,
                              properties: {
                                ...el.properties,
                                fontSize: Math.max(10, Number(e.target.value) || 16),
                              },
                            }
                          : el
                      )
                    }
                    title="Font size"
                    className="w-16 px-2 py-1.5 rounded-lg bg-white border border-orange-200 text-xs font-bold"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      updateElement(selectedElement.id, (el) =>
                        el.type === "text"
                          ? {
                              ...el,
                              properties: {
                                ...el.properties,
                                fontWeight:
                                  el.properties.fontWeight === "black" ? "normal" : "black",
                              },
                            }
                          : el
                      )
                    }
                    title="Bold"
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      selectedElement.properties.fontWeight === "black" ||
                      selectedElement.properties.fontWeight === "bold"
                        ? "bg-sage-700 text-white border-sage-700"
                        : "bg-white text-slate-700 border-orange-200"
                    }`}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateElement(selectedElement.id, (el) =>
                        el.type === "text"
                          ? {
                              ...el,
                              properties: {
                                ...el.properties,
                                fontStyle:
                                  el.properties.fontStyle === "italic" ? "normal" : "italic",
                              },
                            }
                          : el
                      )
                    }
                    title="Italic"
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      selectedElement.properties.fontStyle === "italic"
                        ? "bg-sage-700 text-white border-sage-700"
                        : "bg-white text-slate-700 border-orange-200"
                    }`}
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>

                  {(["left", "center", "right"] as const).map((al) => {
                    const Icon =
                      al === "left" ? AlignLeft : al === "center" ? AlignCenter : AlignRight;
                    return (
                      <button
                        key={al}
                        type="button"
                        onClick={() =>
                          updateElement(selectedElement.id, (el) =>
                            el.type === "text"
                              ? { ...el, properties: { ...el.properties, align: al } }
                              : el
                          )
                        }
                        className={`p-1.5 rounded-lg border cursor-pointer ${
                          selectedElement.properties.align === al
                            ? "bg-sage-700 text-white border-sage-700"
                            : "bg-white text-slate-700 border-orange-200"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}

                  <input
                    type="color"
                    value={selectedElement.properties.color}
                    onChange={(e) =>
                      updateElement(selectedElement.id, (el) =>
                        el.type === "text"
                          ? { ...el, properties: { ...el.properties, color: e.target.value } }
                          : el
                      )
                    }
                    title="Text Color"
                    className="h-8 w-8 rounded-lg border border-orange-200 cursor-pointer p-0.5 bg-white"
                  />
                </>
              )}

              {selectedElement.type === "shape" && (
                <>
                  <input
                    type="color"
                    value={selectedElement.properties.fill === "transparent" ? "#0284C7" : selectedElement.properties.fill}
                    onChange={(e) =>
                      updateElement(selectedElement.id, (el) =>
                        el.type === "shape"
                          ? { ...el, properties: { ...el.properties, fill: e.target.value } }
                          : el
                      )
                    }
                    title="Fill Color"
                    className="h-8 w-8 rounded-lg border border-orange-200 cursor-pointer p-0.5 bg-white"
                  />
                  <input
                    type="color"
                    value={selectedElement.properties.borderColor}
                    onChange={(e) =>
                      updateElement(selectedElement.id, (el) =>
                        el.type === "shape"
                          ? { ...el, properties: { ...el.properties, borderColor: e.target.value } }
                          : el
                      )
                    }
                    title="Border Color"
                    className="h-8 w-8 rounded-lg border border-orange-200 cursor-pointer p-0.5 bg-white"
                  />
                  <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1 ml-1">
                    Border
                    <input
                      type="number"
                      min={0}
                      max={32}
                      value={selectedElement.properties.borderWidth}
                      onChange={(e) =>
                        updateElement(selectedElement.id, (el) =>
                          el.type === "shape"
                            ? {
                                ...el,
                                properties: {
                                  ...el.properties,
                                  borderWidth: Math.max(0, Number(e.target.value) || 0),
                                },
                              }
                            : el
                        )
                      }
                      className="w-12 px-1.5 py-1 rounded-lg bg-white border border-orange-200 text-xs font-bold"
                    />
                  </label>
                </>
              )}

              {selectedElement.type === "icon" && (
                <>
                  <input
                    type="color"
                    value={selectedElement.properties.color}
                    onChange={(e) =>
                      updateElement(selectedElement.id, (el) =>
                        el.type === "icon"
                          ? { ...el, properties: { ...el.properties, color: e.target.value } }
                          : el
                      )
                    }
                    title="Icon Color"
                    className="h-8 w-8 rounded-lg border border-orange-200 cursor-pointer p-0.5 bg-white"
                  />
                  <input
                    type="color"
                    value={
                      selectedElement.properties.backgroundColor === "transparent"
                        ? "#0284C7"
                        : selectedElement.properties.backgroundColor
                    }
                    onChange={(e) =>
                      updateElement(selectedElement.id, (el) =>
                        el.type === "icon"
                          ? {
                              ...el,
                              properties: { ...el.properties, backgroundColor: e.target.value },
                            }
                          : el
                      )
                    }
                    title="Optional Icon Background"
                    className="h-8 w-8 rounded-lg border border-orange-200 cursor-pointer p-0.5 bg-white"
                  />
                  {selectedElement.properties.backgroundColor !== "transparent" && (
                    <button
                      type="button"
                      onClick={() =>
                        updateElement(selectedElement.id, (el) =>
                          el.type === "icon"
                            ? {
                                ...el,
                                properties: { ...el.properties, backgroundColor: "transparent" },
                              }
                            : el
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-white border border-orange-200 text-[10px] font-bold text-slate-700 hover:bg-orange-100 cursor-pointer"
                    >
                      Transparent
                    </button>
                  )}
                </>
              )}

              {/* Universal Corner Radius for all cards, shapes, images, text boxes & icons */}
              <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1 ml-1">
                Radius
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={selectedElement.properties.borderRadius}
                  onChange={(e) => {
                    const r = Math.max(0, Number(e.target.value) || 0);
                    updateElement(selectedElement.id, (el) => ({
                      ...el,
                      properties: { ...el.properties, borderRadius: r },
                    }) as DesignElement);
                  }}
                  title="Corner Radius (px)"
                  className="w-14 px-1.5 py-1 rounded-lg bg-white border border-orange-200 text-xs font-bold"
                />
              </label>

              {/* Common Element Controls: Opacity, Rotation, Layer, Lock, Duplicate, Delete */}
              <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1 ml-1">
                Opacity
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={selectedElement.opacity}
                  onChange={(e) =>
                    updateElement(selectedElement.id, (el) => ({
                      ...el,
                      opacity: Number(e.target.value),
                    }))
                  }
                  className="w-16 accent-sage-600"
                />
              </label>

              <button
                type="button"
                onClick={() => alignSelected("centerX")}
                className="px-2 py-1.5 rounded-lg bg-white border border-orange-200 text-[11px] font-bold text-slate-700 hover:bg-orange-100 cursor-pointer"
              >
                Center H
              </button>
              <button
                type="button"
                onClick={() => alignSelected("centerY")}
                className="px-2 py-1.5 rounded-lg bg-white border border-orange-200 text-[11px] font-bold text-slate-700 hover:bg-orange-100 cursor-pointer"
              >
                Center V
              </button>

              <button
                type="button"
                onClick={() => reorderLayer(selectedElement.id, "up")}
                title="Bring Forward"
                className="p-1.5 rounded-lg bg-white border border-orange-200 text-slate-700 hover:bg-orange-100 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => reorderLayer(selectedElement.id, "down")}
                title="Send Backward"
                className="p-1.5 rounded-lg bg-white border border-orange-200 text-slate-700 hover:bg-orange-100 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() =>
                  updateElement(selectedElement.id, (el) => ({ ...el, locked: !el.locked }))
                }
                title={selectedElement.locked ? "Unlock" : "Lock"}
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  selectedElement.locked
                    ? "bg-orange-300 text-slate-950 border-amber-400"
                    : "bg-white text-slate-700 border-orange-200"
                }`}
              >
                {selectedElement.locked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => duplicateElement(selectedElement.id)}
                title="Duplicate (Ctrl+D)"
                className="p-1.5 rounded-lg bg-white border border-orange-200 text-slate-700 hover:bg-orange-100 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => !selectedElement.locked && deleteElement(selectedElement.id)}
                title="Delete"
                className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {/* Right: Zoom & Export */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg bg-white border border-orange-200 px-2 py-1">
            <button
              type="button"
              onClick={() => {
                setUserZoomed(true);
                setZoom((z) => Math.max(0.18, Number((z - 0.06).toFixed(2))));
              }}
              className="p-1 text-slate-600 hover:text-sage-800 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-bold text-slate-700 w-11 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => {
                setUserZoomed(true);
                setZoom((z) => Math.min(1.1, Number((z + 0.06).toFixed(2))));
              }}
              className="p-1 text-slate-600 hover:text-sage-800 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setUserZoomed(false);
                setZoom(fitZoom);
              }}
              className="px-1.5 py-0.5 rounded bg-orange-50 text-[10px] font-bold text-sage-800 hover:bg-orange-100 cursor-pointer"
            >
              Fit
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-2 rounded-lg bg-white border border-orange-200 text-xs font-bold text-slate-700 hover:bg-orange-100 cursor-pointer"
          >
            JSON
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-300 hover:bg-orange-400 text-slate-950 text-xs font-black shadow-sm cursor-pointer disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Export PNG
          </button>
        </div>
      </div>

      {/* Main Editor Body: Tool Rail + Tool Drawer + Interactive Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[680px]">
        {/* Left Tool Rail + Side Panel */}
        <div className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-orange-200 flex flex-col sm:flex-row bg-white">
          {/* Vertical Tool Rail */}
          <div className="flex sm:flex-col gap-1 p-2 border-b sm:border-b-0 sm:border-r border-orange-200 bg-orange-50/70 overflow-x-auto sm:w-20 shrink-0">
            {(
              [
                { id: "templates", label: "Templates", icon: LayoutTemplate },
                { id: "text", label: "Text", icon: Type },
                { id: "elements", label: "Elements", icon: Shapes },
                { id: "uploads", label: "Uploads", icon: ImagePlus },
                { id: "background", label: "Canvas", icon: Palette },
                { id: "layers", label: "Layers", icon: Layers },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTool(item.id)}
                  className={`flex flex-col items-center justify-center gap-1 px-2.5 py-2.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                    active
                      ? "bg-sage-700 text-white"
                      : "text-slate-600 hover:bg-orange-100 hover:text-sage-900"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Expandable Tool Content */}
          <div className="flex-1 p-4 space-y-4 overflow-y-auto max-h-[260px] lg:max-h-[680px]">
            {activeTool === "templates" && (
              <div className="space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Starter Flyer Templates
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {FLYER_TEMPLATE_PRESETS.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        commitDesign(buildTemplateDesign(tpl, design.aspectRatio, eventInfo));
                        setSelectedId(null);
                      }}
                      className="rounded-xl border border-orange-200 p-2.5 text-left hover:border-sage-500 transition-all cursor-pointer bg-white"
                    >
                      <div
                        className="h-16 w-full rounded-lg border border-slate-200 mb-2 p-2 flex flex-col justify-between"
                        style={{ backgroundColor: tpl.bg }}
                      >
                        <span
                          className="inline-block w-10 h-2 rounded-full"
                          style={{ backgroundColor: tpl.pillBg }}
                        />
                        <span
                          className="inline-block w-16 h-2.5 rounded"
                          style={{
                            backgroundColor:
                              tpl.bg === "#FFFFFF" || tpl.bg === "#FACC15"
                                ? "#0F172A"
                                : "#FFFFFF",
                          }}
                        />
                      </div>
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {tpl.name}
                      </div>
                      <div className="text-[10px] font-bold text-slate-400 truncate">
                        {tpl.category}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTool === "text" && (
              <div className="space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Add Text Layers
                </h3>
                <button
                  type="button"
                  onClick={() => addTextElement("heading")}
                  className="w-full p-3.5 rounded-xl bg-orange-50 border border-orange-200 text-left hover:bg-orange-100 cursor-pointer"
                >
                  <div className="text-lg font-black text-slate-900">Add a heading</div>
                </button>
                <button
                  type="button"
                  onClick={() => addTextElement("subheading")}
                  className="w-full p-3 rounded-xl bg-orange-50 border border-orange-200 text-left hover:bg-orange-100 cursor-pointer"
                >
                  <div className="text-sm font-bold text-slate-800">Add a subheading</div>
                </button>
                <button
                  type="button"
                  onClick={() => addTextElement("body")}
                  className="w-full p-3 rounded-xl bg-orange-50 border border-orange-200 text-left hover:bg-orange-100 cursor-pointer"
                >
                  <div className="text-xs font-medium text-slate-700">Add body text</div>
                </button>
                <button
                  type="button"
                  onClick={() => addTextElement("pill")}
                  className="w-full p-3 rounded-xl bg-amber-100 border border-amber-300 text-left hover:bg-orange-200 cursor-pointer"
                >
                  <div className="text-xs font-black uppercase tracking-wider text-slate-950">
                    Add Badge Pill
                  </div>
                </button>

                {selectedElement?.type === "text" && (
                  <div className="pt-3 border-t border-orange-200 space-y-2">
                    <label className="text-xs font-bold text-slate-600 uppercase">
                      Edit Selected Text
                    </label>
                    <textarea
                      rows={3}
                      value={selectedElement.properties.text}
                      onChange={(e) =>
                        updateElement(selectedElement.id, (el) =>
                          el.type === "text"
                            ? { ...el, properties: { ...el.properties, text: e.target.value } }
                            : el
                        )
                      }
                      className="w-full p-2.5 rounded-xl border border-orange-200 text-xs bg-orange-50/40"
                    />
                    <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                      <span>Background Highlight</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={
                            selectedElement.properties.backgroundColor === "transparent"
                              ? "#0EA5E9"
                              : selectedElement.properties.backgroundColor
                          }
                          onChange={(e) =>
                            updateElement(selectedElement.id, (el) =>
                              el.type === "text"
                                ? {
                                    ...el,
                                    properties: {
                                      ...el.properties,
                                      backgroundColor: e.target.value,
                                    },
                                  }
                                : el
                            )
                          }
                          className="h-7 w-7 rounded border border-orange-200 cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateElement(selectedElement.id, (el) =>
                              el.type === "text"
                                ? {
                                    ...el,
                                    properties: {
                                      ...el.properties,
                                      backgroundColor: "transparent",
                                    },
                                  }
                                : el
                            )
                          }
                          className="px-2 py-1 rounded bg-slate-100 text-[10px] font-bold cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTool === "elements" && (
              <div className="space-y-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Shapes &amp; Frames
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => addShapeElement("rectangle", "#0284C7")}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-orange-50 border border-orange-200 hover:bg-orange-100 cursor-pointer"
                  >
                    <Square className="w-5 h-5 text-sage-700" />
                    <span className="text-[11px] font-bold">Rectangle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addShapeElement("circle", "#10B981")}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-orange-50 border border-orange-200 hover:bg-orange-100 cursor-pointer"
                  >
                    <Circle className="w-5 h-5 text-sage-600" />
                    <span className="text-[11px] font-bold">Circle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addShapeElement("pill", "#F59E0B")}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-orange-50 border border-orange-200 hover:bg-orange-100 cursor-pointer"
                  >
                    <Plus className="w-5 h-5 text-amber-500" />
                    <span className="text-[11px] font-bold">Pill Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addShapeElement("line", "#FFFFFF")}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-orange-50 border border-orange-200 hover:bg-orange-100 cursor-pointer"
                  >
                    <Minus className="w-5 h-5 text-slate-700" />
                    <span className="text-[11px] font-bold">Divider</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const id = `el-frame-${Date.now()}`;
                      const maxZ = Math.max(0, ...design.elements.map((e) => e.zIndex)) + 1;
                      const frameEl: DesignElement = {
                        id,
                        name: "Border Frame",
                        type: "shape",
                        x: 36,
                        y: 36,
                        width: design.width - 72,
                        height: design.height - 72,
                        rotation: 0,
                        zIndex: maxZ,
                        locked: false,
                        visible: true,
                        participantEditable: false,
                        opacity: 1,
                        properties: {
                          shape: "rectangle",
                          fill: "transparent",
                          borderWidth: 6,
                          borderColor: "#FCD34D",
                          borderRadius: 24,
                        },
                      };
                      commitDesign({ ...design, elements: [...design.elements, frameEl] });
                      setSelectedId(id);
                    }}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-orange-50 border border-orange-200 hover:bg-amber-100 cursor-pointer"
                  >
                    <Square className="w-5 h-5 text-orange-600" />
                    <span className="text-[11px] font-bold">Poster Frame</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addShapeElement("rectangle", "#0F172A")}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-slate-100 border border-slate-300 hover:bg-slate-200 cursor-pointer"
                  >
                    <Square className="w-5 h-5 text-slate-900" />
                    <span className="text-[11px] font-bold">Dark Info Box</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const id = `el-ring-${Date.now()}`;
                      const maxZ = Math.max(0, ...design.elements.map((e) => e.zIndex)) + 1;
                      const ringEl: DesignElement = {
                        id,
                        name: "Outline Ring",
                        type: "shape",
                        x: Math.round((design.width - 260) / 2),
                        y: Math.round((design.height - 260) / 2),
                        width: 260,
                        height: 260,
                        rotation: 0,
                        zIndex: maxZ,
                        locked: false,
                        visible: true,
                        participantEditable: false,
                        opacity: 1,
                        properties: {
                          shape: "circle",
                          fill: "transparent",
                          borderWidth: 10,
                          borderColor: "#FFFFFF",
                          borderRadius: 999,
                        },
                      };
                      commitDesign({ ...design, elements: [...design.elements, ringEl] });
                      setSelectedId(id);
                    }}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-orange-50 border border-orange-200 hover:bg-orange-100 cursor-pointer"
                  >
                    <Circle className="w-5 h-5 text-sage-700" />
                    <span className="text-[11px] font-bold">Ring Circle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const id = `el-vbar-${Date.now()}`;
                      const maxZ = Math.max(0, ...design.elements.map((e) => e.zIndex)) + 1;
                      const barEl: DesignElement = {
                        id,
                        name: "Vertical Bar",
                        type: "shape",
                        x: 48,
                        y: 200,
                        width: 14,
                        height: 400,
                        rotation: 0,
                        zIndex: maxZ,
                        locked: false,
                        visible: true,
                        participantEditable: false,
                        opacity: 1,
                        properties: {
                          shape: "rectangle",
                          fill: "#FCD34D",
                          borderWidth: 0,
                          borderColor: "#FFFFFF",
                          borderRadius: 999,
                        },
                      };
                      commitDesign({ ...design, elements: [...design.elements, barEl] });
                      setSelectedId(id);
                    }}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-orange-50 border border-orange-200 hover:bg-amber-100 cursor-pointer"
                  >
                    <Minus className="w-5 h-5 text-orange-600 rotate-90" />
                    <span className="text-[11px] font-bold">Vertical Bar</span>
                  </button>
                </div>

                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 pt-2">
                  Vector Icon Library (24 Icons)
                </h3>
                <div className="grid grid-cols-4 gap-2">
                  {(Object.keys(ICON_LIBRARY) as IconName[]).map((iconName) => {
                    const IconComp = ICON_LIBRARY[iconName];
                    return (
                      <button
                        key={iconName}
                        type="button"
                        title={iconName}
                        onClick={() => {
                          const id = `el-ico-${Date.now()}`;
                          const maxZ = Math.max(0, ...design.elements.map((e) => e.zIndex)) + 1;
                          const iconEl: DesignElement = {
                            id,
                            name: `${iconName} Icon`,
                            type: "icon",
                            x: Math.round((design.width - 110) / 2),
                            y: Math.round((design.height - 110) / 2),
                            width: 110,
                            height: 110,
                            rotation: 0,
                            zIndex: maxZ,
                            locked: false,
                            visible: true,
                            participantEditable: false,
                            opacity: 1,
                            properties: {
                              iconName,
                              color:
                                design.backgroundColor === "#FFFFFF" ||
                                design.backgroundColor === "#FACC15"
                                  ? "#0F172A"
                                  : "#FFFFFF",
                              backgroundColor: "transparent",
                              borderRadius: 16,
                              padding: 4,
                              borderWidth: 0,
                              borderColor: "#FFFFFF",
                            },
                          };
                          commitDesign({ ...design, elements: [...design.elements, iconEl] });
                          setSelectedId(id);
                        }}
                        className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-orange-50 border border-orange-200 hover:bg-orange-100 text-sage-800 cursor-pointer"
                      >
                        <IconComp className="w-5 h-5" />
                      </button>
                    );
                  })}
                </div>

                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 pt-2">
                  Smart Event Blocks
                </h3>
                <div className="space-y-2">
                  {[
                    { label: "Date & Time Tag", text: "SAT, DEC 26 • 09:00 AM", bg: "#0F172A", color: "#FFFFFF" },
                    { label: "Venue / City Tag", text: "KRYSTAL PALACE • DOUALA", bg: "#67E8F9", color: "#0F172A" },
                    { label: "Lineup / Speakers", text: "FEATURING: GUEST SPEAKERS & LIVE DJ", bg: "#FCD34D", color: "#0F172A" },
                    { label: "Ticket / Entry Callout", text: "FREE ENTRY • REGISTER ONLINE", bg: "#10B981", color: "#FFFFFF" },
                    { label: "Sponsor / Partner Strip", text: "POWERED BY EVENTFLYER", bg: "#FFFFFF", color: "#0F172A" },
                  ].map((blk) => (
                    <button
                      key={blk.label}
                      type="button"
                      onClick={() => {
                        const id = `el-blk-${Date.now()}`;
                        const maxZ = Math.max(0, ...design.elements.map((e) => e.zIndex)) + 1;
                        const newEl: DesignElement = {
                          id,
                          name: blk.label,
                          type: "text",
                          x: Math.round((design.width - 520) / 2),
                          y: Math.round((design.height - 60) / 2),
                          width: 520,
                          height: 60,
                          rotation: 0,
                          zIndex: maxZ,
                          locked: false,
                          visible: true,
                          participantEditable: false,
                          opacity: 1,
                          properties: {
                            text: blk.text,
                            fontFamily: "sans",
                            fontSize: 22,
                            fontWeight: "black",
                            fontStyle: "normal",
                            textTransform: "uppercase",
                            letterSpacing: 1,
                            lineHeight: 1.15,
                            color: blk.color,
                            backgroundColor: blk.bg,
                            padding: 12,
                            borderRadius: 14,
                            align: "center",
                          },
                        };
                        commitDesign({ ...design, elements: [...design.elements, newEl] });
                        setSelectedId(id);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-orange-200 bg-orange-50/70 hover:bg-orange-100 text-left text-xs font-extrabold text-slate-800 cursor-pointer"
                    >
                      + {blk.label}
                    </button>
                  ))}
                </div>

                {selectedElement?.type === "shape" && (
                  <div className="pt-3 border-t border-orange-200 space-y-2">
                    <div className="text-xs font-bold text-slate-600 uppercase">Quick Fill</div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {BRIGHT_SOLID_PALETTE.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            updateElement(selectedElement.id, (el) =>
                              el.type === "shape"
                                ? { ...el, properties: { ...el.properties, fill: hex } }
                                : el
                            )
                          }
                          className="h-7 w-7 rounded-lg border border-slate-300 cursor-pointer"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTool === "uploads" && (
              <div className="space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Logo &amp; Local Image Assets
                </h3>
                <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-orange-300 hover:bg-orange-400 text-slate-950 text-xs font-black cursor-pointer shadow-sm">
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImagePlus className="w-4 h-4" />
                  )}
                  {uploading ? "Uploading..." : "Upload Event Logo"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleLocalUpload(e, "logo")}
                    className="hidden"
                  />
                </label>

                <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black cursor-pointer">
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImagePlus className="w-4 h-4" />
                  )}
                  {uploading ? "Uploading..." : "Upload Image Layer"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleLocalUpload(e, "layer")}
                    className="hidden"
                  />
                </label>

                <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-50 border border-orange-200 text-sage-950 text-xs font-bold hover:bg-orange-100 cursor-pointer">
                  Set as Canvas Background
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleLocalUpload(e, "background")}
                    className="hidden"
                  />
                </label>

                {uploadError && (
                  <p className="text-xs font-bold text-rose-600">{uploadError}</p>
                )}

                {uploadedGallery.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-500">Uploaded Assets</div>
                    <div className="grid grid-cols-2 gap-2">
                      {uploadedGallery.map((url) => (
                        <button
                          key={url}
                          type="button"
                          onClick={() => addImageElement(url)}
                          className="rounded-xl overflow-hidden border border-orange-200 hover:border-sage-500 cursor-pointer aspect-square"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="Asset" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTool === "background" && (
              <div className="space-y-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Solid Canvas Background
                </h3>
                <div className="grid grid-cols-4 gap-2">
                  {BRIGHT_SOLID_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        commitDesign({
                          ...design,
                          backgroundColor: hex,
                          backgroundGradient: undefined,
                        })
                      }
                      className={`h-10 rounded-xl border-2 cursor-pointer ${
                        !design.backgroundGradient && design.backgroundColor === hex
                          ? "border-slate-900 ring-2 ring-sage-500"
                          : "border-slate-200"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Custom Solid Color</span>
                  <input
                    type="color"
                    value={design.backgroundColor}
                    onChange={(e) =>
                      commitDesign({
                        ...design,
                        backgroundColor: e.target.value,
                        backgroundGradient: undefined,
                      })
                    }
                    className="h-8 w-10 rounded border border-orange-200 cursor-pointer"
                  />
                </div>

                <div className="pt-3 border-t border-orange-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                      Gradient Backgrounds
                    </h3>
                    {design.backgroundGradient && (
                      <button
                        type="button"
                        onClick={() =>
                          commitDesign({ ...design, backgroundGradient: undefined })
                        }
                        className="text-[11px] font-bold text-rose-600 cursor-pointer"
                      >
                        Clear Gradient
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {GRADIENT_PRESETS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        title={g.name}
                        onClick={() =>
                          commitDesign({ ...design, backgroundGradient: g.css })
                        }
                        className={`h-10 rounded-xl border-2 cursor-pointer ${
                          design.backgroundGradient === g.css
                            ? "border-slate-900 ring-2 ring-sage-500"
                            : "border-slate-200"
                        }`}
                        style={{ background: g.css }}
                      />
                    ))}
                  </div>

                  <div className="rounded-xl bg-orange-50 border border-orange-200 p-3 space-y-2">
                    <div className="text-[11px] font-bold text-slate-700">
                      Custom 2-Color Gradient
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={gradColor1}
                        onChange={(e) => {
                          setGradColor1(e.target.value);
                          commitDesign({
                            ...design,
                            backgroundGradient: `linear-gradient(${gradAngle}deg, ${e.target.value} 0%, ${gradColor2} 100%)`,
                          });
                        }}
                        className="h-8 w-8 rounded border border-orange-200 cursor-pointer"
                      />
                      <input
                        type="color"
                        value={gradColor2}
                        onChange={(e) => {
                          setGradColor2(e.target.value);
                          commitDesign({
                            ...design,
                            backgroundGradient: `linear-gradient(${gradAngle}deg, ${gradColor1} 0%, ${e.target.value} 100%)`,
                          });
                        }}
                        className="h-8 w-8 rounded border border-orange-200 cursor-pointer"
                      />
                      <select
                        value={gradAngle}
                        onChange={(e) => {
                          const ang = Number(e.target.value);
                          setGradAngle(ang);
                          commitDesign({
                            ...design,
                            backgroundGradient: `linear-gradient(${ang}deg, ${gradColor1} 0%, ${gradColor2} 100%)`,
                          });
                        }}
                        className="flex-1 px-2 py-1.5 rounded-lg bg-white border border-orange-200 text-xs font-bold"
                      >
                        <option value={90}>Horizontal (90°)</option>
                        <option value={135}>Diagonal (135°)</option>
                        <option value={180}>Vertical (180°)</option>
                        <option value={45}>Reverse (45°)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {design.backgroundImageUrl && (
                  <div className="pt-3 border-t border-orange-200 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>Background Scrim</span>
                      <button
                        type="button"
                        onClick={() =>
                          commitDesign({ ...design, backgroundImageUrl: undefined })
                        }
                        className="text-rose-600 cursor-pointer"
                      >
                        Remove Photo
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.9}
                      step={0.05}
                      value={design.backgroundOverlayOpacity}
                      onChange={(e) =>
                        commitDesign({
                          ...design,
                          backgroundOverlayOpacity: Number(e.target.value),
                        })
                      }
                      className="w-full accent-sage-600"
                    />
                  </div>
                )}
              </div>
            )}

            {activeTool === "layers" && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Layer Stack ({sortedElements.length})
                </h3>
                {[...sortedElements].reverse().map((el) => (
                  <div
                    key={el.id}
                    onClick={() => setSelectedId(el.id)}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 cursor-pointer ${
                      selectedId === el.id
                        ? "border-sage-700 bg-orange-50"
                        : "border-orange-200 bg-white hover:bg-orange-50/50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {el.type === "text" ? el.properties.text : el.name}
                      </div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        {el.type} • z:{el.zIndex}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateElement(el.id, (cur) => ({ ...cur, visible: !cur.visible }));
                        }}
                        className="p-1 text-slate-500 hover:text-sage-800 cursor-pointer"
                      >
                        {el.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateElement(el.id, (cur) => ({ ...cur, locked: !cur.locked }));
                        }}
                        className="p-1 text-slate-500 hover:text-orange-600 cursor-pointer"
                      >
                        {el.locked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Center Interactive Artboard Viewport */}
        <div
          ref={viewportRef}
          className="lg:col-span-8 xl:col-span-9 bg-orange-100/60 p-3 sm:p-8 flex items-center overflow-auto relative min-h-[320px]"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedId(null);
              setEditingTextId(null);
            }
          }}
        >
          <div
            style={{
              width: Math.round(design.width * zoom),
              height: Math.round(design.height * zoom),
            }}
            className="relative m-auto shrink-0 shadow-2xl rounded-none overflow-hidden"
          >
            {/* Scaled Full-Resolution Artboard */}
            <div
              ref={artboardRef}
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) {
                  setSelectedId(null);
                  setEditingTextId(null);
                }
              }}
              style={{
                width: design.width,
                height: design.height,
                transform: `scale(${zoom})`,
                transformOrigin: "top left",
                background: design.backgroundGradient || design.backgroundColor,
              }}
              className="relative select-none overflow-hidden"
            >
              {/* Background Image + Solid Scrim */}
              {design.backgroundImageUrl && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={design.backgroundImageUrl}
                    alt="Canvas background"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundColor: design.backgroundOverlayColor,
                      opacity: design.backgroundOverlayOpacity,
                    }}
                  />
                </>
              )}

              {/* Snap-to-Center Guides */}
              {snapLines.x && (
                <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-[2px] bg-orange-300 z-50" />
              )}
              {snapLines.y && (
                <div className="pointer-events-none absolute left-0 right-0 top-1/2 h-[2px] bg-orange-300 z-50" />
              )}

              {/* Render All Visible Elements */}
              {sortedElements.map((el) => {
                if (!el.visible) return null;
                const isSelected = selectedId === el.id;
                const isEditing = editingTextId === el.id;
                const fontCss =
                  el.type === "text"
                    ? FONT_FAMILIES.find((f) => f.id === el.properties.fontFamily)?.css ||
                      FONT_FAMILIES[0].css
                    : undefined;

                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedId(el.id);
                      if (el.locked || isEditing) return;
                      interactionRef.current = {
                        mode: "move",
                        id: el.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: el.x,
                        origY: el.y,
                        origW: el.width,
                        origH: el.height,
                        origRot: el.rotation,
                        snapshot: design,
                      };
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (el.type === "text" && !el.locked) {
                        setEditingTextId(el.id);
                      }
                    }}
                    style={{
                      position: "absolute",
                      left: el.x,
                      top: el.y,
                      width: el.width,
                      height: el.height,
                      transform: `rotate(${el.rotation}deg)`,
                      zIndex: el.zIndex,
                      opacity: el.opacity,
                      cursor: el.locked ? "not-allowed" : isEditing ? "text" : "move",
                    }}
                    className={
                      isSelected
                        ? "ring-4 ring-orange-400"
                        : "hover:ring-2 hover:ring-cyan-300/80"
                    }
                  >
                    {el.type === "shape" && (
                      <div
                        className="w-full h-full"
                        style={{
                          backgroundColor: el.properties.fill,
                          borderRadius:
                            el.properties.shape === "circle" || el.properties.shape === "pill"
                              ? 9999
                              : el.properties.borderRadius,
                          border:
                            el.properties.borderWidth > 0
                              ? `${el.properties.borderWidth}px solid ${el.properties.borderColor}`
                              : "none",
                        }}
                      />
                    )}

                    {el.type === "icon" && (() => {
                      const IconComp =
                        ICON_LIBRARY[el.properties.iconName as IconName] || Calendar;
                      return (
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{
                            backgroundColor: el.properties.backgroundColor,
                            borderRadius: el.properties.borderRadius,
                            padding: el.properties.padding,
                            border:
                              el.properties.borderWidth > 0
                                ? `${el.properties.borderWidth}px solid ${el.properties.borderColor}`
                                : "none",
                          }}
                        >
                          <IconComp
                            className="w-full h-full"
                            style={{ color: el.properties.color }}
                          />
                        </div>
                      );
                    })()}

                    {el.type === "image" && el.properties.assetUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={el.properties.assetUrl}
                        alt={el.name}
                        draggable={false}
                        className="w-full h-full pointer-events-none"
                        style={{
                          objectFit: el.properties.objectFit,
                          borderRadius: el.properties.borderRadius,
                          border:
                            el.properties.borderWidth > 0
                              ? `${el.properties.borderWidth}px solid ${el.properties.borderColor}`
                              : "none",
                        }}
                      />
                    )}

                    {el.type === "text" &&
                      (isEditing ? (
                        <textarea
                          autoFocus
                          value={el.properties.text}
                          onChange={(e) =>
                            updateElement(
                              el.id,
                              (cur) =>
                                cur.type === "text"
                                  ? {
                                      ...cur,
                                      properties: { ...cur.properties, text: e.target.value },
                                    }
                                  : cur,
                              false
                            )
                          }
                          onBlur={() => setEditingTextId(null)}
                          style={{
                            fontFamily: fontCss,
                            fontSize: el.properties.fontSize,
                            fontWeight:
                              el.properties.fontWeight === "black"
                                ? 900
                                : el.properties.fontWeight === "bold"
                                ? 700
                                : el.properties.fontWeight === "semibold"
                                ? 600
                                : 400,
                            fontStyle: el.properties.fontStyle,
                            textTransform: el.properties.textTransform,
                            letterSpacing: el.properties.letterSpacing,
                            lineHeight: el.properties.lineHeight,
                            color: el.properties.color,
                            backgroundColor: el.properties.backgroundColor,
                            padding: el.properties.padding,
                            borderRadius: el.properties.borderRadius,
                            textAlign: el.properties.align,
                          }}
                          className="w-full h-full resize-none outline-none bg-transparent"
                        />
                      ) : (
                        <div
                          style={{
                            fontFamily: fontCss,
                            fontSize: el.properties.fontSize,
                            fontWeight:
                              el.properties.fontWeight === "black"
                                ? 900
                                : el.properties.fontWeight === "bold"
                                ? 700
                                : el.properties.fontWeight === "semibold"
                                ? 600
                                : 400,
                            fontStyle: el.properties.fontStyle,
                            textTransform: el.properties.textTransform,
                            letterSpacing: el.properties.letterSpacing,
                            lineHeight: el.properties.lineHeight,
                            color: el.properties.color,
                            backgroundColor: el.properties.backgroundColor,
                            padding: el.properties.padding,
                            borderRadius: el.properties.borderRadius,
                            textAlign: el.properties.align,
                            whiteSpace: "pre-wrap",
                          }}
                          className="w-full h-full overflow-hidden flex flex-col justify-center"
                        >
                          {el.properties.text}
                        </div>
                      ))}

                    {/* Resize & Rotate Handles when Selected and Unlocked */}
                    {isSelected && !el.locked && !isEditing && (
                      <>
                        {(["nw", "ne", "sw", "se", "e", "s"] as const).map((handle) => {
                          const posClass =
                            handle === "nw"
                              ? "-top-3 -left-3 cursor-nwse-resize"
                              : handle === "ne"
                              ? "-top-3 -right-3 cursor-nesw-resize"
                              : handle === "sw"
                              ? "-bottom-3 -left-3 cursor-nesw-resize"
                              : handle === "se"
                              ? "-bottom-3 -right-3 cursor-nwse-resize"
                              : handle === "e"
                              ? "top-1/2 -right-3 -translate-y-1/2 cursor-ew-resize"
                              : "-bottom-3 left-1/2 -translate-x-1/2 cursor-ns-resize";

                          return (
                            <div
                              key={handle}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                interactionRef.current = {
                                  mode: "resize",
                                  handle,
                                  id: el.id,
                                  startX: e.clientX,
                                  startY: e.clientY,
                                  origX: el.x,
                                  origY: el.y,
                                  origW: el.width,
                                  origH: el.height,
                                  origRot: el.rotation,
                                  snapshot: design,
                                };
                              }}
                              className={`absolute h-6 w-6 rounded-full bg-white border-4 border-sage-700 shadow-md ${posClass}`}
                            />
                          );
                        })}

                        {/* Rotate Handle */}
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            interactionRef.current = {
                              mode: "rotate",
                              id: el.id,
                              startX: e.clientX,
                              startY: e.clientY,
                              origX: el.x,
                              origY: el.y,
                              origW: el.width,
                              origH: el.height,
                              origRot: el.rotation,
                              snapshot: design,
                            };
                          }}
                          title="Drag to rotate"
                          className="absolute -top-12 left-1/2 -translate-x-1/2 h-8 w-8 rounded-full bg-orange-300 border-2 border-slate-900 flex items-center justify-center cursor-grab shadow-md"
                        >
                          <RotateCw className="w-4 h-4 text-slate-900" />
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

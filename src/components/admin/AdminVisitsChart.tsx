"use client";

import React, { useMemo, useState } from "react";

export interface TimeSeriesPoint {
  bucket: string;
  label: string;
  visits: number;
  uniqueVisitors: number;
}

export function countryCodeToFlag(code: string): string {
  const clean = (code || "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean) || clean === "XX") return "🌐";
  const offset = 127397;
  return String.fromCodePoint(clean.charCodeAt(0) + offset, clean.charCodeAt(1) + offset);
}

export function AdminVisitsChart({
  data,
  range,
}: {
  data: TimeSeriesPoint[];
  range: "24h" | "7d" | "30d" | "90d";
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [showUnique, setShowUnique] = useState(true);

  const width = 920;
  const height = 280;
  const padLeft = 48;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { maxVal, yTicks, visitsPath, visitsArea, uniquePath, points } = useMemo(() => {
    const rawMax = Math.max(
      4,
      ...data.map((d) => Math.max(d.visits, showUnique ? d.uniqueVisitors : 0))
    );
    // Nice rounded ceiling
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const niceMax = Math.ceil(rawMax / magnitude) * magnitude;

    const tickCount = 4;
    const ticks = Array.from({ length: tickCount + 1 }, (_, i) =>
      Math.round((niceMax / tickCount) * i)
    );

    const n = data.length;
    const pts = data.map((d, idx) => {
      const x = n <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (n - 1)) * plotW;
      const yVisits = padTop + plotH - (d.visits / niceMax) * plotH;
      const yUnique = padTop + plotH - (d.uniqueVisitors / niceMax) * plotH;
      return { ...d, idx, x, yVisits, yUnique };
    });

    const vPath = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.yVisits.toFixed(1)}`)
      .join(" ");
    const vArea =
      pts.length > 0
        ? `${vPath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : "";
    const uPath = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.yUnique.toFixed(1)}`)
      .join(" ");

    return {
      maxVal: niceMax,
      yTicks: ticks,
      visitsPath: vPath,
      visitsArea: vArea,
      uniquePath: uPath,
      points: pts,
    };
  }, [data, plotH, plotW, showUnique]);

  const xLabelStep = useMemo(() => {
    if (data.length <= 8) return 1;
    if (data.length <= 24) return 3;
    if (data.length <= 31) return 5;
    return 12;
  }, [data.length]);

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;
  const totalInChart = data.reduce((s, d) => s + d.visits, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-slate-800">
            <span className="w-3 h-3 rounded-full bg-sage-700 inline-block" />
            Total Visits
          </span>
          <button
            type="button"
            onClick={() => setShowUnique((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
              showUnique
                ? "border-orange-300 bg-orange-50 text-orange-900"
                : "border-slate-200 bg-slate-50 text-slate-400"
            }`}
          >
            <span className="w-3 h-3 rounded-full bg-orange-500 inline-block" />
            Unique Visitors
          </button>
        </div>
        <div className="text-xs font-semibold text-slate-500">
          {range === "24h" ? "Hourly UTC timeline" : "Daily UTC timeline"} •{" "}
          <span className="text-slate-900 font-bold">{totalInChart.toLocaleString()}</span>{" "}
          visits in range
        </div>
      </div>

      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[540px] h-auto select-none"
          role="img"
          aria-label="Website visits over time chart"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="efVisitsAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3d5c3d" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#3d5c3d" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis labels */}
          {yTicks.map((tick) => {
            const y = padTop + plotH - (tick / maxVal) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#fed7aa"
                  strokeOpacity="0.65"
                  strokeDasharray={tick === 0 ? undefined : "4 4"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fontWeight="700"
                  fill="#64748b"
                >
                  {tick.toLocaleString()}
                </text>
              </g>
            );
          })}

          {/* Area & Line paths */}
          {visitsArea && <path d={visitsArea} fill="url(#efVisitsAreaGrad)" />}
          {visitsPath && (
            <path
              d={visitsPath}
              fill="none"
              stroke="#3d5c3d"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {showUnique && uniquePath && (
            <path
              d={uniquePath}
              fill="none"
              stroke="#ea580c"
              strokeWidth="2.25"
              strokeDasharray="5 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* X-axis labels */}
          {points.map((p) => {
            const showLabel = p.idx % xLabelStep === 0 || p.idx === points.length - 1;
            if (!showLabel) return null;
            return (
              <text
                key={p.bucket}
                x={p.x}
                y={height - 10}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="#64748b"
              >
                {p.label}
              </text>
            );
          })}

          {/* Hovered vertical crosshair & active dots */}
          {hovered && (
            <g>
              <line
                x1={hovered.x}
                y1={padTop}
                x2={hovered.x}
                y2={padTop + plotH}
                stroke="#0f172a"
                strokeOpacity="0.25"
                strokeDasharray="3 3"
              />
              <circle
                cx={hovered.x}
                cy={hovered.yVisits}
                r="5.5"
                fill="#3d5c3d"
                stroke="#ffffff"
                strokeWidth="2.5"
              />
              {showUnique && (
                <circle
                  cx={hovered.x}
                  cy={hovered.yUnique}
                  r="4.5"
                  fill="#ea580c"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              )}
            </g>
          )}

          {/* Data point circles for small series */}
          {points.length <= 14 &&
            points.map((p) => (
              <circle
                key={`dot-${p.bucket}`}
                cx={p.x}
                cy={p.yVisits}
                r="3.2"
                fill="#3d5c3d"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            ))}

          {/* Interactive hover hitboxes */}
          {points.map((p) => {
            const colW = points.length > 1 ? plotW / (points.length - 1) : plotW;
            return (
              <rect
                key={`hit-${p.bucket}`}
                x={Math.max(padLeft, p.x - colW / 2)}
                y={padTop}
                width={colW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(p.idx)}
                className="cursor-crosshair"
              />
            );
          })}
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute top-2 z-20 rounded-xl bg-slate-900 text-white px-3.5 py-2.5 text-xs shadow-lg border border-slate-700"
            style={{
              left: `${Math.min(72, Math.max(8, (hovered.x / width) * 100))}%`,
            }}
          >
            <div className="font-black text-orange-200">{hovered.label}</div>
            <div className="mt-1 flex items-center justify-between gap-4">
              <span className="text-slate-300">Total Visits:</span>
              <span className="font-black">{hovered.visits.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-300">Unique Visitors:</span>
              <span className="font-black text-orange-300">
                {hovered.uniqueVisitors.toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

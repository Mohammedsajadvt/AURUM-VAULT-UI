"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/api";

export interface ChartPoint {
  label: string;
  value: number;
  sublabel?: string;
}

export function TrendAreaChart({
  points,
  currencySymbol,
  height = 180,
  strokeColor = "#57A4F2",
  emptyText = "Not enough data yet",
}: {
  points: ChartPoint[];
  currencySymbol: string;
  height?: number;
  strokeColor?: string;
  emptyText?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-[#3E4C59]/65 text-xs text-zinc-500">
        {emptyText}
      </div>
    );
  }

  const width = 560;
  const padX = 18;
  const padY = 18;
  const values = points.map((p) => p.value);
  const minVal = Math.min(...values, 0);
  const maxVal = Math.max(...values, 1);
  const range = Math.max(1, maxVal - minVal);

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (i / (points.length - 1)) * (width - padX * 2);
    const y =
      padY + (1 - (p.value - minVal) / range) * (height - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
      : "";

  const active = hoveredIdx !== null ? coords[hoveredIdx] : coords[coords.length - 1];
  const gradId = `aurum-grad-${strokeColor.replace("#", "")}`;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-zinc-400">
          {active.label}
          {active.sublabel ? ` · ${active.sublabel}` : ""}
        </span>
        <span className="font-semibold text-[#57A4F2] tabular-nums">
          {formatMoney(active.value, currencySymbol)}
        </span>
      </div>
      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-44 w-full overflow-visible"
          role="img"
          aria-label="Trend chart"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((pct) => {
            const y = padY + pct * (height - padY * 2);
            return (
              <line
                key={pct}
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="3 3"
              />
            );
          })}
          {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {coords.map((c, i) => {
            const isHovered = hoveredIdx === i;
            return (
              <g key={`${c.label}-${i}`}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isHovered ? 5.5 : 3.5}
                  fill={isHovered ? "#A0CCF8" : strokeColor}
                  stroke="#0F1B26"
                  strokeWidth="1.5"
                />
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={14}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}
        </svg>
        <div className="mt-1 flex justify-between px-1 text-[10px] text-zinc-500">
          <span>{points[0]?.label}</span>
          {points.length > 2 && (
            <span>{points[Math.floor(points.length / 2)]?.label}</span>
          )}
          <span>{points[points.length - 1]?.label}</span>
        </div>
      </div>
    </div>
  );
}

export function BarComparisonChart({
  bars,
  currencySymbol,
  emptyText = "No records for this period",
}: {
  bars: Array<{ label: string; value: number; note?: string }>;
  currencySymbol: string;
  emptyText?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (bars.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-[#3E4C59]/65 text-xs text-zinc-500">
        {emptyText}
      </div>
    );
  }

  const maxVal = Math.max(...bars.map((b) => b.value), 1);
  const active = hoveredIdx !== null ? bars[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex h-5 items-center justify-between text-xs">
        <span className="text-zinc-400">
          {active ? `${active.label}${active.note ? ` · ${active.note}` : ""}` : "Hover a bar for details"}
        </span>
        <span className="font-semibold text-[#57A4F2] tabular-nums">
          {active ? formatMoney(active.value, currencySymbol) : ""}
        </span>
      </div>
      <div className="flex h-40 items-end gap-1.5 sm:gap-2 rounded-xl border border-[#3E4C59]/45 bg-[#1F2933]/75 px-3 pb-3 pt-5">
        {bars.map((bar, idx) => {
          const pct = Math.max(4, Math.round((bar.value / maxVal) * 100));
          const isActive = hoveredIdx === idx;
          return (
            <div
              key={`${bar.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="flex flex-1 flex-col items-center justify-end gap-1.5 h-full cursor-pointer group"
            >
              <div className="flex w-full flex-1 items-end justify-center">
                <div
                  className={`w-full max-w-[34px] rounded-t-md transition-all ${
                    isActive
                      ? "bg-[#A0CCF8]"
                      : bar.value > 0
                        ? "bg-gradient-to-t from-[#0E33F3] to-[#57A4F2]"
                        : "bg-white/10"
                  }`}
                  style={{ height: `${bar.value > 0 ? pct : 3}%` }}
                />
              </div>
              <span className="max-w-full truncate text-[10px] text-zinc-400 group-hover:text-zinc-100">
                {bar.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const SLICE_COLORS = [
  "#0E33F3",
  "#57A4F2",
  "#A0CCF8",
  "#37ABFF",
  "#6C7CFF",
  "#34D399",
];

export function DonutBreakdownChart({
  slices,
  currencySymbol,
  centerLabel,
  centerValue,
}: {
  slices: Array<{ label: string; value: number }>;
  currencySymbol: string;
  centerLabel: string;
  centerValue: string;
}) {
  const nonZero = slices.filter((s) => s.value > 0);
  const total = nonZero.reduce((s, x) => s + x.value, 0);

  if (total <= 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-[#3E4C59]/65 text-xs text-zinc-500">
        Add entries to view distribution
      </div>
    );
  }

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const segments = nonZero.reduce<
    Array<{
      label: string;
      dashArray: string;
      dashOffset: number;
      color: string;
    }>
  >((acc, slice, idx) => {
    const len = (slice.value / total) * circumference;
    const prevOffset =
      acc.length > 0
        ? acc[acc.length - 1].dashOffset -
          Number(acc[acc.length - 1].dashArray.split(" ")[0])
        : 0;
    acc.push({
      label: slice.label,
      dashArray: `${len} ${circumference - len}`,
      dashOffset: prevOffset,
      color: SLICE_COLORS[idx % SLICE_COLORS.length],
    });
    return acc;
  }, []);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90">
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="16"
          />
          {segments.map((seg) => (
            <circle
              key={seg.label}
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth="16"
              strokeDasharray={seg.dashArray}
              strokeDashoffset={seg.dashOffset}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <span className="text-[10px] uppercase tracking-wider text-zinc-400">
            {centerLabel}
          </span>
          <span className="mt-0.5 text-sm font-bold text-white tabular-nums">
            {centerValue}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2">
        {nonZero.slice(0, 6).map((slice, idx) => {
          const pct = Math.round((slice.value / total) * 100);
          return (
            <div
              key={slice.label}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: SLICE_COLORS[idx % SLICE_COLORS.length],
                  }}
                />
                <span className="truncate text-zinc-300">{slice.label}</span>
              </div>
              <span className="shrink-0 font-medium text-zinc-100 tabular-nums">
                {formatMoney(slice.value, currencySymbol)}{" "}
                <span className="text-zinc-500">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

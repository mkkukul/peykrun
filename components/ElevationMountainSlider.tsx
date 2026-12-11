"use client";

import { useRef, useState } from "react";
import { Mountain } from "lucide-react";
import { Lang } from "@/lib/types";
import { t } from "@/lib/i18n";

interface ElevationMountainSliderProps {
  lang: Lang;
  value: number; // meters D+
  max?: number;
  onChange: (meters: number) => void;
}

// Piecewise linear ridge points from base (left) to summit (right)
const RIDGE_POINTS: Array<[number, number]> = [
  [44, 182],
  [125, 162],
  [195, 134],
  [275, 118],
  [355, 82],
  [425, 62],
  [496, 36],
];

function pointAlongRidge(progress: number): { x: number; y: number; pathUpTo: string } {
  const clamped = Math.max(0, Math.min(1, progress));
  const segCount = RIDGE_POINTS.length - 1;
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;

  const [x1, y1] = RIDGE_POINTS[idx];
  const [x2, y2] = RIDGE_POINTS[idx + 1];
  const x = x1 + (x2 - x1) * localT;
  const y = y1 + (y2 - y1) * localT;

  const pts = RIDGE_POINTS.slice(0, idx + 1)
    .map(([px, py]) => `${px},${py}`)
    .join(" L ");
  const pathUpTo = `M ${pts} L ${x.toFixed(1)},${y.toFixed(1)}`;
  return { x, y, pathUpTo };
}

export function ElevationMountainSlider({
  lang,
  value,
  max = 6000,
  onChange,
}: ElevationMountainSliderProps) {
  const copy = t(lang);
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState(false);

  const safeVal = Math.max(0, Math.min(max, Math.round(value)));
  const progress = safeVal / max;
  const runnerPos = pointAlongRidge(progress);
  const flagPlanted = safeVal >= 200;
  const summitReached = progress >= 0.85;

  const updateFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const minX = (44 / 560) * rect.width;
    const maxX = (496 / 560) * rect.width;
    const relX = clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, (relX - minX) / (maxX - minX)));
    const meters = Math.round((ratio * max) / 50) * 50;
    onChange(meters);
  };

  const fullRidgeD = `M ${RIDGE_POINTS.map(([x, y]) => `${x},${y}`).join(" L ")}`;
  const mountainFillD = `${fullRidgeD} L 540,182 L 540,210 L 20,210 L 20,182 Z`;

  return (
    <div className="rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-4 shadow-2xs">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#0A2463]">
            <Mountain className="h-4 w-4 text-[#FF6B00]" />
            {copy.mountainTitle}
          </h4>
          <p className="text-[11px] text-slate-500">{copy.mountainHint}</p>
        </div>

        {/* Exact Numeric Meter Input synced with mountain */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-slate-500">D+</span>
          <input
            type="number"
            min={0}
            max={max}
            step={50}
            value={safeVal}
            data-testid="elevation-number-input"
            onChange={(e) => {
              const num = Number(e.target.value);
              if (Number.isFinite(num)) {
                onChange(Math.max(0, Math.min(max, Math.round(num))));
              }
            }}
            className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-right font-display text-sm font-extrabold text-[#0A2463] focus:border-[#FF6B00] focus:outline-none"
          />
          <span className="text-xs font-bold text-[#FF6B00]">m</span>
        </div>
      </div>

      {/* Interactive Mountain SVG */}
      <div className="relative select-none touch-none">
        <svg
          ref={svgRef}
          viewBox="0 0 560 212"
          data-testid="mountain-elevation-svg"
          role="slider"
          aria-label={copy.mountainTitle}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={safeVal}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowUp") {
              e.preventDefault();
              onChange(Math.min(max, safeVal + 100));
            } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
              e.preventDefault();
              onChange(Math.max(0, safeVal - 100));
            }
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragging(true);
            updateFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            updateFromClientX(e.clientX);
          }}
          onPointerUp={(e) => {
            if (dragging) {
              e.currentTarget.releasePointerCapture(e.pointerId);
              setDragging(false);
            }
          }}
          className="h-44 w-full cursor-grab active:cursor-grabbing sm:h-48"
        >
          <defs>
            <linearGradient id="peykMountainSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EFF6FF" />
              <stop offset="100%" stopColor="#FFFFFF" />
            </linearGradient>
            <linearGradient id="peykMountainBody" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0A2463" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id="peykTrailGlow" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FF6B00" />
              <stop offset="100%" stopColor="#FF9E44" />
            </linearGradient>
          </defs>

          {/* Sky backdrop */}
          <rect x="0" y="0" width="560" height="212" rx="14" fill="url(#peykMountainSky)" />

          {/* Contour altitude lines */}
          {[
            { y: 182, label: "0m" },
            { y: 145, label: "1500m" },
            { y: 108, label: "3000m" },
            { y: 72, label: "4500m" },
            { y: 36, label: "6000m" },
          ].map((line) => (
            <g key={line.label}>
              <line
                x1="28"
                y1={line.y}
                x2="540"
                y2={line.y}
                stroke="#CBD5E1"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x="8"
                y={line.y + 3}
                fontSize="9"
                fontWeight="700"
                fill="#64748B"
              >
                {line.label}
              </text>
            </g>
          ))}

          {/* Background decorative peak */}
          <path
            d="M 150,182 L 255,95 L 330,130 L 420,54 L 540,182 Z"
            fill="#0A2463"
            opacity="0.1"
          />

          {/* Main mountain silhouette */}
          <path d={mountainFillD} fill="url(#peykMountainBody)" />

          {/* Snow cap highlight near summit */}
          <path
            d="M 458,50 L 496,36 L 516,74 L 494,65 L 478,72 Z"
            fill="#FFFFFF"
            opacity="0.78"
          />

          {/* Unclimbed ridge path */}
          <path
            d={fullRidgeD}
            fill="none"
            stroke="#0A2463"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.35"
          />

          {/* Climbed energetic orange trail */}
          <path
            d={runnerPos.pathUpTo}
            fill="none"
            stroke="url(#peykTrailGlow)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Summit Peak Flag (always subtly outlined; brightly planted when high/summit) */}
          <g
            transform="translate(496, 36)"
            className={summitReached ? "animate-flag-pop" : ""}
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="-24"
              stroke={summitReached ? "#FF6B00" : "#0A2463"}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <polygon
              points="0,-24 19,-18 0,-11"
              fill={summitReached ? "#FF6B00" : "#94A3B8"}
              className={summitReached ? "animate-flag-wave" : ""}
            />
          </g>

          {/* Planted Runner Summit Flag at current elevation */}
          {flagPlanted && (
            <g
              key={Math.floor(safeVal / 500)}
              transform={`translate(${runnerPos.x + 14}, ${runnerPos.y})`}
              className="animate-flag-pop"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="-18"
                stroke="#0A2463"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <polygon
                points="0,-18 14,-13.5 0,-9"
                fill="#FF6B00"
                className="animate-flag-wave"
              />
            </g>
          )}

          {/* Draggable Runner Token */}
          <g
            transform={`translate(${runnerPos.x}, ${runnerPos.y})`}
            style={{ transition: dragging ? "none" : "transform 0.18s ease-out" }}
          >
            {/* Outer pulse halo */}
            <circle
              cx="0"
              cy="0"
              r={dragging ? "22" : "18"}
              fill="#FF6B00"
              opacity={dragging ? "0.28" : "0.16"}
            />
            {/* Token circle */}
            <circle
              cx="0"
              cy="0"
              r="14"
              fill="#0A2463"
              stroke="#FF6B00"
              strokeWidth="3"
            />
            {/* Stylized Runner Silhouette inside token */}
            <circle cx="2" cy="-5.5" r="2.3" fill="#FFFFFF" />
            <path
              d="M -3,-1.5 L 1.5,-2 L 5,0.5 M 1.5,-2 L -0.5,3 L -4.5,5.5 M -0.5,3 L 4,5.5"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />

            {/* Floating Altitude Pill above runner */}
            <g transform="translate(0, -28)">
              <rect
                x="-36"
                y="-11"
                width="72"
                height="20"
                rx="10"
                fill="#0A2463"
              />
              <text
                x="0"
                y="2.5"
                textAnchor="middle"
                fontSize="10"
                fontWeight="800"
                fill="#FFFFFF"
              >
                +{safeVal}m D+
              </text>
            </g>
          </g>
        </svg>
      </div>

      {/* Quick elevation presets */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
        {[0, 500, 1200, 2000, 3200, 4500].map((presetM) => (
          <button
            key={presetM}
            type="button"
            onClick={() => onChange(presetM)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
              Math.abs(safeVal - presetM) <= 50
                ? "bg-[#FF6B00] text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            +{presetM}m
          </button>
        ))}
      </div>
    </div>
  );
}

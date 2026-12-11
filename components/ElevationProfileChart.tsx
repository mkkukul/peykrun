"use client";

import { useState } from "react";
import { Mountain, TrendingUp, ArrowDownRight, Flag } from "lucide-react";
import { GpxRouteData, Lang } from "@/lib/types";

interface ElevationProfileChartProps {
  lang: Lang;
  route: GpxRouteData;
}

export function ElevationProfileChart({ lang, route }: ElevationProfileChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const pts = route.points;
  if (!pts || pts.length < 2) return null;

  const width = 620;
  const height = 190;
  const padL = 44;
  const padR = 16;
  const padT = 22;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxKm = Math.max(0.1, pts[pts.length - 1].km);
  const minEle = Math.min(...pts.map((p) => p.ele));
  const maxEle = Math.max(...pts.map((p) => p.ele));
  const eleSpan = Math.max(50, maxEle - minEle);

  const mapX = (km: number) => padL + (km / maxKm) * innerW;
  const mapY = (ele: number) => padT + innerH - ((ele - minEle) / eleSpan) * innerH;

  let peakIdx = 0;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].ele > pts[peakIdx].ele) peakIdx = i;
  }

  const lineCoords = pts.map((p) => `${mapX(p.km).toFixed(1)},${mapY(p.ele).toFixed(1)}`);
  const linePath = `M ${lineCoords.join(" L ")}`;
  const areaPath = `${linePath} L ${mapX(maxKm).toFixed(1)},${(padT + innerH).toFixed(1)} L ${padL},${(padT + innerH).toFixed(1)} Z`;

  const activePoint = hoverIndex !== null ? pts[hoverIndex] : null;

  return (
    <div
      data-testid="gpx-elevation-chart"
      className="rounded-2xl border border-[#0A2463]/20 bg-white p-4 shadow-xs"
    >
      {/* Metrics Strip */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-extrabold text-[#0A2463]">
              {route.routeName}
            </span>
            {route.maxElevationM >= 2000 && (
              <span className="rounded-full bg-[#FF6B00] px-2 py-0.5 text-[10px] font-bold text-white">
                2.000m+ ({route.maxElevationM}m)
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500">{route.fileName}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#0A2463]/8 px-2.5 py-1 text-[#0A2463]">
            <Flag className="h-3.5 w-3.5 text-[#FF6B00]" />
            {route.distanceKm} km
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2.5 py-1 text-[#FF6B00]">
            <TrendingUp className="h-3.5 w-3.5" />
            +{route.elevationGainM}m D+
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
            <ArrowDownRight className="h-3.5 w-3.5" />
            -{route.elevationLossM}m D-
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
            <Mountain className="h-3.5 w-3.5 text-[#0A2463]" />
            {route.minElevationM}–{route.maxElevationM}m
          </span>
        </div>
      </div>

      {/* SVG Elevation Profile */}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-44 w-full select-none"
        onMouseLeave={() => setHoverIndex(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * width;
          const ratio = Math.max(0, Math.min(1, (relX - padL) / innerW));
          const idx = Math.round(ratio * (pts.length - 1));
          setHoverIndex(idx);
        }}
      >
        <defs>
          <linearGradient id="gpxAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF6B00" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#0A2463" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0A2463" stopOpacity="0.03" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.5, 1].map((frac) => {
          const eleVal = Math.round(minEle + eleSpan * frac);
          const y = mapY(eleVal);
          return (
            <g key={frac}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                fontSize="9"
                fontWeight="700"
                fill="#64748B"
              >
                {eleVal}m
              </text>
            </g>
          );
        })}

        {/* Area & Stroke */}
        <path d={areaPath} fill="url(#gpxAreaFill)" />
        <path
          d={linePath}
          fill="none"
          stroke="#0A2463"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Peak marker */}
        <g transform={`translate(${mapX(pts[peakIdx].km)}, ${mapY(pts[peakIdx].ele)})`}>
          <circle r="4" fill="#FF6B00" stroke="#FFFFFF" strokeWidth="1.5" />
          <text
            y="-8"
            textAnchor="middle"
            fontSize="9"
            fontWeight="800"
            fill="#FF6B00"
          >
            {pts[peakIdx].ele}m
          </text>
        </g>

        {/* Hover Crosshair */}
        {activePoint && (
          <g>
            <line
              x1={mapX(activePoint.km)}
              y1={padT}
              x2={mapX(activePoint.km)}
              y2={padT + innerH}
              stroke="#FF6B00"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            <circle
              cx={mapX(activePoint.km)}
              cy={mapY(activePoint.ele)}
              r="5"
              fill="#0A2463"
              stroke="#FF6B00"
              strokeWidth="2"
            />
            <rect
              x={Math.min(width - 115, Math.max(padL, mapX(activePoint.km) - 48))}
              y="4"
              width="98"
              height="18"
              rx="6"
              fill="#0A2463"
            />
            <text
              x={Math.min(width - 66, Math.max(padL + 49, mapX(activePoint.km) + 1))}
              y="16"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="800"
              fill="#FFFFFF"
            >
              {activePoint.km} km • {activePoint.ele}m
            </text>
          </g>
        )}

        {/* X-Axis distance ticks */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const kmVal = +(maxKm * frac).toFixed(1);
          const x = mapX(kmVal);
          return (
            <text
              key={frac}
              x={x}
              y={height - 6}
              textAnchor="middle"
              fontSize="9"
              fontWeight="700"
              fill="#64748B"
            >
              {kmVal} {lang === "tr" ? "km" : "km"}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

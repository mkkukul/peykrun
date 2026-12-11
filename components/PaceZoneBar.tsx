"use client";

import { useState } from "react";
import { Gauge } from "lucide-react";
import { Lang, PaceZonesMap, SurfaceOption } from "@/lib/types";

interface PaceZoneBarProps {
  lang: Lang;
  paces: PaceZonesMap;
  surface: SurfaceOption;
}

export function PaceZoneBar({ lang, paces, surface }: PaceZoneBarProps) {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const paceUnit = lang === "tr" ? "dk/km" : "min/km";

  const zones = [
    {
      id: "easy",
      code: "Z1–Z2",
      name: lang === "tr" ? "Sohbet" : "Conversational",
      effort: "60–72%",
      pace: paces.easy.targetRange,
      widthPct: 34,
      colorClass: "bg-emerald-500",
      pillClass: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200",
      desc:
        lang === "tr"
          ? "Yanındakiyle rahatça konuşabileceğin aerobik temel ve uzun koşu bölgesi."
          : "Comfortable conversational aerobic foundation and long-run zone.",
    },
    {
      id: "tempo",
      code: "Z3",
      name: lang === "tr" ? "Tempo" : "Tempo",
      effort: "75–85%",
      pace: paces.tempo.targetRange,
      widthPct: 24,
      colorClass: "bg-amber-500",
      pillClass: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200",
      desc:
        lang === "tr"
          ? "10K–15K yarış ritmine yakın sürdürülebilir hız ve laktik tolerans bölgesi."
          : "Sustained effort near 10K–15K rhythm building lactate tolerance.",
    },
    {
      id: "threshold",
      code: "Z4",
      name: lang === "tr" ? "Eşik / İnterval" : "Threshold / Int.",
      effort: "88–95%",
      pace: paces.interval.targetRange,
      widthPct: 21,
      colorClass: "bg-[#FF6B00]",
      pillClass: "border-orange-300 bg-orange-50 text-[#FF6B00] dark:border-orange-800 dark:bg-orange-950/60 dark:text-orange-200",
      desc:
        lang === "tr"
          ? "Kısa ve yüksek yoğunluklu tekrarlar (200m–3000m); aralarda nabız düşüren jog."
          : "High-intensity speed repeats (200m–3000m) with jog/walk HR recovery.",
    },
    {
      id: "hill",
      code: "Z5",
      name: lang === "tr" ? "Yokuş" : "Hills / Climb",
      effort: "D+ Güç",
      pace: paces.uphillClimb.targetRange,
      widthPct: 21,
      colorClass: "bg-[#0A2463]",
      pillClass: "border-blue-300 bg-blue-50 text-[#0A2463] dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200",
      desc:
        lang === "tr"
          ? `Tırmanış temposu ${paces.uphillClimb.targetRange} • Teknik iniş ${paces.downhillTech.targetRange} ${paceUnit}. Dik eğimde power-hike.`
          : `Climb pace ${paces.uphillClimb.targetRange} • Tech descent ${paces.downhillTech.targetRange} ${paceUnit}. Power-hike steep grades.`,
    },
  ];

  const active = zones[activeIdx];

  return (
    <section
      data-testid="pace-zone-bar"
      className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Gauge className="h-4 w-4 text-[#FF6B00]" />
          <h3 className="font-display text-sm font-extrabold text-[#0A2463] dark:text-white">
            {lang === "tr"
              ? "Renkli Tempo Bölgeleri (Zone Bar)"
              : "Color-Coded Pace Zones (Zone Bar)"}
          </h3>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-bold">
          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[#0A2463] dark:bg-slate-800 dark:text-blue-200">
            10K: {paces.tenKPaceFormatted} {paceUnit}
          </span>
          {surface === "altitude" && (
            <span className="rounded-lg bg-[#FF6B00] px-2 py-0.5 text-white">
              2.000m+ (-%20)
            </span>
          )}
        </div>
      </div>

      {/* Multi-segment Colored Zone Strip */}
      <div className="flex h-11 w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
        {zones.map((z, i) => (
          <button
            key={z.id}
            type="button"
            onClick={() => setActiveIdx(i)}
            style={{ width: `${z.widthPct}%` }}
            className={`relative flex flex-col items-center justify-center px-1 text-white transition-all cursor-pointer ${
              z.colorClass
            } ${activeIdx === i ? "ring-2 ring-inset ring-white brightness-105" : "opacity-85 hover:opacity-100"}`}
          >
            <span className="text-[10px] font-extrabold tracking-wide leading-none">
              {z.name}
            </span>
            <span className="mt-0.5 text-[10px] font-bold opacity-95 tabular-nums leading-none">
              {z.pace}
            </span>
          </button>
        ))}
      </div>

      {/* 4 Zone Legend Cards */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {zones.map((z, i) => (
          <button
            key={z.id}
            type="button"
            onClick={() => setActiveIdx(i)}
            className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
              activeIdx === i
                ? z.pillClass
                : "border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300"
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-bold">
              <span>{z.code} • {z.name}</span>
              <span className="opacity-75">{z.effort}</span>
            </div>
            <div className="mt-0.5 font-display text-xs font-extrabold tabular-nums">
              {z.pace} <span className="font-sans text-[10px] font-medium opacity-75">{paceUnit}</span>
            </div>
          </button>
        ))}
      </div>

      <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">
        <span className="font-bold text-[#0A2463] dark:text-[#FF6B00]">{active.name}:</span>{" "}
        {active.desc}
      </p>
    </section>
  );
}

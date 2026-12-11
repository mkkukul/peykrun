"use client";

import { useMemo, useState } from "react";
import { Calculator, Mountain } from "lucide-react";
import {
  calculatePaceZones,
  formatPaceSeconds,
} from "@/lib/paceCalculator";
import { Lang } from "@/lib/types";

interface PaceCalculatorToolProps {
  lang: Lang;
  initialDistanceKm?: number;
  initialElevM?: number;
  initialTenKSeconds?: number;
}

const PRESET_DISTANCES = [
  { label: "5K", km: 5 },
  { label: "10K", km: 10 },
  { label: "21.1K", km: 21.1 },
  { label: "42.2K", km: 42.2 },
  { label: "50K", km: 50 },
  { label: "64K", km: 64 },
  { label: "100K", km: 100 },
];

function formatSecToHMS(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s
    .toString()
    .padStart(2, "0")}`;
}

export function PaceCalculatorTool({
  lang,
  initialDistanceKm = 21.1,
  initialElevM = 350,
  initialTenKSeconds = 3000,
}: PaceCalculatorToolProps) {
  const [mode, setMode] = useState<"paceToTime" | "timeToPace">("paceToTime");
  const [distanceKm, setDistanceKm] = useState<number>(initialDistanceKm);
  const [elevM, setElevM] = useState<number>(initialElevM);
  const [isAltitude, setIsAltitude] = useState<boolean>(false);

  // Pace input (min & sec per km)
  const [paceMin, setPaceMin] = useState<number>(Math.floor(initialTenKSeconds / 600));
  const [paceSec, setPaceSec] = useState<number>(Math.round((initialTenKSeconds / 10) % 60));

  // Target time input (hours, mins)
  const [targetHours, setTargetHours] = useState<number>(2);
  const [targetMins, setTargetMins] = useState<number>(0);

  const paceUnit = lang === "tr" ? "dk/km" : "min/km";

  const result = useMemo(() => {
    const safeDist = Math.max(1, distanceKm);
    const effortKm = safeDist + (Math.max(0, elevM) / 100) * 0.85;
    const altMult = isAltitude ? 1.2 : 1.0;

    if (mode === "paceToTime") {
      const basePaceSec = Math.max(150, paceMin * 60 + paceSec);
      const flatTimeSec = basePaceSec * safeDist;
      const trailTimeSec = basePaceSec * effortKm * altMult;
      const effPaceSec = trailTimeSec / safeDist;
      const tenKApproxSec = Math.max(32 * 60, Math.min(90 * 60, basePaceSec * 10));
      const zones = calculatePaceZones(
        tenKApproxSec,
        isAltitude ? "altitude" : elevM >= 350 ? "trail" : "road",
        0,
        safeDist,
        elevM
      );
      return {
        primaryLabel: lang === "tr" ? "Parkur Tahmini Süre" : "Course Est. Finish",
        primaryValue: formatSecToHMS(trailTimeSec),
        secondaryLabel: lang === "tr" ? "Düz Zemin Süresi" : "Flat Equivalent",
        secondaryValue: formatSecToHMS(flatTimeSec),
        effectivePace: `${formatPaceSeconds(effPaceSec)} ${paceUnit}`,
        zones,
        splits: [5, 10, 21.1, 42.2, safeDist]
          .filter((s, i, arr) => s <= safeDist && arr.indexOf(s) === i)
          .map((s) => ({
            km: s,
            time: formatSecToHMS((trailTimeSec / safeDist) * s),
          })),
      };
    }

    const totalTargetSec = Math.max(600, targetHours * 3600 + targetMins * 60);
    const reqPaceSec = totalTargetSec / safeDist;
    const flatEquivPaceSec = totalTargetSec / (effortKm * altMult);
    const tenKApproxSec = Math.max(32 * 60, Math.min(90 * 60, flatEquivPaceSec * 10));
    const zones = calculatePaceZones(
      tenKApproxSec,
      isAltitude ? "altitude" : elevM >= 350 ? "trail" : "road",
      0,
      safeDist,
      elevM
    );

    return {
      primaryLabel: lang === "tr" ? "Gereken Ortalama Tempo" : "Required Avg Pace",
      primaryValue: `${formatPaceSeconds(reqPaceSec)} ${paceUnit}`,
      secondaryLabel: lang === "tr" ? "Efor Eşdeğeri (Düz)" : "Flat Effort Equiv.",
      secondaryValue: `${formatPaceSeconds(flatEquivPaceSec)} ${paceUnit}`,
      effectivePace: `${formatPaceSeconds(reqPaceSec)} ${paceUnit}`,
      zones,
      splits: [5, 10, 21.1, 42.2, safeDist]
        .filter((s, i, arr) => s <= safeDist && arr.indexOf(s) === i)
        .map((s) => ({
          km: s,
          time: formatSecToHMS(reqPaceSec * s),
        })),
    };
  }, [mode, distanceKm, elevM, isAltitude, paceMin, paceSec, targetHours, targetMins, lang, paceUnit]);

  return (
    <div data-testid="pace-calculator-tool" className="space-y-4">
      {/* Mode Switch */}
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setMode("paceToTime")}
          className={`rounded-lg py-2 text-xs font-bold transition cursor-pointer ${
            mode === "paceToTime"
              ? "bg-[#0A2463] text-white shadow-xs"
              : "text-slate-600 dark:text-slate-300"
          }`}
        >
          {lang === "tr" ? "Tempodan Süre Hesapla" : "Pace → Finish Time"}
        </button>
        <button
          type="button"
          onClick={() => setMode("timeToPace")}
          className={`rounded-lg py-2 text-xs font-bold transition cursor-pointer ${
            mode === "timeToPace"
              ? "bg-[#0A2463] text-white shadow-xs"
              : "text-slate-600 dark:text-slate-300"
          }`}
        >
          {lang === "tr" ? "Süreden Tempo Hesapla" : "Finish Time → Pace"}
        </button>
      </div>

      {/* Distance Presets */}
      <div className="flex flex-wrap gap-1.5">
        {PRESET_DISTANCES.map((d) => (
          <button
            key={d.label}
            type="button"
            onClick={() => setDistanceKm(d.km)}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              distanceKm === d.km
                ? "bg-[#FF6B00] text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      {/* Inputs Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {lang === "tr" ? "Mesafe (km)" : "Distance (km)"}
          </label>
          <input
            type="number"
            min={1}
            max={250}
            step={0.1}
            value={distanceKm}
            onChange={(e) => setDistanceKm(Number(e.target.value) || 1)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-display text-sm font-extrabold text-[#0A2463] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {lang === "tr" ? "İrtifa Kazanımı (D+ m)" : "Elevation Gain (D+ m)"}
          </label>
          <input
            type="number"
            min={0}
            max={10000}
            step={50}
            value={elevM}
            onChange={(e) => setElevM(Math.max(0, Number(e.target.value) || 0))}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-display text-sm font-extrabold text-[#0A2463] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={() => setIsAltitude((v) => !v)}
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl border-2 py-2 text-xs font-bold transition cursor-pointer ${
              isAltitude
                ? "border-[#FF6B00] bg-[#FF6B00] text-white"
                : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            }`}
          >
            <Mountain className="h-4 w-4" />
            2.000m+ (-%20)
          </button>
        </div>
      </div>

      {/* Mode Specific Input */}
      {mode === "paceToTime" ? (
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {lang === "tr" ? "Hedef Tempo (Dakika)" : "Target Pace (Min)"}
            </label>
            <input
              type="number"
              min={3}
              max={12}
              value={paceMin}
              onChange={(e) => setPaceMin(Math.max(3, Math.min(12, Number(e.target.value) || 5)))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-display text-sm font-extrabold text-[#0A2463] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {lang === "tr" ? "Hedef Tempo (Saniye)" : "Target Pace (Sec)"}
            </label>
            <input
              type="number"
              min={0}
              max={59}
              value={paceSec}
              onChange={(e) => setPaceSec(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-display text-sm font-extrabold text-[#0A2463] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {lang === "tr" ? "Hedef Süre (Saat)" : "Target Time (Hours)"}
            </label>
            <input
              type="number"
              min={0}
              max={48}
              value={targetHours}
              onChange={(e) => setTargetHours(Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-display text-sm font-extrabold text-[#0A2463] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {lang === "tr" ? "Hedef Süre (Dakika)" : "Target Time (Mins)"}
            </label>
            <input
              type="number"
              min={0}
              max={59}
              value={targetMins}
              onChange={(e) => setTargetMins(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-display text-sm font-extrabold text-[#0A2463] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
        </div>
      )}

      {/* Results Banner */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl bg-[#0A2463] p-4 text-white sm:grid-cols-3">
        <div>
          <div className="text-[10px] font-bold uppercase text-blue-200">
            {result.primaryLabel}
          </div>
          <div
            data-testid="calc-primary-result"
            className="mt-1 font-display text-2xl font-extrabold text-[#FF6B00] tabular-nums"
          >
            {result.primaryValue}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase text-blue-200">
            {result.secondaryLabel}
          </div>
          <div className="mt-1 font-display text-lg font-extrabold text-white tabular-nums">
            {result.secondaryValue}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase text-blue-200">
            {lang === "tr" ? "Yokuş / İniş" : "Climb / Descent"}
          </div>
          <div className="mt-1 text-xs font-bold text-blue-100 tabular-nums">
            ▲ {result.zones.uphillClimb.targetRange} • ▼ {result.zones.downhillTech.targetRange}
          </div>
        </div>
      </div>

      {/* Key Split Checkpoints */}
      <div>
        <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#0A2463] dark:text-blue-200">
          <Calculator className="h-3.5 w-3.5 text-[#FF6B00]" />
          {lang === "tr" ? "Ara Geçiş Süreleri (Splits)" : "Key Checkpoint Splits"}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {result.splits.map((sp) => (
            <div
              key={sp.km}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800"
            >
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                {sp.km} km
              </div>
              <div className="font-display text-xs font-extrabold text-[#0A2463] dark:text-white tabular-nums">
                {sp.time}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

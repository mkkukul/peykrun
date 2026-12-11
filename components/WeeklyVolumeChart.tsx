"use client";

import { Lang, TrainingWeek } from "@/lib/types";
import { t } from "@/lib/i18n";
import { Mountain, Flame, Trophy } from "lucide-react";

interface WeeklyVolumeChartProps {
  lang: Lang;
  weeks: TrainingWeek[];
  peakWeekKm: number;
  selectedWeek: number;
  onSelectWeek: (weekNumber: number) => void;
  completedIds: Record<string, boolean>;
}

export function WeeklyVolumeChart({
  lang,
  weeks,
  peakWeekKm,
  selectedWeek,
  onSelectWeek,
  completedIds,
}: WeeklyVolumeChartProps) {
  const copy = t(lang);
  const maxKm = Math.max(peakWeekKm, 10);
  const maxElev = Math.max(...weeks.map((w) => w.targetElevationGainM || 0), 100);
  const hasElevation = weeks.some((w) => (w.targetElevationGainM || 0) > 0);
  const activeWeek = weeks.find((w) => w.weekNumber === selectedWeek) ?? weeks[0];

  // Build SVG polyline coordinates for the D+ elevation curve overlay (0..1000 x 0..100 viewBox)
  const elevPoints = weeks.map((w, idx) => {
    const x = ((idx + 0.5) / Math.max(1, weeks.length)) * 1000;
    const pct = (w.targetElevationGainM || 0) / maxElev;
    const y = 92 - pct * 78;
    return { x, y, weekNumber: w.weekNumber, elev: w.targetElevationGainM || 0 };
  });
  const elevPolyline = elevPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <section
      data-testid="weekly-volume-chart"
      className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#0A2463] dark:text-white">
            {copy.chartTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {copy.chartSubtitle}
          </p>
        </div>

        {/* Phase Periodization Ratio Pill */}
        {activeWeek && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
            <span className="font-bold text-[#0A2463] dark:text-blue-200">
              {activeWeek.phaseLabel[lang]}:
            </span>
            <span className="rounded bg-[#0A2463] px-1.5 py-0.5 text-[11px] font-bold text-white">
              %{activeWeek.ratios.endurance} {copy.phaseEndurance}
            </span>
            <span className="rounded bg-[#FF6B00] px-1.5 py-0.5 text-[11px] font-bold text-white">
              %{activeWeek.ratios.speedTempo} {copy.phaseSpeed}
            </span>
            <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[11px] font-bold text-white">
              %{activeWeek.ratios.strengthHills} {copy.phaseStrength}
            </span>
          </div>
        )}
      </div>

      {/* Dual Chart: Clickable KM Bars + Overlaid D+ Elevation Line & Secondary D+ Bar */}
      <div className="overflow-x-auto pb-2">
        <div className="relative min-w-[580px]">
          {/* D+ Elevation Polyline Overlay */}
          {hasElevation && (
            <svg
              viewBox="0 0 1000 100"
              preserveAspectRatio="none"
              data-testid="chart-elevation-line"
              className="pointer-events-none absolute inset-x-0 top-9 z-10 h-[138px] w-full overflow-visible"
            >
              <polyline
                points={elevPolyline}
                fill="none"
                stroke="#FF6B00"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="6 3"
              />
              {elevPoints.map((p) => (
                <circle
                  key={p.weekNumber}
                  cx={p.x}
                  cy={p.y}
                  r={p.weekNumber === selectedWeek ? "6.5" : "4"}
                  fill={p.weekNumber === selectedWeek ? "#FFFFFF" : "#FF6B00"}
                  stroke="#FF6B00"
                  strokeWidth={p.weekNumber === selectedWeek ? "3" : "1.5"}
                />
              ))}
            </svg>
          )}

          <div
            className="flex items-end gap-2 pt-8"
            style={{ height: 245 }}
          >
            {weeks.map((week) => {
              const isSelected = week.weekNumber === selectedWeek;
              const kmHeightPct = Math.max(14, Math.round((week.totalKm / maxKm) * 100));
              const elevHeightPct = hasElevation
                ? Math.max(8, Math.round(((week.targetElevationGainM || 0) / maxElev) * 100))
                : 0;
              const runnableDays = week.days.filter((d) => d.type !== "rest");
              const doneCount = runnableDays.filter((d) => completedIds[d.id]).length;
              const allDone = runnableDays.length > 0 && doneCount === runnableDays.length;

              let barColor = "bg-[#0A2463]/75 hover:bg-[#0A2463] dark:bg-blue-700/80";
              if (week.phase === "build") {
                barColor = "bg-[#1D4ED8]/80 hover:bg-[#1D4ED8]";
              }
              if (week.isPeak) {
                barColor = "bg-[#0A2463] hover:bg-[#0A2463] dark:bg-blue-600";
              }
              if (week.isTaper) {
                barColor = "bg-slate-400 hover:bg-slate-500 dark:bg-slate-600";
              }
              if (isSelected) {
                barColor = "bg-[#FF6B00] ring-2 ring-[#0A2463] ring-offset-2 dark:ring-white dark:ring-offset-slate-900";
              }

              return (
                <button
                  key={week.weekNumber}
                  type="button"
                  data-testid={`week-bar-${week.weekNumber}`}
                  onClick={() => onSelectWeek(week.weekNumber)}
                  className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 focus:outline-none cursor-pointer"
                  title={`${copy.weekPrefix} ${week.weekNumber}: ${week.totalKm} km${
                    week.targetElevationGainM > 0 ? ` • +${week.targetElevationGainM}m D+` : ""
                  }`}
                >
                  {/* Top km label & icons */}
                  <div className="flex flex-col items-center gap-0.5">
                    <div className="flex items-center gap-0.5">
                      {week.isPeak && (
                        <Flame className="h-3.5 w-3.5 text-[#FF6B00]" />
                      )}
                      {week.isRaceWeek && (
                        <Trophy className="h-3.5 w-3.5 text-[#FF6B00]" />
                      )}
                      {week.isHillBlockWeek && !week.isPeak && (
                        <Mountain className="h-3 w-3 text-[#0A2463] dark:text-blue-300" />
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-extrabold tabular-nums ${
                        isSelected
                          ? "text-[#FF6B00]"
                          : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {week.totalKm}
                    </span>
                  </div>

                  {/* Paired Bars: KM bar + slim D+ bar */}
                  <div className="flex w-full flex-1 items-end gap-0.5">
                    <div
                      className={`relative flex-1 rounded-t-lg transition-all duration-200 ${barColor}`}
                      style={{ height: `${kmHeightPct}%` }}
                    >
                      {allDone && (
                        <span className="absolute inset-x-0 bottom-1 text-center text-[10px] font-bold text-white">
                          ✓
                        </span>
                      )}
                    </div>
                    {hasElevation && (
                      <div
                        className={`w-1.5 rounded-t-md transition-all duration-200 ${
                          isSelected
                            ? "bg-[#0A2463] dark:bg-amber-300"
                            : "bg-[#FF6B00]/55 group-hover:bg-[#FF6B00]"
                        }`}
                        style={{ height: `${elevHeightPct}%` }}
                      />
                    )}
                  </div>

                  {/* Week number & D+ target */}
                  <div className="flex flex-col items-center gap-0.5">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                        isSelected
                          ? "bg-[#0A2463] text-white"
                          : "text-slate-500 group-hover:text-[#0A2463] dark:text-slate-400"
                      }`}
                    >
                      {lang === "tr" ? `H${week.weekNumber}` : `W${week.weekNumber}`}
                    </span>
                    {week.targetElevationGainM > 0 && (
                      <span
                        className={`text-[9px] font-bold tabular-nums ${
                          isSelected
                            ? "text-[#FF6B00]"
                            : "text-slate-400 dark:text-slate-500"
                        }`}
                      >
                        +{week.targetElevationGainM}m
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#0A2463]/75" />
          {lang === "tr" ? "Hacim (km)" : "Volume (km)"}
        </span>
        {hasElevation && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-[#FF6B00]" />
            {lang === "tr" ? "Haftalık D+ İrtifa Çizgisi" : "Weekly D+ Elevation Line"}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" />
          {copy.taperBadge}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#FF6B00]" />
          {copy.selectedWeekLabel}
        </span>
        <span className="inline-flex items-center gap-1">
          <Mountain className="h-3.5 w-3.5 text-[#0A2463] dark:text-blue-300" />
          {copy.hillBlockBadge}
        </span>
        <span className="inline-flex items-center gap-1">
          <Flame className="h-3.5 w-3.5 text-[#FF6B00]" />
          {copy.peakBadge}
        </span>
        <span className="inline-flex items-center gap-1">
          <Trophy className="h-3.5 w-3.5 text-[#FF6B00]" />
          {copy.raceWeekBadge}
        </span>
      </div>
    </section>
  );
}

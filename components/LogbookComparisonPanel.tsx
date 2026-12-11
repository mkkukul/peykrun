"use client";

import { useRef, useState } from "react";
import {
  AlertOctagon,
  BookOpen,
  FileSpreadsheet,
  Printer,
  ShieldAlert,
  TrendingUp,
  Upload,
  Watch,
} from "lucide-react";
import { DAY_LABELS } from "@/lib/i18n";
import { downloadLogbookExcelCsv } from "@/lib/logbookExport";
import {
  generateSampleWatchFitFile,
  parseWatchActivityFile,
} from "@/lib/watchFileParser";
import {
  Lang,
  LogbookAdaptationInfo,
  TrainingPlan,
  WorkoutLogEntry,
} from "@/lib/types";

interface LogbookComparisonPanelProps {
  lang: Lang;
  plan: TrainingPlan;
  basePlan: TrainingPlan;
  logs: Record<string, WorkoutLogEntry>;
  selectedWeek: number;
  adaptations: LogbookAdaptationInfo[];
  painActiveWeeks: number[];
  onSelectWeek: (weekNum: number) => void;
  onQuickSaveWatchLog: (entry: WorkoutLogEntry) => void;
  onPrintLogbook: () => void;
}

export function LogbookComparisonPanel({
  lang,
  plan,
  basePlan,
  logs,
  selectedWeek,
  adaptations,
  painActiveWeeks,
  onSelectWeek,
  onQuickSaveWatchLog,
  onPrintLogbook,
}: LogbookComparisonPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const currentWeek =
    plan.weeks.find((w) => w.weekNumber === selectedWeek) ?? plan.weeks[0];
  const runnableDays = currentWeek.days.filter((d) => d.type !== "rest");

  const [targetWorkoutId, setTargetWorkoutId] = useState<string>(
    runnableDays[0]?.id ?? currentWeek.days[0]?.id ?? ""
  );
  const [watchMsg, setWatchMsg] = useState<string | null>(null);

  const effectiveTargetId = currentWeek.days.some((d) => d.id === targetWorkoutId)
    ? targetWorkoutId
    : runnableDays[0]?.id ?? currentWeek.days[0]?.id ?? "";

  const entries = Object.values(logs);
  const totalActualKm = +(entries.reduce((s, e) => s + e.actualKm, 0)).toFixed(1);
  const totalActualElev = Math.round(
    entries.reduce((s, e) => s + e.actualElevationM, 0)
  );
  const painCount = entries.filter((e) => e.feeling === "pain").length;

  // Weekly planned vs actual comparison series
  const series = basePlan.weeks.map((wk) => {
    const wkLogs = entries.filter((e) => e.weekNumber === wk.weekNumber);
    const actualKm = +(wkLogs.reduce((s, e) => s + e.actualKm, 0)).toFixed(1);
    const hasPain = wkLogs.some((e) => e.feeling === "pain");
    return {
      weekNumber: wk.weekNumber,
      plannedKm: wk.totalKm,
      actualKm,
      hasPain,
    };
  });

  const maxBarKm = Math.max(
    10,
    ...series.map((s) => Math.max(s.plannedKm, s.actualKm))
  );

  const handleWatchFile = async (file: File) => {
    try {
      const summary = await parseWatchActivityFile(file);
      const targetDay =
        currentWeek.days.find((d) => d.id === effectiveTargetId) ??
        runnableDays[0] ??
        currentWeek.days[0];
      if (!targetDay) return;

      onQuickSaveWatchLog({
        workoutId: targetDay.id,
        weekNumber: targetDay.weekNumber,
        day: targetDay.day,
        loggedAt: new Date().toISOString(),
        actualKm: summary.distanceKm,
        actualElevationM: summary.elevationGainM,
        actualDurationMin: summary.durationMin,
        avgPaceStr: summary.avgPaceStr,
        feeling: "good",
        watchSource: summary.device,
        avgHeartRate: summary.avgHeartRate,
      });

      setWatchMsg(
        lang === "tr"
          ? `${summary.fileName} (${summary.distanceKm} km, +${summary.elevationGainM}m D+, ${summary.avgPaceStr} dk/km) → Hafta ${targetDay.weekNumber} ${DAY_LABELS[targetDay.day].tr} defterine işlendi!`
          : `${summary.fileName} (${summary.distanceKm} km, +${summary.elevationGainM}m D+, ${summary.avgPaceStr} min/km) → logged to Week ${targetDay.weekNumber} ${DAY_LABELS[targetDay.day].en}!`
      );
    } catch {
      setWatchMsg(
        lang === "tr"
          ? "Saat dosyası okunamadı (.gpx veya .fit seçin)."
          : "Could not read watch file (choose .gpx or .fit)."
      );
    }
  };

  return (
    <section
      data-testid="logbook-comparison-panel"
      className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"
    >
      {/* Header & Export Actions */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A2463] text-[#FF6B00]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#0A2463] dark:text-white">
              {lang === "tr"
                ? "Dijital Antrenman Defteri & Planlanan vs. Yapılan Karşılaştırma"
                : "Digital Training Logbook & Planned vs. Actual"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === "tr"
                ? "Defter kayıtların ve saat dosyaların (.gpx/.fit) Peykrun kurallarına göre sıradaki haftayı otomatik günceller."
                : "Your logged workouts and watch files (.gpx/.fit) automatically adapt your next week per Peykrun rules."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="export-logbook-excel"
            onClick={() => downloadLogbookExcelCsv(plan, logs, lang)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-600 hover:text-white dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {lang === "tr" ? "Defteri Excel İndir (.csv)" : "Export Excel (.csv)"}
          </button>

          <button
            type="button"
            data-testid="export-logbook-pdf"
            onClick={onPrintLogbook}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A2463] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#0A2463]/90 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-[#FF6B00]" />
            {lang === "tr" ? "Defteri PDF / Yazdır" : "Print / PDF Logbook"}
          </button>
        </div>
      </div>

      {/* Pain Protection Banner if any week has pain */}
      {painActiveWeeks.length > 0 && (
        <div
          data-testid="week-pain-protection-banner"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border-2 border-red-300 bg-red-50 p-3.5 text-xs text-red-950 dark:border-red-800 dark:bg-red-950/60 dark:text-red-100"
        >
          <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <div className="font-display text-sm font-extrabold text-red-700 dark:text-red-300">
              {lang === "tr"
                ? `Koruma Modu Aktif (Hafta ${painActiveWeeks.join(", ")}) — Antrenmanı kes, dinlen ve bir uzmana danış.`
                : `Protection Mode Active (Week ${painActiveWeeks.join(", ")}) — Stop training, rest, and consult a specialist.`}
            </div>
            <p className="mt-1">
              {lang === "tr"
                ? "Ağrı bildirimi nedeniyle ilgili haftanın kalan sert seansları koruma moduna alındı ve sıradaki hafta hacmi otomatik düşürüldü."
                : "Due to logged pain, remaining hard sessions this week shifted to Protection Mode and next week's volume automatically decreased."}
            </p>
          </div>
        </div>
      )}

      {/* Next-Week Auto-Adaptations from Logbook */}
      {adaptations.length > 0 && (
        <div className="mb-4 space-y-2">
          {adaptations.map((ad) => (
            <div
              key={ad.weekNumber}
              data-testid={`logbook-adaptation-w${ad.weekNumber}`}
              className="flex items-start gap-2 rounded-xl border border-orange-200 bg-orange-50/70 px-3.5 py-2.5 text-xs text-slate-800 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-100"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B00]" />
              <span>{ad.message[lang]}</span>
            </div>
          ))}
        </div>
      )}

      {/* Quick Watch File (.gpx / .fit) Importer Strip */}
      <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <Watch className="h-4 w-4 text-[#FF6B00]" />
            <span className="text-xs font-extrabold text-[#0A2463] dark:text-white">
              {lang === "tr"
                ? "Saatten Antrenman Yükle (Garmin / Coros / Suunto / Apple Watch)"
                : "Upload Watch Workout (.GPX / .FIT)"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={effectiveTargetId}
              onChange={(e) => setTargetWorkoutId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#0A2463] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {currentWeek.days.map((d) => (
                <option key={d.id} value={d.id}>
                  H{currentWeek.weekNumber} • {DAY_LABELS[d.day][lang]} ({d.km}K)
                </option>
              ))}
            </select>

            <button
              type="button"
              data-testid="panel-watch-upload-btn"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A2463] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0A2463]/90 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-[#FF6B00]" />
              {lang === "tr" ? ".GPX / .FIT Yükle" : "Upload .GPX / .FIT"}
            </button>

            <button
              type="button"
              data-testid="panel-sample-fit-btn"
              onClick={() => {
                const targetDay = currentWeek.days.find((d) => d.id === effectiveTargetId);
                handleWatchFile(
                  generateSampleWatchFitFile(
                    targetDay?.km || 14,
                    targetDay?.elevationGainM || 320
                  )
                );
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-[#FF6B00]/40 bg-orange-50 px-3 py-1.5 text-xs font-bold text-[#FF6B00] hover:bg-[#FF6B00] hover:text-white dark:bg-orange-950/60 cursor-pointer"
            >
              <Watch className="h-3.5 w-3.5" />
              {lang === "tr" ? "Örnek .FIT Test Et" : "Test Sample .FIT"}
            </button>

            <input
              ref={fileRef}
              type="file"
              accept=".gpx,.fit"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleWatchFile(file);
                e.target.value = "";
              }}
            />
          </div>
        </div>

        {watchMsg && (
          <p
            data-testid="panel-watch-status"
            className="mt-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
          >
            ✓ {watchMsg}
          </p>
        )}
      </div>

      {/* Summary KPIs */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
          <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
            {lang === "tr" ? "Kayıtlı Antrenman" : "Logged Sessions"}
          </div>
          <div
            data-testid="logbook-logged-count"
            className="font-display text-lg font-extrabold text-[#0A2463] dark:text-white tabular-nums"
          >
            {entries.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
          <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
            {lang === "tr" ? "Yapılan Toplam km" : "Actual Total km"}
          </div>
          <div
            data-testid="logbook-actual-km"
            className="font-display text-lg font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums"
          >
            {totalActualKm} km
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
          <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
            {lang === "tr" ? "Yapılan Toplam D+" : "Actual Total D+"}
          </div>
          <div className="flex items-center gap-1 font-display text-lg font-extrabold text-[#FF6B00] tabular-nums">
            <TrendingUp className="h-4 w-4" />+{totalActualElev}m
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
          <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
            {lang === "tr" ? "Ağrı Bildirimi" : "Pain Alerts"}
          </div>
          <div
            className={`font-display text-lg font-extrabold tabular-nums ${
              painCount > 0 ? "text-red-600" : "text-[#0A2463] dark:text-white"
            }`}
          >
            {painCount}
          </div>
        </div>
      </div>

      {/* Planned vs Actual Paired Bar Chart */}
      <div>
        <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
          <span>
            {lang === "tr"
              ? "Planlanan vs. Yapılan Haftalık km Grafiği"
              : "Planned vs. Actual Weekly km Chart"}
          </span>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#0A2463]/35 dark:bg-slate-600" />
              {lang === "tr" ? "Planlanan" : "Planned"}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
              {lang === "tr" ? "Yapılan" : "Actual"}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div
            data-testid="planned-vs-actual-chart"
            className="flex min-w-[540px] items-end gap-2 pt-4"
            style={{ height: 155 }}
          >
            {series.map((s) => {
              const planPct = Math.max(10, Math.round((s.plannedKm / maxBarKm) * 100));
              const actPct =
                s.actualKm > 0
                  ? Math.max(10, Math.round((s.actualKm / maxBarKm) * 100))
                  : 0;
              const isSel = s.weekNumber === selectedWeek;
              return (
                <button
                  key={s.weekNumber}
                  type="button"
                  onClick={() => onSelectWeek(s.weekNumber)}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1 cursor-pointer"
                  title={`H${s.weekNumber}: ${lang === "tr" ? "Plan" : "Plan"} ${s.plannedKm} km / ${lang === "tr" ? "Yapılan" : "Actual"} ${s.actualKm} km`}
                >
                  <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {s.actualKm > 0 ? `${s.actualKm}` : ""}
                  </span>
                  <div className="flex w-full flex-1 items-end justify-center gap-0.5">
                    <div
                      className="w-1/2 rounded-t bg-[#0A2463]/30 dark:bg-slate-600"
                      style={{ height: `${planPct}%` }}
                    />
                    <div
                      className={`w-1/2 rounded-t transition-all ${
                        s.hasPain ? "bg-red-500" : "bg-emerald-500"
                      }`}
                      style={{ height: `${actPct}%` }}
                    />
                  </div>
                  <span
                    className={`rounded px-1 text-[10px] font-bold ${
                      isSel
                        ? "bg-[#FF6B00] text-white"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {lang === "tr" ? `H${s.weekNumber}` : `W${s.weekNumber}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

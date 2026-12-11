"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertOctagon,
  BookOpenCheck,
  CheckCircle2,
  Frown,
  Meh,
  Smile,
  Trash2,
  Upload,
  Watch,
  X,
} from "lucide-react";
import { DAY_LABELS } from "@/lib/i18n";
import { formatPaceSeconds } from "@/lib/paceCalculator";
import {
  generateSampleWatchFitFile,
  generateSampleWatchGpxFile,
  parseWatchActivityFile,
} from "@/lib/watchFileParser";
import { DailyWorkout, Lang, LogbookFeeling, WorkoutLogEntry } from "@/lib/types";

interface WorkoutLogModalProps {
  lang: Lang;
  workout: DailyWorkout | null;
  existingLog?: WorkoutLogEntry | null;
  onClose: () => void;
  onSave: (entry: WorkoutLogEntry) => void;
  onDelete?: (workoutId: string) => void;
}

export function WorkoutLogModal({
  lang,
  workout,
  existingLog,
  onClose,
  onSave,
  onDelete,
}: WorkoutLogModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [actualKm, setActualKm] = useState<string>("0");
  const [actualElev, setActualElev] = useState<string>("0");
  const [durationMin, setDurationMin] = useState<string>("45");
  const [avgPaceStr, setAvgPaceStr] = useState<string>("5:45");
  const [feeling, setFeeling] = useState<LogbookFeeling>("good");
  const [notes, setNotes] = useState<string>("");
  const [watchSource, setWatchSource] = useState<string>("Manual");
  const [avgHr, setAvgHr] = useState<number | undefined>(undefined);
  const [parseStatus, setParseStatus] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  useEffect(() => {
    if (!workout) return;
    setParseStatus(null);
    setParseError(null);
    if (existingLog) {
      setActualKm(String(existingLog.actualKm));
      setActualElev(String(existingLog.actualElevationM));
      setDurationMin(String(existingLog.actualDurationMin));
      setAvgPaceStr(existingLog.avgPaceStr);
      setFeeling(existingLog.feeling);
      setNotes(existingLog.notes || "");
      setWatchSource(existingLog.watchSource || "Manual");
      setAvgHr(existingLog.avgHeartRate);
    } else {
      const defKm = workout.km > 0 ? workout.km : 0;
      const defDur =
        workout.durationMin || (defKm > 0 ? Math.round(defKm * 5.8) : 35);
      const defPace =
        defKm > 0 ? formatPaceSeconds((defDur * 60) / defKm) : "—";
      setActualKm(String(defKm));
      setActualElev(String(workout.elevationGainM || 0));
      setDurationMin(String(defDur));
      setAvgPaceStr(defPace);
      setFeeling("good");
      setNotes("");
      setWatchSource("Manual");
      setAvgHr(undefined);
    }
  }, [workout, existingLog]);

  if (!workout) return null;

  const recalcPace = (kmStr: string, durStr: string) => {
    const km = parseFloat(kmStr.replace(",", "."));
    const dur = parseFloat(durStr.replace(",", "."));
    if (Number.isFinite(km) && km > 0 && Number.isFinite(dur) && dur > 0) {
      setAvgPaceStr(formatPaceSeconds((dur * 60) / km));
    }
  };

  const processWatchFile = async (file: File) => {
    setParseError(null);
    setParseStatus(null);
    try {
      const summary = await parseWatchActivityFile(file);
      setActualKm(String(summary.distanceKm));
      setActualElev(String(summary.elevationGainM));
      setDurationMin(String(summary.durationMin));
      setAvgPaceStr(summary.avgPaceStr);
      setWatchSource(summary.device);
      setAvgHr(summary.avgHeartRate);
      setParseStatus(
        lang === "tr"
          ? `${summary.fileName} okundu: ${summary.distanceKm} km, +${summary.elevationGainM}m D+, ${summary.durationMin} dk (${summary.avgPaceStr} dk/km)${
              summary.avgHeartRate ? ` • ${summary.avgHeartRate} bpm` : ""
            }`
          : `Parsed ${summary.fileName}: ${summary.distanceKm} km, +${summary.elevationGainM}m D+, ${summary.durationMin}m (${summary.avgPaceStr} min/km)${
              summary.avgHeartRate ? ` • ${summary.avgHeartRate} bpm` : ""
            }`
      );
    } catch {
      setParseError(
        lang === "tr"
          ? "Saat dosyası okunamadı. Geçerli bir .gpx veya .fit (Garmin/Coros/Suunto/Apple Watch) dosyası seçin."
          : "Could not parse watch file. Please choose a valid .gpx or .fit file."
      );
    }
  };

  const handleSave = () => {
    const km = Math.max(0, parseFloat(actualKm.replace(",", ".")) || 0);
    const elev = Math.max(0, Math.round(parseFloat(actualElev.replace(",", ".")) || 0));
    const dur = Math.max(0, Math.round(parseFloat(durationMin.replace(",", ".")) || 0));
    const pace =
      avgPaceStr.trim() ||
      (km > 0 && dur > 0 ? formatPaceSeconds((dur * 60) / km) : "—");

    onSave({
      workoutId: workout.id,
      weekNumber: workout.weekNumber,
      day: workout.day,
      loggedAt: new Date().toISOString(),
      actualKm: +km.toFixed(1),
      actualElevationM: elev,
      actualDurationMin: dur,
      avgPaceStr: pace,
      feeling,
      notes: notes.trim() || undefined,
      watchSource,
      avgHeartRate: avgHr,
    });
    onClose();
  };

  const paceUnit = lang === "tr" ? "dk/km" : "min/km";

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0A2463]/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      data-testid="workout-log-modal"
    >
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0A2463] text-[#FF6B00]">
            <BookOpenCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF6B00]">
              {lang === "tr" ? `Hafta ${workout.weekNumber}` : `Week ${workout.weekNumber}`} •{" "}
              {DAY_LABELS[workout.day][lang]}
            </span>
            <h3 className="font-display text-lg font-extrabold text-[#0A2463] dark:text-white">
              {lang === "tr" ? "Dijital Antrenman Defteri" : "Digital Training Logbook"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === "tr" ? "Planlanan" : "Planned"}: {workout.title[lang]}
              {workout.km > 0 ? ` (${workout.km} km)` : ""}
            </p>
          </div>
        </div>

        {/* Watch GPX / FIT File Import Strip */}
        <div className="mb-4 rounded-xl border border-dashed border-[#0A2463]/30 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0A2463] dark:text-blue-200">
              <Watch className="h-4 w-4 text-[#FF6B00]" />
              <span>
                {lang === "tr"
                  ? "Saatten Yükle (Garmin, Coros, Suunto, Apple Watch)"
                  : "Import Watch File (Garmin, Coros, Suunto, Apple Watch)"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="modal-watch-upload-btn"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0A2463] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0A2463]/90 cursor-pointer"
              >
                <Upload className="h-3 w-3 text-[#FF6B00]" />
                .GPX / .FIT
              </button>
              <button
                type="button"
                data-testid="modal-sample-fit-btn"
                onClick={() =>
                  processWatchFile(
                    generateSampleWatchFitFile(
                      workout.km || 12,
                      workout.elevationGainM || 320
                    )
                  )
                }
                className="rounded-lg border border-[#FF6B00]/40 bg-orange-50 px-2 py-1.5 text-[10px] font-bold text-[#FF6B00] hover:bg-[#FF6B00] hover:text-white dark:bg-orange-950/60 cursor-pointer"
              >
                {lang === "tr" ? "Örnek .FIT" : "Sample .FIT"}
              </button>
              <button
                type="button"
                data-testid="modal-sample-gpx-btn"
                onClick={() =>
                  processWatchFile(
                    generateSampleWatchGpxFile(
                      workout.km || 12,
                      workout.elevationGainM || 260
                    )
                  )
                }
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-bold text-slate-600 hover:border-[#0A2463] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
              >
                {lang === "tr" ? "Örnek .GPX" : "Sample .GPX"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".gpx,.fit"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processWatchFile(file);
                  e.target.value = "";
                }}
              />
            </div>
          </div>

          {parseStatus && (
            <p
              data-testid="watch-parse-status"
              className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              ✓ {parseStatus}
            </p>
          )}
          {parseError && (
            <p className="mt-2 text-[11px] font-semibold text-red-600">
              {parseError}
            </p>
          )}
        </div>

        {/* Actual Metrics Inputs */}
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {lang === "tr" ? "Gerçekleşen km" : "Actual km"}
            </label>
            <input
              type="number"
              min={0}
              step={0.1}
              value={actualKm}
              data-testid="log-actual-km"
              onChange={(e) => {
                setActualKm(e.target.value);
                recalcPace(e.target.value, durationMin);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-display text-sm font-extrabold text-[#0A2463] focus:border-[#FF6B00] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {lang === "tr" ? "Gerçekleşen D+ (m)" : "Actual D+ (m)"}
            </label>
            <input
              type="number"
              min={0}
              step={10}
              value={actualElev}
              data-testid="log-actual-elev"
              onChange={(e) => setActualElev(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-display text-sm font-extrabold text-[#0A2463] focus:border-[#FF6B00] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {lang === "tr" ? "Süre (dk)" : "Duration (min)"}
            </label>
            <input
              type="number"
              min={0}
              value={durationMin}
              data-testid="log-actual-duration"
              onChange={(e) => {
                setDurationMin(e.target.value);
                recalcPace(actualKm, e.target.value);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-display text-sm font-extrabold text-[#0A2463] focus:border-[#FF6B00] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {lang === "tr" ? `Ort. Tempo (${paceUnit})` : `Avg Pace (${paceUnit})`}
            </label>
            <input
              type="text"
              value={avgPaceStr}
              data-testid="log-avg-pace"
              onChange={(e) => setAvgPaceStr(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-display text-sm font-extrabold text-[#FF6B00] focus:border-[#FF6B00] focus:outline-none dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        {/* Feeling / Pain Selector */}
        <div className="mb-4">
          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {lang === "tr" ? "His / Ağrı Durumu" : "Feeling / Pain Status"}
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                {
                  id: "good" as LogbookFeeling,
                  label: lang === "tr" ? "İyi" : "Good",
                  icon: Smile,
                  activeCls: "border-emerald-600 bg-emerald-600 text-white",
                },
                {
                  id: "tired" as LogbookFeeling,
                  label: lang === "tr" ? "Yorgun" : "Tired",
                  icon: Meh,
                  activeCls: "border-amber-500 bg-amber-500 text-white",
                },
                {
                  id: "pain" as LogbookFeeling,
                  label: lang === "tr" ? "Ağrı Var" : "Pain",
                  icon: Frown,
                  activeCls: "border-red-600 bg-red-600 text-white",
                },
              ]
            ).map((opt) => {
              const Icon = opt.icon;
              const active = feeling === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`feeling-${opt.id}`}
                  onClick={() => setFeeling(opt.id)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 py-3 text-xs font-extrabold transition cursor-pointer ${
                    active
                      ? opt.activeCls
                      : "border-slate-200 bg-white text-slate-700 hover:border-[#0A2463]/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pain Safety Warning */}
        {feeling === "pain" && (
          <div
            data-testid="pain-safety-alert"
            className="mb-4 flex items-start gap-2.5 rounded-2xl border-2 border-red-300 bg-red-50 p-3.5 text-xs text-red-950 dark:border-red-800 dark:bg-red-950/60 dark:text-red-100"
          >
            <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
            <div>
              <div className="font-display text-sm font-extrabold text-red-700 dark:text-red-300">
                {lang === "tr"
                  ? "Antrenmanı kes, dinlen ve bir uzmana danış."
                  : "Stop training, rest, and consult a medical specialist."}
              </div>
              <p className="mt-1 leading-relaxed">
                {lang === "tr"
                  ? "Kaydettiğinde bu haftanın kalan sert antrenmanları otomatik olarak Koruma Moduna çekilecek ve sıradaki hafta hacmi güvenli seviyeye indirilecektir."
                  : "When saved, remaining hard workouts this week will automatically shift to Protection Mode and next week's volume will scale down safely."}
              </p>
            </div>
          </div>
        )}

        {/* Notes */}
        <div className="mb-5">
          <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {lang === "tr" ? "Antrenman Notu (Opsiyonel)" : "Workout Notes (Optional)"}
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              lang === "tr"
                ? "Zemin, beslenme, nabız veya bacak hissi notların..."
                : "Terrain, fueling, HR, or leg feel notes..."
            }
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#FF6B00] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          {existingLog && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete(workout.id);
                onClose();
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {lang === "tr" ? "Kaydı Sil" : "Delete"}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {lang === "tr" ? "Vazgeç" : "Cancel"}
            </button>
            <button
              type="button"
              data-testid="save-log-btn"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6B00] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#e55f00] cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              {lang === "tr" ? "Deftere Kaydet" : "Save to Logbook"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

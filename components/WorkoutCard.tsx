"use client";

import { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Clock,
  Flame,
  Mountain,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Activity,
  CalendarPlus,
  PlayCircle,
  BookOpenCheck,
  ShieldAlert,
} from "lucide-react";
import { DailyWorkout, Lang, WorkoutLogEntry, WorkoutType } from "@/lib/types";
import { DAY_LABELS, t, WORKOUT_TYPE_LABELS } from "@/lib/i18n";
import { buildGoogleCalendarUrl } from "@/lib/shareUtils";
import { getVideoForWorkoutType, SessionVideoGuide } from "@/lib/videoGuides";

interface WorkoutCardProps {
  lang: Lang;
  workout: DailyWorkout;
  planStartIso: string;
  isCompleted: boolean;
  isMissed: boolean;
  isAltitude: boolean;
  logEntry?: WorkoutLogEntry;
  onToggleComplete: (id: string) => void;
  onMarkMissed: (workout: DailyWorkout) => void;
  onOpenLogbook: (workout: DailyWorkout) => void;
  onOpenVideo: (video: SessionVideoGuide) => void;
}

const TYPE_STYLES: Record<WorkoutType, string> = {
  easy: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800",
  normal: "bg-blue-50 text-[#0A2463] border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800",
  long: "bg-[#0A2463] text-white border-[#0A2463]",
  tempo: "bg-orange-50 text-[#FF6B00] border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800",
  interval: "bg-[#FF6B00] text-white border-[#FF6B00]",
  hill: "bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800",
  fartlek: "bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-200 dark:border-purple-800",
  walkJog: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800",
  cross: "bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800",
  rest: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

export function WorkoutCard({
  lang,
  workout,
  planStartIso,
  isCompleted,
  isMissed,
  isAltitude,
  logEntry,
  onToggleComplete,
  onMarkMissed,
  onOpenLogbook,
  onOpenVideo,
}: WorkoutCardProps) {
  const copy = t(lang);
  const [expanded, setExpanded] = useState(
    workout.type === "long" || workout.type === "hill" || workout.type === "tempo"
  );
  const isRest = workout.type === "rest";
  const video = getVideoForWorkoutType(workout.type);
  const gcalUrl = buildGoogleCalendarUrl(workout, lang, planStartIso);

  return (
    <article
      data-testid={`workout-card-${workout.id}`}
      className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
        isCompleted
          ? "border-emerald-300 bg-emerald-50/40 shadow-2xs dark:border-emerald-800 dark:bg-emerald-950/30"
          : isMissed
          ? "border-amber-300 bg-amber-50/50 shadow-2xs dark:border-amber-800 dark:bg-amber-950/30"
          : workout.type === "long"
          ? "border-[#0A2463]/25 bg-white shadow-sm ring-1 ring-[#0A2463]/10 dark:border-blue-800 dark:bg-slate-900 dark:ring-blue-900/40"
          : "border-slate-200 bg-white shadow-2xs hover:border-[#0A2463]/30 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600"
      }`}
    >
      <div>
        {/* Card Header: Day + Type Badge */}
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-display text-sm font-extrabold text-[#0A2463] dark:text-white">
              {DAY_LABELS[workout.day][lang]}
            </span>
            {workout.isHillBlock && (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                <Mountain className="h-3 w-3" />
                {lang === "tr" ? "Yokuş" : "Hill"}
              </span>
            )}
            {workout.isStravaAdjusted && (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-[#FF6B00]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#FF6B00]">
                <Activity className="h-3 w-3" />
                Strava
              </span>
            )}
            {workout.isProtectionMode && (
              <span
                data-testid={`protection-badge-${workout.id}`}
                className="inline-flex items-center gap-0.5 rounded-md bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-950/70 dark:text-red-300"
              >
                <ShieldAlert className="h-3 w-3" />
                {lang === "tr" ? "Koruma Modu" : "Protection"}
              </span>
            )}
          </div>
          <span
            className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${TYPE_STYLES[workout.type]}`}
          >
            {WORKOUT_TYPE_LABELS[workout.type][lang]}
          </span>
        </div>

        {/* Title & Key Metric */}
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h3
            className={`font-display text-base font-extrabold leading-snug ${
              isCompleted
                ? "text-emerald-900 line-through decoration-emerald-500/60 dark:text-emerald-300"
                : "text-slate-900 dark:text-slate-100"
            }`}
          >
            {workout.title[lang]}
          </h3>
          {workout.km > 0 && (
            <div className="flex shrink-0 flex-col items-end">
              <span className="font-display text-lg font-extrabold text-[#FF6B00] tabular-nums leading-none">
                {workout.km} km
              </span>
              {workout.elevationGainM && workout.elevationGainM > 0 ? (
                <span className="mt-0.5 text-[10px] font-bold text-[#0A2463] dark:text-blue-300 tabular-nums">
                  +{workout.elevationGainM}m D+
                </span>
              ) : null}
            </div>
          )}
        </div>

        <p className="mb-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {workout.detail[lang]}
        </p>

        {/* Pace & Warmup Strip */}
        {!isRest && (
          <div className="mb-3 flex flex-wrap gap-2">
            {workout.paceRange !== "—" && (
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A2463]/6 px-2.5 py-1 text-xs font-bold text-[#0A2463] dark:bg-slate-800 dark:text-blue-200">
                <Flame className="h-3.5 w-3.5 text-[#FF6B00]" />
                <span>
                  {workout.paceRange} {copy.paceUnit}
                </span>
                {isAltitude && workout.seaLevelPaceRange && (
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    ({copy.seaLevelLabel}: {workout.seaLevelPaceRange})
                  </span>
                )}
              </div>
            )}

            {workout.warmupCooldown && (
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Clock className="h-3 w-3 text-[#0A2463] dark:text-blue-300" />
                {workout.warmupCooldown[lang]}
              </div>
            )}
          </div>
        )}

        {/* Session Video + Google Calendar Quick Links */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid={`video-btn-${workout.id}`}
            onClick={() => onOpenVideo(video)}
            className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50/80 px-2 py-1 text-[10px] font-bold text-[#FF6B00] transition hover:bg-[#FF6B00] hover:text-white dark:border-orange-900 dark:bg-orange-950/50 cursor-pointer"
          >
            <PlayCircle className="h-3 w-3" />
            {lang === "tr" ? "Eğitim Videosu" : "Training Video"}
          </button>

          {!isRest && (
            <a
              href={gcalUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid={`gcal-btn-${workout.id}`}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-[#0A2463] transition hover:border-[#0A2463] hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-blue-200"
            >
              <CalendarPlus className="h-3 w-3 text-[#FF6B00]" />
              Google Takvim
            </a>
          )}
        </div>

        {/* Drills & Coach Tip Drawer */}
        {(workout.drills.length > 0 || workout.coachTip) && (
          <div className="mb-3 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-800/60">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="flex w-full items-center justify-between text-left text-[11px] font-bold text-[#0A2463] dark:text-blue-200 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-[#FF6B00]" />
                {copy.drillsLabel} ({workout.drills.length + (workout.coachTip ? 1 : 0)})
              </span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>

            {expanded && (
              <div className="mt-2 space-y-1.5 border-t border-slate-200/70 pt-2 text-[11px] leading-relaxed text-slate-600 dark:border-slate-700 dark:text-slate-300">
                {workout.drills.map((drill, i) => (
                  <p key={i} className="flex gap-1.5">
                    <span className="font-bold text-[#FF6B00]">•</span>
                    <span>{drill[lang]}</span>
                  </p>
                ))}
                {workout.coachTip && (
                  <div className="mt-1.5 rounded-lg bg-[#0A2463]/6 px-2.5 py-1.5 text-[11px] font-medium text-[#0A2463] dark:bg-blue-950/60 dark:text-blue-200">
                    <span className="font-bold">{copy.coachNoteLabel}: </span>
                    {workout.coachTip[lang]}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Logged Digital Entry Summary */}
      {logEntry && (
        <div
          data-testid={`card-log-summary-${workout.id}`}
          className={`mb-2 rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${
            logEntry.feeling === "pain"
              ? "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
              : logEntry.feeling === "tired"
              ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
              : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span>
              {lang === "tr" ? "Defter" : "Logged"}: {logEntry.actualKm} km • +
              {logEntry.actualElevationM}m • {logEntry.avgPaceStr} {copy.paceUnit}
            </span>
            <span className="rounded bg-white/70 px-1.5 py-0.5 text-[10px] font-extrabold dark:bg-black/25">
              {logEntry.feeling === "pain"
                ? lang === "tr"
                  ? "Ağrı Var"
                  : "Pain"
                : logEntry.feeling === "tired"
                ? lang === "tr"
                  ? "Yorgun"
                  : "Tired"
                : lang === "tr"
                ? "İyi"
                : "Good"}
            </span>
          </div>
          {logEntry.watchSource && logEntry.watchSource !== "Manual" && (
            <div className="mt-0.5 text-[10px] opacity-80">{logEntry.watchSource}</div>
          )}
        </div>
      )}

      {/* Action Buttons: Complete, Digital Logbook & Missed */}
      <div className="mt-1 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
        <button
          type="button"
          data-testid={`complete-btn-${workout.id}`}
          onClick={() => onToggleComplete(workout.id)}
          className={`flex flex-1 items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
            isCompleted
              ? "bg-emerald-600 text-white shadow-xs"
              : "border border-slate-200 bg-white text-[#0A2463] hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:border-emerald-500"
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {isCompleted ? copy.completedBtn : copy.completeBtn}
        </button>

        <button
          type="button"
          data-testid={`logbook-btn-${workout.id}`}
          onClick={() => onOpenLogbook(workout)}
          className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
            logEntry
              ? "border-[#0A2463] bg-[#0A2463] text-white"
              : "border-[#FF6B00]/40 bg-orange-50 text-[#FF6B00] hover:bg-[#FF6B00] hover:text-white dark:bg-orange-950/60"
          }`}
        >
          <BookOpenCheck className="h-3.5 w-3.5" />
          {logEntry
            ? lang === "tr"
              ? "Defter ✓"
              : "Log ✓"
            : lang === "tr"
            ? "Defter"
            : "Log"}
        </button>

        {!isRest && (
          <button
            type="button"
            data-testid={`missed-btn-${workout.id}`}
            onClick={() => onMarkMissed(workout)}
            className={`inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
              isMissed
                ? "bg-amber-500 text-white shadow-xs"
                : "border border-slate-200 bg-white text-slate-600 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {isMissed ? copy.missedActiveBtn : copy.missedBtn}
          </button>
        )}
      </div>
    </article>
  );
}

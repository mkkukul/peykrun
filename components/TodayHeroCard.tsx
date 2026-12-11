"use client";

import { useEffect, useState } from "react";
import {
  CalendarPlus,
  CheckCircle2,
  AlertTriangle,
  PlayCircle,
  MessageCircle,
  Timer,
  Flame,
  Mountain,
  Sparkles,
} from "lucide-react";
import { DailyWorkout, Lang, TrainingPlan } from "@/lib/types";
import { DAY_LABELS, DISTANCE_LABELS } from "@/lib/i18n";
import { RACES_2026_TR } from "@/data/races2026";
import { buildGoogleCalendarUrl, buildWhatsAppTodayUrl } from "@/lib/shareUtils";
import { getVideoForWorkoutType, SessionVideoGuide } from "@/lib/videoGuides";

interface TodayHeroCardProps {
  lang: Lang;
  plan: TrainingPlan;
  todayWorkout: DailyWorkout;
  currentWeekNumber: number;
  planStartIso: string;
  shareUrl: string;
  isCompleted: boolean;
  isMissed: boolean;
  onToggleComplete: (id: string) => void;
  onMarkMissed: (workout: DailyWorkout) => void;
  onOpenVideo: (guide: SessionVideoGuide) => void;
}

function computeCountdown(targetIso: string) {
  const diffMs = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return { days, hours, mins };
}

export function TodayHeroCard({
  lang,
  plan,
  todayWorkout,
  currentWeekNumber,
  planStartIso,
  shareUrl,
  isCompleted,
  isMissed,
  onToggleComplete,
  onMarkMissed,
  onOpenVideo,
}: TodayHeroCardProps) {
  const raceTargetIso = (() => {
    const start = new Date(planStartIso);
    start.setDate(start.getDate() + plan.profile.weeks * 7);
    return start.toISOString();
  })();

  const [countdown, setCountdown] = useState(() => computeCountdown(raceTargetIso));

  useEffect(() => {
    setCountdown(computeCountdown(raceTargetIso));
    const timer = setInterval(() => {
      setCountdown(computeCountdown(raceTargetIso));
    }, 60000);
    return () => clearInterval(timer);
  }, [raceTargetIso]);

  const video = getVideoForWorkoutType(todayWorkout.type);
  const gcalUrl = buildGoogleCalendarUrl(todayWorkout, lang, planStartIso);
  const waUrl = buildWhatsAppTodayUrl(todayWorkout, lang, shareUrl);
  const paceUnit = lang === "tr" ? "dk/km" : "min/km";
  const racePreset = RACES_2026_TR.find((r) => r.id === plan.profile.racePreset);
  const raceTitle = plan.profile.gpxRoute
    ? plan.profile.gpxRoute.routeName
    : racePreset && racePreset.id !== "custom"
    ? racePreset.name[lang]
    : DISTANCE_LABELS[plan.profile.distance][lang];

  return (
    <section
      data-testid="today-workout-card"
      className="no-print grid grid-cols-1 gap-4 lg:grid-cols-12"
    >
      {/* Left: Featured Today's Workout Card */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#FF6B00]/40 bg-white p-5 shadow-sm dark:border-[#FF6B00]/50 dark:bg-slate-900 lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF6B00] px-3 py-1 text-xs font-extrabold text-white">
              <Sparkles className="h-3.5 w-3.5" />
              {lang === "tr" ? "Bugünün Antrenmanı" : "Today's Workout"}
            </span>
            <span className="rounded-lg bg-[#0A2463]/10 px-2.5 py-1 text-xs font-bold text-[#0A2463] dark:bg-blue-900/50 dark:text-blue-200">
              {lang === "tr" ? `Hafta ${currentWeekNumber}` : `Week ${currentWeekNumber}`} •{" "}
              {DAY_LABELS[todayWorkout.day][lang]}
            </span>
          </div>

          <button
            type="button"
            data-testid="today-video-btn"
            onClick={() => onOpenVideo(video)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF6B00]/30 bg-orange-50 px-2.5 py-1 text-xs font-bold text-[#FF6B00] transition hover:bg-[#FF6B00] hover:text-white dark:bg-orange-950/50 cursor-pointer"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            {lang === "tr" ? "Seans Videosu" : "Session Video"}
          </button>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#0A2463] dark:text-white">
              {todayWorkout.title[lang]}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {todayWorkout.detail[lang]}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {todayWorkout.km > 0 && (
              <span className="rounded-xl bg-[#0A2463] px-3 py-1.5 font-display text-lg font-extrabold text-white tabular-nums">
                {todayWorkout.km} km
              </span>
            )}
            {todayWorkout.elevationGainM && todayWorkout.elevationGainM > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-xl bg-orange-100 px-3 py-1.5 font-display text-sm font-extrabold text-[#FF6B00] dark:bg-orange-950/70 tabular-nums">
                <Mountain className="h-4 w-4" />+{todayWorkout.elevationGainM}m D+
              </span>
            ) : null}
          </div>
        </div>

        {todayWorkout.paceRange !== "—" && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-[#0A2463] dark:bg-slate-800 dark:text-blue-200">
              <Flame className="h-3.5 w-3.5 text-[#FF6B00]" />
              {todayWorkout.paceRange} {paceUnit}
            </span>
            {todayWorkout.warmupCooldown && (
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {todayWorkout.warmupCooldown[lang]}
              </span>
            )}
          </div>
        )}

        {/* Quick Actions Row */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onToggleComplete(todayWorkout.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              isCompleted
                ? "bg-emerald-600 text-white"
                : "bg-[#0A2463] text-white hover:bg-[#0A2463]/90"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isCompleted
              ? lang === "tr"
                ? "Tamamlandı"
                : "Completed"
              : lang === "tr"
              ? "Bugünü Tamamla"
              : "Complete Today"}
          </button>

          {todayWorkout.type !== "rest" && (
            <button
              type="button"
              onClick={() => onMarkMissed(todayWorkout)}
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                isMissed
                  ? "border-amber-500 bg-amber-500 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-amber-400 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {lang === "tr" ? "Kaçırdım" : "Missed"}
            </button>
          )}

          <a
            href={gcalUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="today-gcal-link"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#0A2463] transition hover:border-[#0A2463]/40 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-200"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-[#FF6B00]" />
            Google Takvim
          </a>

          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="today-whatsapp-link"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-600 hover:text-white dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            {lang === "tr" ? "WhatsApp'la Gönder" : "Share on WhatsApp"}
          </a>
        </div>
      </div>

      {/* Right: Race Countdown Card */}
      <div
        data-testid="race-countdown-card"
        className="flex flex-col justify-between rounded-2xl border border-[#0A2463]/20 bg-gradient-to-br from-[#0A2463] to-[#12368F] p-5 text-white shadow-sm lg:col-span-4"
      >
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FF6B00]">
            <Timer className="h-4 w-4" />
            {lang === "tr" ? "Yarışa Geri Sayım" : "Race Countdown"}
          </div>
          <h3 className="mt-1 font-display text-base font-extrabold text-white">
            {raceTitle}
          </h3>
          <p className="text-[11px] text-blue-200">
            {plan.profile.targetDistanceKm} km • +{plan.profile.targetElevationGainM}m D+ •{" "}
            {lang === "tr" ? "Tahmini" : "Est."} {plan.paces.estimatedFinishFormatted}
          </p>
        </div>

        <div className="my-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-white/15 bg-white/10 py-2.5">
            <div className="font-display text-2xl font-extrabold text-white tabular-nums">
              {countdown.days}
            </div>
            <div className="text-[10px] font-bold uppercase text-blue-200">
              {lang === "tr" ? "Gün" : "Days"}
            </div>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/10 py-2.5">
            <div className="font-display text-2xl font-extrabold text-[#FF6B00] tabular-nums">
              {countdown.hours}
            </div>
            <div className="text-[10px] font-bold uppercase text-blue-200">
              {lang === "tr" ? "Saat" : "Hours"}
            </div>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/10 py-2.5">
            <div className="font-display text-2xl font-extrabold text-white tabular-nums">
              {countdown.mins}
            </div>
            <div className="text-[10px] font-bold uppercase text-blue-200">
              {lang === "tr" ? "Dakika" : "Mins"}
            </div>
          </div>
        </div>

        <div className="text-[11px] font-medium text-blue-100/90">
          {lang === "tr"
            ? `Aktif Hafta: Hafta ${currentWeekNumber} / ${plan.profile.weeks} (Otomatik odaklandı)`
            : `Active Week: Week ${currentWeekNumber} / ${plan.profile.weeks} (Auto-focused)`}
        </div>
      </div>
    </section>
  );
}

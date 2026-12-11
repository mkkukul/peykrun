"use client";

import { useState } from "react";
import { BellRing, BookOpenCheck, X, AlertTriangle } from "lucide-react";
import { DAY_LABELS } from "@/lib/i18n";
import { DailyWorkout, Lang } from "@/lib/types";

interface MissedSessionBannerProps {
  lang: Lang;
  unloggedSessions: DailyWorkout[];
  onLogSession: (workout: DailyWorkout) => void;
  onMarkMissedClean: (workout: DailyWorkout) => void;
}

export function MissedSessionBanner({
  lang,
  unloggedSessions,
  onLogSession,
  onMarkMissedClean,
}: MissedSessionBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const [notifGranted, setNotifGranted] = useState(false);

  if (dismissed || unloggedSessions.length === 0) return null;

  const first = unloggedSessions[0];

  const handleRequestBrowserNotif = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        setNotifGranted(true);
        new Notification("Peykrun Hatırlatıcı", {
          body:
            lang === "tr"
              ? `${DAY_LABELS[first.day].tr} antrenmanını (${first.title.tr}) deftere işleyebilir veya telafi yığmadan kapatabilirsin.`
              : `Log your ${DAY_LABELS[first.day].en} session (${first.title.en}) or close it cleanly without stacking.`,
          icon: "/logo.png",
        });
      }
    } catch {
      // ignore notification error in headless/restricted browsers
    }
  };

  return (
    <div
      data-testid="missed-session-reminder-banner"
      className="no-print relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 px-4 py-3.5 shadow-2xs dark:border-amber-800 dark:from-amber-950/60 dark:via-slate-900 dark:to-amber-950/40"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF6B00] text-white">
          <BellRing className="h-4 w-4" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[#0A2463] dark:text-amber-200">
              {lang === "tr"
                ? `Kaçan / Kaydedilmemiş Seans Hatırlatıcısı (${unloggedSessions.length})`
                : `Unlogged / Missed Session Reminder (${unloggedSessions.length})`}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
            {lang === "tr"
              ? `Strava bağlı değilken haftanın geçmiş seansı kaydedilmedi: ${DAY_LABELS[first.day].tr} — ${first.title.tr}. Yaptıysan deftere işle; kaçırdıysan ertesi güne eklemeden temizce kapat.`
              : `No Strava connected and an earlier session is unlogged: ${DAY_LABELS[first.day].en} — ${first.title.en}. Log it if completed, or close it cleanly without stacking.`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="banner-log-now-btn"
          onClick={() => onLogSession(first)}
          className="inline-flex items-center gap-1 rounded-xl bg-[#0A2463] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0A2463]/90 cursor-pointer"
        >
          <BookOpenCheck className="h-3.5 w-3.5 text-[#FF6B00]" />
          {lang === "tr" ? "Deftere İşle" : "Log Now"}
        </button>

        <button
          type="button"
          onClick={() => onMarkMissedClean(first)}
          className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-800 dark:text-amber-300 cursor-pointer"
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          {lang === "tr" ? "Kaçırıldı (Telafi Yığma)" : "Missed (No Stack)"}
        </button>

        {!notifGranted && (
          <button
            type="button"
            onClick={handleRequestBrowserNotif}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:border-[#FF6B00] hover:text-[#FF6B00] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
          >
            {lang === "tr" ? "Bildirim Aç" : "Enable Alerts"}
          </button>
        )}

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss"
          className="rounded-lg p-1 text-slate-400 hover:bg-white/60 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

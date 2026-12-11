"use client";

import rules from "@/data/rules.json";
import { AlertTriangle, X, ShieldCheck } from "lucide-react";
import { DailyWorkout, Lang } from "@/lib/types";
import { DAY_LABELS, t } from "@/lib/i18n";

interface MissedWorkoutModalProps {
  lang: Lang;
  workout: DailyWorkout | null;
  onClose: () => void;
}

export function MissedWorkoutModal({
  lang,
  workout,
  onClose,
}: MissedWorkoutModalProps) {
  if (!workout) return null;
  const copy = t(lang);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0A2463]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      data-testid="missed-workout-modal"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-amber-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#FF6B00]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#FF6B00]">
              {DAY_LABELS[workout.day][lang]} • {workout.title[lang]}
            </span>
            <h3 className="font-display text-lg font-extrabold text-[#0A2463]">
              {rules.safety_recovery_gear.missedWorkoutRule.title[lang]}
            </h3>
          </div>
        </div>

        <p className="mb-4 rounded-xl border border-amber-200/80 bg-amber-50 p-3.5 text-sm leading-relaxed text-amber-950">
          {rules.safety_recovery_gear.missedWorkoutRule.message[lang]}
        </p>

        <ul className="mb-5 space-y-2 text-xs font-medium text-slate-700">
          {[copy.missedModalTip1, copy.missedModalTip2, copy.missedModalTip3].map(
            (tip, i) => (
              <li key={i} className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0A2463]" />
                <span>{tip}</span>
              </li>
            )
          )}
        </ul>

        <button
          type="button"
          data-testid="missed-modal-close"
          onClick={onClose}
          className="w-full rounded-xl bg-[#0A2463] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0A2463]/90 cursor-pointer"
        >
          {copy.missedModalCta}
        </button>
      </div>
    </div>
  );
}

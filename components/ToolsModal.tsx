"use client";

import { Calculator, Utensils, X } from "lucide-react";
import { Lang } from "@/lib/types";
import { PaceCalculatorTool } from "./PaceCalculatorTool";
import { RaceDayNutritionPlanner } from "./RaceDayNutritionPlanner";

export type ActiveToolTab = "pace" | "nutrition" | null;

interface ToolsModalProps {
  lang: Lang;
  activeTool: ActiveToolTab;
  onSelectTool: (tab: ActiveToolTab) => void;
  initialDistanceKm: number;
  initialElevM: number;
  initialTenKSeconds: number;
  estimatedFinishHours: number;
  isUltra: boolean;
}

export function ToolsModal({
  lang,
  activeTool,
  onSelectTool,
  initialDistanceKm,
  initialElevM,
  initialTenKSeconds,
  estimatedFinishHours,
  isUltra,
}: ToolsModalProps) {
  if (!activeTool) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0A2463]/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      data-testid="tools-modal"
    >
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="tool-tab-pace"
              onClick={() => onSelectTool("pace")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                activeTool === "pace"
                  ? "bg-[#0A2463] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              <Calculator className="h-3.5 w-3.5 text-[#FF6B00]" />
              {lang === "tr" ? "Tempo Hesaplayıcı" : "Pace Calculator"}
            </button>
            <button
              type="button"
              data-testid="tool-tab-nutrition"
              onClick={() => onSelectTool("nutrition")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                activeTool === "nutrition"
                  ? "bg-[#0A2463] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              <Utensils className="h-3.5 w-3.5 text-[#FF6B00]" />
              {lang === "tr" ? "Yarış Günü Beslenme" : "Race-Day Nutrition"}
            </button>
          </div>

          <button
            type="button"
            data-testid="tools-modal-close"
            onClick={() => onSelectTool(null)}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {activeTool === "pace" ? (
          <PaceCalculatorTool
            lang={lang}
            initialDistanceKm={initialDistanceKm}
            initialElevM={initialElevM}
            initialTenKSeconds={initialTenKSeconds}
          />
        ) : (
          <RaceDayNutritionPlanner
            lang={lang}
            initialHours={estimatedFinishHours}
            isUltra={isUltra}
          />
        )}
      </div>
    </div>
  );
}

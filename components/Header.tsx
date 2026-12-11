"use client";

import Image from "next/image";
import {
  CalendarPlus,
  Printer,
  Globe,
  Moon,
  Sun,
  Calculator,
  Utensils,
} from "lucide-react";
import { Lang } from "@/lib/types";
import { t } from "@/lib/i18n";
import { ActiveToolTab } from "./ToolsModal";

interface HeaderProps {
  lang: Lang;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onToggleLang: () => void;
  onDownloadIcs: () => void;
  onPrintPdf: () => void;
  onOpenTool: (tool: ActiveToolTab) => void;
}

export function Header({
  lang,
  darkMode,
  onToggleDarkMode,
  onToggleLang,
  onDownloadIcs,
  onPrintPdf,
  onOpenTool,
}: HeaderProps) {
  const copy = t(lang);

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-700">
            <Image
              src="/logo.png"
              alt="Peykrun Logo"
              width={40}
              height={40}
              className="h-full w-full object-contain p-0.5"
              priority
            />
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-xl font-extrabold tracking-tight text-[#0A2463] dark:text-white">
                Peyk<span className="text-[#FF6B00]">run</span>
              </span>
              <span className="hidden rounded-full bg-[#0A2463]/8 px-2 py-0.5 text-[10px] font-semibold text-[#0A2463] dark:bg-blue-900/50 dark:text-blue-200 sm:inline-block">
                peykrun.com
              </span>
            </div>
            <p className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:block">
              {copy.brandSubtitle}
            </p>
          </div>
        </div>

        {/* Tools + Export + Dark Mode + TR/EN */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            data-testid="open-pace-calculator"
            onClick={() => onOpenTool("pace")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-[#0A2463] transition hover:border-[#FF6B00] hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-blue-200 cursor-pointer"
          >
            <Calculator className="h-3.5 w-3.5 text-[#FF6B00]" />
            <span className="hidden lg:inline">
              {lang === "tr" ? "Tempo Hesaplayıcı" : "Pace Calc"}
            </span>
          </button>

          <button
            type="button"
            data-testid="open-race-nutrition"
            onClick={() => onOpenTool("nutrition")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-[#0A2463] transition hover:border-[#FF6B00] hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-blue-200 cursor-pointer"
          >
            <Utensils className="h-3.5 w-3.5 text-[#FF6B00]" />
            <span className="hidden lg:inline">
              {lang === "tr" ? "Yarış Beslenme" : "Race Fuel"}
            </span>
          </button>

          <button
            type="button"
            onClick={onDownloadIcs}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-[#0A2463] shadow-2xs transition hover:border-[#0A2463]/30 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-[#FF6B00]" />
            <span className="hidden xl:inline">{copy.exportIcs}</span>
            <span className="xl:hidden">.ics</span>
          </button>

          <button
            type="button"
            onClick={onPrintPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A2463] px-2.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0A2463]/90 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-[#FF6B00]" />
            <span className="hidden md:inline">{copy.exportPdf}</span>
            <span className="md:hidden">PDF</span>
          </button>

          <button
            type="button"
            data-testid="dark-mode-toggle"
            onClick={onToggleDarkMode}
            aria-label="Toggle Dark Mode"
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-2 text-[#0A2463] transition hover:border-[#FF6B00] dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 cursor-pointer"
          >
            {darkMode ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            aria-label="Toggle language TR/EN"
            data-testid="lang-toggle"
            className="inline-flex items-center gap-1 rounded-lg border-2 border-[#0A2463]/15 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-[#0A2463] transition hover:border-[#FF6B00] dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-[#FF6B00]" />
            <span className={lang === "tr" ? "text-[#FF6B00]" : "text-slate-400"}>
              TR
            </span>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span className={lang === "en" ? "text-[#FF6B00]" : "text-slate-400"}>
              EN
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}

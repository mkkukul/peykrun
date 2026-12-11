"use client";

import { useState } from "react";
import { HelpCircle, ChevronDown, ChevronUp, ShieldCheck } from "lucide-react";
import rules from "@/data/rules.json";
import { Lang, SurfaceOption, TrainingWeek } from "@/lib/types";

interface WhyThisWeekBoxProps {
  lang: Lang;
  week: TrainingWeek;
  surface: SurfaceOption;
}

export function WhyThisWeekBox({ lang, week, surface }: WhyThisWeekBoxProps) {
  const [open, setOpen] = useState(false);

  const reasons: string[] = [];

  // Periodization ratio explanation directly from rules.json
  reasons.push(
    lang === "tr"
      ? `Peykrun 3 Aylık Periyodizasyon Kuralı: Bu hafta "${week.phaseLabel.tr}" fazında yer alıyor (%${week.ratios.endurance} Dayanıklılık / %${week.ratios.speedTempo} Hız-Tempo / %${week.ratios.strengthHills} Güç-Yokuş). ${week.weekFocus.tr}`
      : `Peykrun 3-Month Periodization Rule: This week sits in "${week.phaseLabel.en}" (${week.ratios.endurance}% Endurance / ${week.ratios.speedTempo}% Speed-Tempo / ${week.ratios.strengthHills}% Strength-Hills). ${week.weekFocus.en}`
  );

  if (week.weekNumber <= rules.periodization_3month.progressionRules.baseAdaptationWeeks) {
    reasons.push(
      lang === "tr"
        ? `İlk ${rules.periodization_3month.progressionRules.baseAdaptationWeeks} hafta temel adaptasyon bloğudur: Tendon ve eklemler yüklenmeye alışmadan sert tempo ve intervallere geçilmez; haftalık artış %${rules.periodization_3month.progressionRules.weeklyIncreaseMinPct}–${rules.periodization_3month.progressionRules.weeklyIncreaseMaxPct} aralığında kontrollü tutulur.`
        : `The first ${rules.periodization_3month.progressionRules.baseAdaptationWeeks} weeks form the base adaptation block: hard tempos/intervals wait until tendons adapt, keeping weekly increases safely within ${rules.periodization_3month.progressionRules.weeklyIncreaseMinPct}–${rules.periodization_3month.progressionRules.weeklyIncreaseMaxPct}%.`
    );
  }

  if (week.isHillBlockWeek) {
    reasons.push(
      lang === "tr"
        ? `5 Haftalık Yokuş Bloğu (${week.hillBlockIndex}/5): ${rules.hill_block_5week.description.tr} ${rules.hill_block_5week.technicalDescent.note.tr}`
        : `5-Week Hill Block (${week.hillBlockIndex}/5): ${rules.hill_block_5week.description.en} ${rules.hill_block_5week.technicalDescent.note.en}`
    );
  }

  if (week.isPeak) {
    reasons.push(
      lang === "tr"
        ? "Zirve Haftası Mantığı: Yarış öncesi en yüksek kümülatif dayanıklılık ve D+ uyarısı bu haftada verilir; ardından vücudun süper-kompansasyonla tazelenmesi için kontrollü taper başlar."
        : "Peak Week Logic: Delivers the highest pre-race endurance and D+ stimulus before transitioning into a structured taper for super-compensation."
    );
  }

  if (week.isTaper || week.isRaceWeek) {
    const taperRule = rules.periodization_3month.progressionRules.taperRules[lang];
    reasons.push(...taperRule);
  } else if (week.weekNumber % 4 === 0 && !week.isPeak) {
    reasons.push(
      lang === "tr"
        ? "Toparlanma / Dengeleme Haftası: Ardışık yükleme haftalarının ardından hacim kontrollü hafifletilerek laktik birikim temizlenir, uyku ve soğuk su/masaj protokolüyle bacaklar bir sonraki bloğa hazırlanır."
        : "Recovery / Cutback Week: Following progressive build weeks, volume eases slightly to clear fatigue and prepare legs for the next block."
    );
  }

  if (surface === "altitude") {
    reasons.push(
      lang === "tr"
        ? `2.000m+ İrtifa Kuralı: Tüm tempolar deniz seviyesine göre %${rules.altitude_2000m_plus.paceSlowdownPct} yavaşlatıldı; üst üste sert gün yerine kısa intervaller ve hızlı soğumayı önleyen akıcı tempo seçildi.`
        : `2,000m+ Altitude Rule: All paces are slowed by ${rules.altitude_2000m_plus.paceSlowdownPct}% vs sea level, replacing consecutive hard days with short altitude-friendly intervals.`
    );
  }

  return (
    <div className="no-print rounded-2xl border border-[#0A2463]/15 bg-[#0A2463]/[0.03] dark:border-slate-700 dark:bg-slate-800/70">
      <button
        type="button"
        data-testid="why-this-week-toggle"
        onClick={() => setOpen((p) => !p)}
        className="flex w-full items-center justify-between px-4 py-3 text-left cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#0A2463] dark:text-blue-200">
          <HelpCircle className="h-4 w-4 text-[#FF6B00]" />
          {lang === "tr"
            ? `Neden Böyle? — Hafta ${week.weekNumber} Peykrun Kural Mantığı`
            : `Why This Structure? — Week ${week.weekNumber} Peykrun Rule Logic`}
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-500" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-500" />
        )}
      </button>

      {open && (
        <div
          data-testid="why-this-week-content"
          className="animate-peyk-step space-y-2 border-t border-[#0A2463]/10 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:text-slate-300"
        >
          {reasons.map((r, i) => (
            <p key={i} className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF6B00]" />
              <span>{r}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

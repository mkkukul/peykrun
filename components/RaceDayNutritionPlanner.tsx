"use client";

import { useMemo, useState } from "react";
import { Droplets, Utensils, Zap, AlertTriangle } from "lucide-react";
import { Lang } from "@/lib/types";

interface RaceDayNutritionPlannerProps {
  lang: Lang;
  initialHours: number;
  isUltra: boolean;
}

export function RaceDayNutritionPlanner({
  lang,
  initialHours,
  isUltra,
}: RaceDayNutritionPlannerProps) {
  const [raceHours, setRaceHours] = useState<number>(
    Math.max(2, Math.min(24, Math.ceil(initialHours || 6)))
  );
  const [carbsPerHour, setCarbsPerHour] = useState<number>(70); // 60-80g rule

  const timeline = useMemo(() => {
    const rows: Array<{
      hourLabel: string;
      flavorBalance: "sweet" | "salty" | "pre";
      carbsG: number;
      bcaaG: number;
      electrolyte: boolean;
      caffeine: boolean;
      menu: { tr: string; en: string };
      hydration: { tr: string; en: string };
    }> = [];

    // Pre-race morning
    rows.push({
      hourLabel: lang === "tr" ? "Start -2.5 Saat" : "Start -2.5h",
      flavorBalance: "pre",
      carbsG: 85,
      bcaaG: 0,
      electrolyte: true,
      caffeine: false,
      menu: {
        tr: "Yulaf + muz + 1 YK bal (veya hassas mide için yarım tabak sade makarna / mercimek çorbası). Yeni gıda DENEME!",
        en: "Oats + banana + 1 tbsp honey (or half plate plain pasta / lentil soup for sensitive stomachs). Never try new food!",
      },
      hydration: {
        tr: "400–500 ml su + hafif kaya tuzu/elektrolit (yudum yudum)",
        en: "400–500 ml water + light rock salt/electrolytes (small sips)",
      },
    });

    const sweetMenus = [
      {
        tr: "1 enerji jeli (su ile) + 2 hurma + yarım muz veya meyve püresi",
        en: "1 energy gel (with water) + 2 dates + half banana or fruit puree",
      },
      {
        tr: "Enerji barı (küçük ısırıklar) + kuru üzüm/kayısı + izotonik içecek",
        en: "Energy bar (small bites) + raisins/apricots + isotonic drink",
      },
    ];

    const saltyMenus = [
      {
        tr: "Tuzlu kraker / ev yapımı tuzlu kurabiye + az yağlı peynir + domates püresi (tatlı bulantısını keser)",
        en: "Salty crackers / homemade salty cookies + low-fat cheese + tomato puree (prevents sweet nausea)",
      },
      {
        tr: "CP sıcak mercimek çorbası veya haşlanmış tuzlu patates + tam tahıllı ekmek + kuruyemiş",
        en: "CP warm lentil soup or salted boiled potatoes + whole-grain bread + nuts",
      },
    ];

    for (let h = 1; h <= raceHours; h++) {
      const isSaltyHour = h % 2 === 0; // Alternate sweet & salty/sour strictly
      const hasBcaa = (isUltra || raceHours >= 4) && h % 2 === 0; // 1g BCAA every 2 hours
      const hasCaffeine = h >= Math.max(3, Math.floor(raceHours * 0.55)) && h % 3 === 0;

      rows.push({
        hourLabel: lang === "tr" ? `Saat ${h}` : `Hour ${h}`,
        flavorBalance: isSaltyHour ? "salty" : "sweet",
        carbsG: carbsPerHour,
        bcaaG: hasBcaa ? 1 : 0,
        electrolyte: true,
        caffeine: hasCaffeine,
        menu: isSaltyHour
          ? saltyMenus[(h / 2 - 1) % saltyMenus.length]
          : sweetMenus[Math.floor(h / 2) % sweetMenus.length],
        hydration: {
          tr: "Susamadan her 2–3 km'de 2–3 yudum su (500–650 ml/saat) + 1 tuz tableti / kaya tuzu",
          en: "2–3 sips every 2–3 km before thirst (500–650 ml/hr) + 1 salt tab / rock salt",
        },
      });
    }

    return rows;
  }, [raceHours, carbsPerHour, isUltra, lang]);

  const totalCarbs = raceHours * carbsPerHour;
  const totalBcaa = timeline.reduce((s, r) => s + r.bcaaG, 0);
  const totalFluidL = +(raceHours * 0.58).toFixed(1);

  return (
    <div data-testid="race-nutrition-planner" className="space-y-4">
      {/* Controls */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="mb-1 flex justify-between text-xs font-bold text-[#0A2463] dark:text-white">
            <span>{lang === "tr" ? "Tahmini Yarış Süresi" : "Est. Race Duration"}</span>
            <span className="text-[#FF6B00]">{raceHours} {lang === "tr" ? "Saat" : "Hours"}</span>
          </div>
          <input
            type="range"
            min={2}
            max={24}
            value={raceHours}
            data-testid="nutrition-hours-slider"
            onChange={(e) => setRaceHours(Number(e.target.value))}
            className="peyk-slider w-full"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="mb-1.5 text-xs font-bold text-[#0A2463] dark:text-white">
            {lang === "tr" ? "Saatlik Karbonhidrat Hedefi (60–80g)" : "Hourly Carb Target (60–80g)"}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[60, 70, 80].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setCarbsPerHour(g)}
                className={`rounded-lg py-1.5 text-xs font-extrabold transition cursor-pointer ${
                  carbsPerHour === g
                    ? "bg-[#FF6B00] text-white"
                    : "border border-slate-200 bg-white text-[#0A2463] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                }`}
              >
                {g}g/s
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Totals Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-[#0A2463] p-3 text-white">
          <div className="text-[10px] font-bold uppercase text-blue-200">
            {lang === "tr" ? "Toplam Karbonhidrat" : "Total Carbs"}
          </div>
          <div className="font-display text-lg font-extrabold text-[#FF6B00] tabular-nums">
            {totalCarbs} g
          </div>
        </div>
        <div className="rounded-xl bg-[#0A2463] p-3 text-white">
          <div className="text-[10px] font-bold uppercase text-blue-200">
            BCAA (2 Saatte 1g)
          </div>
          <div className="font-display text-lg font-extrabold text-white tabular-nums">
            {totalBcaa} g
          </div>
        </div>
        <div className="rounded-xl bg-[#0A2463] p-3 text-white">
          <div className="text-[10px] font-bold uppercase text-blue-200">
            {lang === "tr" ? "Elektrolit / Tuz" : "Electrolyte Tabs"}
          </div>
          <div className="font-display text-lg font-extrabold text-emerald-300 tabular-nums">
            {raceHours} {lang === "tr" ? "adet" : "tabs"}
          </div>
        </div>
        <div className="rounded-xl bg-[#0A2463] p-3 text-white">
          <div className="text-[10px] font-bold uppercase text-blue-200">
            {lang === "tr" ? "Tahmini Sıvı" : "Est. Fluid"}
          </div>
          <div className="font-display text-lg font-extrabold text-sky-300 tabular-nums">
            ~{totalFluidL} L
          </div>
        </div>
      </div>

      {/* Hyponatremia Warning */}
      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B00]" />
        <span>
          {lang === "tr"
            ? "Hiponatremi & Bulantı Kuralı: Yalnızca tatlı jel/içecek tüketimi mide bulantısına, katı gıda/tuz olmadan aşırı saf su tüketimi su zehirlenmesine yol açar. Her çift saatte tuzlu/ekşi gerçek gıdaya geç ve CP duraklarını kısa tut."
            : "Hyponatremia & Nausea Rule: Sweet-only fueling triggers nausea, and excess plain water without solids/salt causes water intoxication. Alternate to salty/savory foods on even hours and keep CP stops brief."}
        </span>
      </div>

      {/* Hour-by-Hour Timeline */}
      <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
        {timeline.map((row) => (
          <div
            key={row.hourLabel}
            className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-800/80"
          >
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-[#0A2463] px-2.5 py-0.5 font-display text-xs font-extrabold text-white">
                  {row.hourLabel}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    row.flavorBalance === "salty"
                      ? "bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200"
                      : row.flavorBalance === "sweet"
                      ? "bg-orange-100 text-[#FF6B00] dark:bg-orange-950/70"
                      : "bg-blue-100 text-[#0A2463] dark:bg-blue-900/60 dark:text-blue-200"
                  }`}
                >
                  {row.flavorBalance === "salty"
                    ? lang === "tr"
                      ? "Tuzlu / Ekşi Denge"
                      : "Salty / Savory Balance"
                    : row.flavorBalance === "sweet"
                    ? lang === "tr"
                      ? "Tatlı / Hızlı Karb"
                      : "Sweet / Fast Carbs"
                    : lang === "tr"
                    ? "Yarış Sabahı"
                    : "Race Morning"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[#0A2463] dark:bg-slate-700 dark:text-white">
                  {row.carbsG}g Karb
                </span>
                {row.bcaaG > 0 && (
                  <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-white">
                    +{row.bcaaG}g BCAA
                  </span>
                )}
                {row.electrolyte && (
                  <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200">
                    {lang === "tr" ? "Elektrolit" : "Electrolyte"}
                  </span>
                )}
                {row.caffeine && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-[#FF6B00] px-1.5 py-0.5 text-white">
                    <Zap className="h-2.5 w-2.5" />
                    {lang === "tr" ? "Kafein" : "Caffeine"}
                  </span>
                )}
              </div>
            </div>

            <p className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
              <Utensils className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF6B00]" />
              <span>{row.menu[lang]}</span>
            </p>
            <p className="mt-1 flex items-start gap-1.5 text-slate-500 dark:text-slate-400">
              <Droplets className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />
              <span>{row.hydration[lang]}</span>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

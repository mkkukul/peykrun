"use client";

import { useMemo, useState } from "react";
import {
  CheckSquare,
  Square,
  Backpack,
  Utensils,
  ShieldAlert,
  HeartPulse,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import rules from "@/data/rules.json";
import { ChecklistSection, Lang } from "@/lib/types";
import { t } from "@/lib/i18n";

interface NutritionGearChecklistProps {
  lang: Lang;
  sections: ChecklistSection[];
  checkedIds: Record<string, boolean>;
  onToggleItem: (id: string) => void;
}

const SECTION_ICONS: Record<string, React.ReactNode> = {
  "pre-race-nutrition": <Utensils className="h-4 w-4 text-[#FF6B00]" />,
  "in-race-fueling": <HeartPulse className="h-4 w-4 text-[#FF6B00]" />,
  "gear-safety": <Backpack className="h-4 w-4 text-[#FF6B00]" />,
  "recovery-strategy": <ShieldAlert className="h-4 w-4 text-[#FF6B00]" />,
  "drills-library": <Sparkles className="h-4 w-4 text-[#FF6B00]" />,
};

type FilterTab = "all" | "nutrition" | "gear" | "drills";

export function NutritionGearChecklist({
  lang,
  sections,
  checkedIds,
  onToggleItem,
}: NutritionGearChecklistProps) {
  const copy = t(lang);
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("all");

  // Build comprehensive drills section from rules.json so users can search all breathing, balance, hill & barefoot drills
  const allSections: ChecklistSection[] = useMemo(() => {
    const drillsSection: ChecklistSection = {
      id: "drills-library",
      title: {
        tr: "Nefes, Denge & Teknik Koşu Drilleri",
        en: "Breathing, Balance & Technical Drills",
      },
      badge: { tr: "Haftada 3 Gün", en: "3x / Week" },
      items: [
        {
          id: "drill-478",
          text: {
            tr: `${rules.drills.breathing.fourSevenEight.name.tr}: ${rules.drills.breathing.fourSevenEight.cadence.tr} (H1: 3dk, H2: 5dk, H3+: 7dk)`,
            en: `${rules.drills.breathing.fourSevenEight.name.en}: ${rules.drills.breathing.fourSevenEight.cadence.en} (W1: 3m, W2: 5m, W3+: 7m)`,
          },
          priority: "critical",
        },
        {
          id: "drill-lion",
          text: {
            tr: `${rules.drills.breathing.lionBreath.name.tr}: ${rules.drills.breathing.lionBreath.protocol.tr}`,
            en: `${rules.drills.breathing.lionBreath.name.en}: ${rules.drills.breathing.lionBreath.protocol.en}`,
          },
        },
        {
          id: "drill-backward",
          text: {
            tr: `${rules.drills.specialRunning.backwardRunning.name.tr}: ${rules.drills.specialRunning.backwardRunning.benefit.tr}`,
            en: `${rules.drills.specialRunning.backwardRunning.name.en}: ${rules.drills.specialRunning.backwardRunning.benefit.en}`,
          },
        },
        {
          id: "drill-hands-back",
          text: {
            tr: `${rules.drills.specialRunning.handsBehindBack.name.tr}: ${rules.drills.specialRunning.handsBehindBack.protocol.tr}`,
            en: `${rules.drills.specialRunning.handsBehindBack.name.en}: ${rules.drills.specialRunning.handsBehindBack.protocol.en}`,
          },
        },
        ...rules.drills.balanceDrills.list.slice(0, 6).map((b, idx) => ({
          id: `drill-bal-${idx}`,
          text: {
            tr: `Denge Drili: ${b.tr}`,
            en: `Balance Drill: ${b.en}`,
          },
        })),
      ],
    };

    return [...sections, drillsSection];
  }, [sections]);

  const filteredSections = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr");
    return allSections
      .filter((sec) => {
        if (activeTab === "nutrition") {
          return sec.id === "pre-race-nutrition" || sec.id === "in-race-fueling";
        }
        if (activeTab === "gear") {
          return sec.id === "gear-safety";
        }
        if (activeTab === "drills") {
          return sec.id === "drills-library" || sec.id === "recovery-strategy";
        }
        return true;
      })
      .map((sec) => {
        if (!q) return sec;
        const matchedItems = sec.items.filter(
          (item) =>
            item.text.tr.toLocaleLowerCase("tr").includes(q) ||
            item.text.en.toLowerCase().includes(q)
        );
        return { ...sec, items: matchedItems };
      })
      .filter((sec) => sec.items.length > 0);
  }, [allSections, activeTab, query]);

  return (
    <section
      data-testid="nutrition-gear-checklist"
      className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#0A2463] dark:text-white">
            {copy.checklistTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {copy.checklistSubtitle}
          </p>
        </div>

        {/* Instant Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            data-testid="checklist-search-input"
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === "tr"
                ? "Beslenme, ekipman, dril ara (ör. BCAA, 4-7-8, baton)..."
                : "Search nutrition, gear, drills (e.g. BCAA, 4-7-8, poles)..."
            }
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-xs font-medium text-slate-800 focus:border-[#FF6B00] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="mb-4 flex flex-wrap gap-2">
        {(
          [
            { id: "all", tr: "Tümü", en: "All" },
            { id: "nutrition", tr: "Beslenme & Hidrasyon", en: "Nutrition & Hydration" },
            { id: "gear", tr: "Ekipman & Güvenlik", en: "Gear & Safety" },
            { id: "drills", tr: "Driller & Toparlanma", en: "Drills & Recovery" },
          ] as { id: FilterTab; tr: string; en: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              activeTab === tab.id
                ? "bg-[#0A2463] text-white"
                : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {tab[lang]}
          </button>
        ))}
      </div>

      {filteredSections.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
          {lang === "tr"
            ? `"${query}" için eşleşen madde bulunamadı.`
            : `No items matching "${query}".`}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredSections.map((section) => {
            const checkedCount = section.items.filter((i) => checkedIds[i.id]).length;
            return (
              <div
                key={section.id}
                className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {SECTION_ICONS[section.id]}
                    <h3 className="font-display text-sm font-extrabold text-[#0A2463] dark:text-white">
                      {section.title[lang]}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {section.badge && (
                      <span className="rounded-full bg-[#FF6B00]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF6B00]">
                        {section.badge[lang]}
                      </span>
                    )}
                    <span className="text-[11px] font-bold text-slate-500 tabular-nums dark:text-slate-400">
                      {checkedCount}/{section.items.length}
                    </span>
                  </div>
                </div>

                <ul className="space-y-2">
                  {section.items.map((item) => {
                    const checked = Boolean(checkedIds[item.id]);
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => onToggleItem(item.id)}
                          className={`flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left text-xs transition cursor-pointer ${
                            checked
                              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 line-through dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                              : item.priority === "critical"
                              ? "border-orange-200/80 bg-white text-slate-800 hover:border-[#FF6B00] dark:border-orange-900/60 dark:bg-slate-900 dark:text-slate-200"
                              : "border-slate-200/70 bg-white text-slate-700 hover:border-[#0A2463]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          ) : (
                            <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                          )}
                          <span className="leading-relaxed">{item.text[lang]}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

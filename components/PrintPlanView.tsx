"use client";

import { DAY_LABELS, DISTANCE_LABELS, t } from "@/lib/i18n";
import { Lang, TrainingPlan, WorkoutLogEntry } from "@/lib/types";

interface PrintPlanViewProps {
  lang: Lang;
  plan: TrainingPlan;
  logs?: Record<string, WorkoutLogEntry>;
}

export function PrintPlanView({ lang, plan, logs = {} }: PrintPlanViewProps) {
  const copy = t(lang);
  const loggedList = Object.values(logs).sort((a, b) => a.weekNumber - b.weekNumber);

  return (
    <div className="print-only mx-auto max-w-4xl bg-white text-slate-900">
      {/* Print Header */}
      <div className="mb-5 flex items-center justify-between border-b-2 border-[#0A2463] pb-4">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="Peykrun"
            className="h-14 w-14 rounded-lg border border-slate-200 object-contain p-1"
          />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#0A2463]">
              Peyk<span className="text-[#FF6B00]">run</span>
            </h1>
            <p className="text-xs text-slate-600">{copy.printGeneratedBy}</p>
          </div>
        </div>
        <div className="text-right text-xs">
          <div className="font-bold text-[#0A2463]">
            {DISTANCE_LABELS[plan.profile.distance][lang]} ({plan.profile.targetDistanceKm} km / +{plan.profile.targetElevationGainM}m D+) • {plan.profile.weeks}{" "}
            {copy.weekUnit}
          </div>
          <div className="text-slate-600">
            {copy.statsTotalKm}: {plan.totalPlanKm} km | {copy.statsTotalElev}: +{plan.totalPlanElevationM}m | {copy.estimatedFinishLabel}: {plan.paces.estimatedFinishFormatted}
          </div>
          <div className="text-slate-600">
            10K: {plan.paces.tenKPaceFormatted} {copy.paceUnit} | {copy.climbPaceLabel}: {plan.paces.uphillClimb.targetRange} | {copy.descentPaceLabel}: {plan.paces.downhillTech.targetRange}
            {plan.profile.surface === "altitude" ? " • 2.000m+ (-20%)" : ""}
          </div>
        </div>
      </div>

      {/* Pace Zones */}
      <div className="mb-5 grid grid-cols-4 gap-2 text-xs">
        {[
          { k: lang === "tr" ? "Kolay / Uzun" : "Easy / Long", v: plan.paces.easy.targetRange },
          { k: lang === "tr" ? "Normal" : "Steady", v: plan.paces.normal.targetRange },
          { k: lang === "tr" ? "Tempo" : "Tempo", v: plan.paces.tempo.targetRange },
          { k: lang === "tr" ? "İnterval" : "Interval", v: plan.paces.interval.targetRange },
        ].map((z) => (
          <div
            key={z.k}
            className="rounded border border-slate-300 bg-slate-50 p-2 text-center"
          >
            <div className="text-[10px] font-bold text-slate-500">{z.k}</div>
            <div className="font-bold text-[#0A2463]">
              {z.v} {copy.paceUnit}
            </div>
          </div>
        ))}
      </div>

      {/* Weekly Schedule Table */}
      <h2 className="mb-3 font-display text-base font-extrabold text-[#0A2463]">
        {copy.printWeeklyOverview}
      </h2>
      <div className="space-y-4">
        {plan.weeks.map((week) => (
          <div
            key={week.weekNumber}
            className="print-avoid-break rounded-lg border border-slate-300 p-3"
          >
            <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-1.5 text-xs">
              <span className="font-extrabold text-[#0A2463]">
                {copy.weekPrefix} {week.weekNumber} — {week.phaseLabel[lang]}
              </span>
              <span className="font-extrabold text-[#FF6B00]">
                {week.totalKm} km
                {week.targetElevationGainM > 0 ? ` • +${week.targetElevationGainM}m D+` : ""}{" "}
                (%{week.ratios.endurance}/%{week.ratios.speedTempo}/%
                {week.ratios.strengthHills})
              </span>
            </div>
            <table className="w-full border-collapse text-left text-[10px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1 pr-2 font-bold">
                    {lang === "tr" ? "Gün" : "Day"}
                  </th>
                  <th className="py-1 pr-2 font-bold">
                    {lang === "tr" ? "Antrenman" : "Workout"}
                  </th>
                  <th className="py-1 pr-2 font-bold">km</th>
                  <th className="py-1 font-bold">
                    {lang === "tr" ? "Tempo" : "Pace"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {week.days.map((d) => (
                  <tr key={d.id} className="border-b border-slate-100">
                    <td className="py-1 pr-2 font-bold text-[#0A2463]">
                      {DAY_LABELS[d.day][lang === "tr" ? "shortTr" : "shortEn"]}
                    </td>
                    <td className="py-1 pr-2">
                      <span className="font-semibold">{d.title[lang]}</span>
                      <span className="text-slate-500"> — {d.detail[lang]}</span>
                    </td>
                    <td className="py-1 pr-2 font-bold">
                      {d.km > 0 ? `${d.km}` : "—"}
                    </td>
                    <td className="py-1">
                      {d.paceRange !== "—" ? `${d.paceRange} ${copy.paceUnit}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* Digital Training Logbook Print Table */}
      {loggedList.length > 0 && (
        <div className="print-page-break mt-6">
          <h2 className="mb-3 font-display text-base font-extrabold text-[#0A2463]">
            {lang === "tr" ? "Dijital Antrenman Defteri Kayıtları" : "Digital Training Logbook Entries"}
          </h2>
          <table className="w-full border-collapse text-left text-[10px]">
            <thead>
              <tr className="border-b-2 border-[#0A2463] text-[#0A2463]">
                <th className="py-1.5 pr-2">{lang === "tr" ? "Hafta/Gün" : "Wk/Day"}</th>
                <th className="py-1.5 pr-2">{lang === "tr" ? "Gerçekleşen km" : "Actual km"}</th>
                <th className="py-1.5 pr-2">D+ (m)</th>
                <th className="py-1.5 pr-2">{lang === "tr" ? "Süre (dk)" : "Min"}</th>
                <th className="py-1.5 pr-2">{lang === "tr" ? "Tempo" : "Pace"}</th>
                <th className="py-1.5 pr-2">{lang === "tr" ? "His" : "Feel"}</th>
                <th className="py-1.5">{lang === "tr" ? "Kaynak / Not" : "Source / Notes"}</th>
              </tr>
            </thead>
            <tbody>
              {loggedList.map((e) => (
                <tr key={e.workoutId} className="border-b border-slate-200">
                  <td className="py-1 pr-2 font-bold">
                    H{e.weekNumber} {DAY_LABELS[e.day][lang === "tr" ? "shortTr" : "shortEn"]}
                  </td>
                  <td className="py-1 pr-2 font-bold">{e.actualKm} km</td>
                  <td className="py-1 pr-2">+{e.actualElevationM}m</td>
                  <td className="py-1 pr-2">{e.actualDurationMin} dk</td>
                  <td className="py-1 pr-2">{e.avgPaceStr}</td>
                  <td className="py-1 pr-2 font-bold">
                    {e.feeling === "pain"
                      ? lang === "tr"
                        ? "Ağrı Var"
                        : "Pain"
                      : e.feeling === "tired"
                      ? lang === "tr"
                        ? "Yorgun"
                        : "Tired"
                      : lang === "tr"
                      ? "İyi"
                      : "Good"}
                  </td>
                  <td className="py-1">
                    {e.watchSource || "Manual"}
                    {e.notes ? ` — ${e.notes}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Nutrition & Gear Summary */}
      <div className="print-page-break mt-6">
        <h2 className="mb-3 font-display text-base font-extrabold text-[#0A2463]">
          {copy.printChecklistHeader}
        </h2>
        <div className="grid grid-cols-2 gap-3 text-[10px]">
          {plan.checklists.map((sec) => (
            <div
              key={sec.id}
              className="print-avoid-break rounded-lg border border-slate-300 p-3"
            >
              <h3 className="mb-1.5 font-bold text-[#0A2463]">
                {sec.title[lang]}
              </h3>
              <ul className="space-y-1">
                {sec.items.map((item) => (
                  <li key={item.id}>☐ {item.text[lang]}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

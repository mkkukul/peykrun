import { DayOfWeek, Lang, TrainingPlan } from "./types";
import { DISTANCE_LABELS } from "./i18n";

const DAY_INDEX: Record<DayOfWeek, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

function getNextMonday(): Date {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 1 ? 0 : (8 - day) % 7;
  d.setDate(d.getDate() + diff);
  d.setHours(7, 0, 0, 0);
  return d;
}

function formatIcsDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function generatePlanIcs(plan: TrainingPlan, lang: Lang): string {
  const startMonday = getNextMonday();
  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const distanceLabel = DISTANCE_LABELS[plan.profile.distance][lang];
  const paceUnit = lang === "tr" ? "dk/km" : "min/km";

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Peykrun//Training Engine//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:Peykrun — ${escapeIcsText(distanceLabel)}`,
  ];

  for (const week of plan.weeks) {
    for (const workout of week.days) {
      if (workout.type === "rest") continue;

      const eventDate = new Date(startMonday);
      eventDate.setDate(
        startMonday.getDate() + (week.weekNumber - 1) * 7 + DAY_INDEX[workout.day]
      );
      const nextDate = new Date(eventDate);
      nextDate.setDate(eventDate.getDate() + 1);

      const summary = `Peykrun W${week.weekNumber}: ${workout.title[lang]}`;
      const descParts = [
        workout.detail[lang],
        workout.km > 0 ? `${lang === "tr" ? "Mesafe" : "Distance"}: ${workout.km} km` : "",
        workout.elevationGainM && workout.elevationGainM > 0
          ? `${lang === "tr" ? "Hedef İrtifa (D+)" : "Target Elevation (D+)"}: +${workout.elevationGainM} m`
          : "",
        workout.paceRange !== "—"
          ? `${lang === "tr" ? "Hedef Tempo" : "Target Pace"}: ${workout.paceRange} ${paceUnit}`
          : "",
        workout.warmupCooldown ? workout.warmupCooldown[lang] : "",
        ...workout.drills.map((dr) => `• ${dr[lang]}`),
        workout.coachTip ? `Peykrun: ${workout.coachTip[lang]}` : "",
      ].filter(Boolean);

      lines.push(
        "BEGIN:VEVENT",
        `UID:peykrun-${workout.id}-${formatIcsDate(eventDate)}@peykrun.com`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${formatIcsDate(eventDate)}`,
        `DTEND;VALUE=DATE:${formatIcsDate(nextDate)}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`,
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeIcsText(`Peykrun: ${workout.title[lang]}`)}`,
        "TRIGGER:-PT60M",
        "END:VALARM",
        "END:VEVENT"
      );
    }
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadPlanIcs(plan: TrainingPlan, lang: Lang): void {
  const content = generatePlanIcs(plan, lang);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `peykrun-${plan.profile.distance}-${plan.profile.weeks}w.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

import { AthleteProfile, DailyWorkout, DayOfWeek, Lang, TrainingPlan, TrainingWeek } from "./types";
import { DAY_LABELS, DISTANCE_LABELS } from "./i18n";

const DAY_INDEX: Record<DayOfWeek, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

export function getMondayOfWeek(referenceDate: Date = new Date()): Date {
  const d = new Date(referenceDate);
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(7, 0, 0, 0);
  return d;
}

export function getWorkoutScheduledDate(
  planStartIso: string,
  weekNumber: number,
  day: DayOfWeek
): Date {
  const base = getMondayOfWeek(new Date(planStartIso));
  base.setDate(base.getDate() + (weekNumber - 1) * 7 + DAY_INDEX[day]);
  base.setHours(7, 0, 0, 0);
  return base;
}

export function buildGoogleCalendarUrl(
  workout: DailyWorkout,
  lang: Lang,
  planStartIso: string
): string {
  const start = getWorkoutScheduledDate(planStartIso, workout.weekNumber, workout.day);
  const end = new Date(start.getTime() + 90 * 60 * 1000); // 90 min default block

  const fmtUtc = (dt: Date) =>
    dt.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  const paceUnit = lang === "tr" ? "dk/km" : "min/km";
  const title = `Peykrun H${workout.weekNumber}: ${workout.title[lang]}`;
  const details = [
    workout.detail[lang],
    workout.km > 0 ? `${lang === "tr" ? "Mesafe" : "Distance"}: ${workout.km} km` : "",
    workout.elevationGainM && workout.elevationGainM > 0
      ? `D+: +${workout.elevationGainM}m`
      : "",
    workout.paceRange !== "—"
      ? `${lang === "tr" ? "Hedef Tempo" : "Target Pace"}: ${workout.paceRange} ${paceUnit}`
      : "",
    workout.warmupCooldown ? workout.warmupCooldown[lang] : "",
    ...workout.drills.map((d) => `• ${d[lang]}`),
    "peykrun.com",
  ]
    .filter(Boolean)
    .join("\n");

  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", title);
  url.searchParams.set("dates", `${fmtUtc(start)}/${fmtUtc(end)}`);
  url.searchParams.set("details", details);
  return url.toString();
}

export function encodeProfileToShareParam(profile: AthleteProfile): string {
  const compact = {
    d: profile.distance,
    w: profile.weeks,
    r: profile.racePreset,
    km: profile.targetDistanceKm,
    el: profile.targetElevationGainM,
    ma: profile.maxCourseAltitudeM,
    ex: profile.experience,
    v: profile.currentVolume,
    s10: profile.tenKSeconds || profile.tenKMinutes * 60,
    dpw: profile.daysPerWeek,
    sf: profile.surface,
    ag: profile.ageGroup,
    sa: profile.sensitiveArea,
    lr: profile.longRunDay,
  };
  const json = JSON.stringify(compact);
  if (typeof window === "undefined") return "";
  return btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function decodeProfileFromShareParam(
  param: string
): Partial<AthleteProfile> | null {
  try {
    const padded = param.replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(escape(atob(padded)));
    const c = JSON.parse(json);
    if (!c || typeof c !== "object") return null;
    const sec = Number(c.s10) || 3000;
    return {
      distance: c.d,
      weeks: c.w,
      racePreset: c.r,
      targetDistanceKm: Number(c.km) || 50,
      targetElevationGainM: Number(c.el) || 1500,
      maxCourseAltitudeM: Number(c.ma) || 1200,
      experience: c.ex,
      currentVolume: c.v,
      tenKSeconds: sec,
      tenKMinutes: Math.round(sec / 60),
      daysPerWeek: c.dpw,
      surface: c.sf,
      ageGroup: c.ag,
      sensitiveArea: c.sa,
      longRunDay: c.lr,
    };
  } catch {
    return null;
  }
}

export function buildShareablePlanUrl(profile: AthleteProfile): string {
  if (typeof window === "undefined") return "https://peykrun.com";
  const encoded = encodeProfileToShareParam(profile);
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set("p", encoded);
  return url.toString();
}

export function buildWhatsAppTodayUrl(
  workout: DailyWorkout,
  lang: Lang,
  shareUrl: string
): string {
  const paceUnit = lang === "tr" ? "dk/km" : "min/km";
  const text =
    lang === "tr"
      ? `🏃 Peykrun — Bugünün Antrenmanı (Hafta ${workout.weekNumber} • ${DAY_LABELS[workout.day].tr})\n` +
        `• ${workout.title.tr}\n` +
        `${workout.km > 0 ? `• Mesafe: ${workout.km} km` : ""}${
          workout.elevationGainM ? ` | +${workout.elevationGainM}m D+` : ""
        }\n` +
        `${workout.paceRange !== "—" ? `• Hedef Tempo: ${workout.paceRange} ${paceUnit}\n` : ""}` +
        `• ${workout.detail.tr}\n\nPlan linki: ${shareUrl}`
      : `🏃 Peykrun — Today's Workout (Week ${workout.weekNumber} • ${DAY_LABELS[workout.day].en})\n` +
        `• ${workout.title.en}\n` +
        `${workout.km > 0 ? `• Distance: ${workout.km} km` : ""}${
          workout.elevationGainM ? ` | +${workout.elevationGainM}m D+` : ""
        }\n` +
        `${workout.paceRange !== "—" ? `• Target Pace: ${workout.paceRange} ${paceUnit}\n` : ""}` +
        `• ${workout.detail.en}\n\nPlan link: ${shareUrl}`;

  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildWhatsAppWeekUrl(
  plan: TrainingPlan,
  week: TrainingWeek,
  lang: Lang,
  shareUrl: string
): string {
  const distName = DISTANCE_LABELS[plan.profile.distance][lang];
  const dayLines = week.days
    .map(
      (d) =>
        `${DAY_LABELS[d.day][lang === "tr" ? "shortTr" : "shortEn"]}: ${d.title[lang]}${
          d.km > 0 ? ` (${d.km}K${d.elevationGainM ? ` +${d.elevationGainM}m` : ""})` : ""
        }`
    )
    .join("\n");

  const header =
    lang === "tr"
      ? `🏃 Peykrun — ${distName} • Hafta ${week.weekNumber} (${week.totalKm} km${
          week.targetElevationGainM > 0 ? ` • +${week.targetElevationGainM}m D+` : ""
        })\nTahmini Bitiş: ${plan.paces.estimatedFinishFormatted}\n\n`
      : `🏃 Peykrun — ${distName} • Week ${week.weekNumber} (${week.totalKm} km${
          week.targetElevationGainM > 0 ? ` • +${week.targetElevationGainM}m D+` : ""
        })\nEst. Finish: ${plan.paces.estimatedFinishFormatted}\n\n`;

  const footer = `\n\n${lang === "tr" ? "Canlı Planım" : "My Live Plan"}: ${shareUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(header + dayLines + footer)}`;
}

import { DAY_LABELS } from "./i18n";
import { Lang, LogbookFeeling, TrainingPlan, WorkoutLogEntry } from "./types";

const FEELING_LABEL: Record<LogbookFeeling, { tr: string; en: string }> = {
  good: { tr: "İyi", en: "Good" },
  tired: { tr: "Yorgun", en: "Tired" },
  pain: { tr: "Ağrı Var", en: "Pain" },
};

function csvEscape(val: string | number | undefined): string {
  const s = String(val ?? "");
  if (/[",\n;]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function downloadLogbookExcelCsv(
  plan: TrainingPlan,
  logs: Record<string, WorkoutLogEntry>,
  lang: Lang
): void {
  const headers =
    lang === "tr"
      ? [
          "Hafta",
          "Gün",
          "Planlanan Antrenman",
          "Planlanan km",
          "Planlanan D+ (m)",
          "Durum",
          "Gerçekleşen km",
          "Gerçekleşen D+ (m)",
          "Süre (dk)",
          "Ort. Tempo (dk/km)",
          "His / Ağrı",
          "Kaynak",
          "Notlar",
        ]
      : [
          "Week",
          "Day",
          "Planned Workout",
          "Planned km",
          "Planned D+ (m)",
          "Status",
          "Actual km",
          "Actual D+ (m)",
          "Duration (min)",
          "Avg Pace (min/km)",
          "Feeling / Pain",
          "Source",
          "Notes",
        ];

  const rows: string[] = [headers.map(csvEscape).join(",")];

  for (const week of plan.weeks) {
    for (const day of week.days) {
      const log = logs[day.id];
      const status = log
        ? lang === "tr"
          ? "Yapıldı"
          : "Logged"
        : day.type === "rest"
        ? lang === "tr"
          ? "Dinlenme"
          : "Rest"
        : lang === "tr"
        ? "Planlı"
        : "Planned";

      rows.push(
        [
          week.weekNumber,
          DAY_LABELS[day.day][lang],
          day.title[lang],
          day.km,
          day.elevationGainM ?? 0,
          status,
          log ? log.actualKm : "",
          log ? log.actualElevationM : "",
          log ? log.actualDurationMin : "",
          log ? log.avgPaceStr : "",
          log ? FEELING_LABEL[log.feeling][lang] : "",
          log ? log.watchSource || (lang === "tr" ? "Manuel" : "Manual") : "",
          log?.notes ?? "",
        ]
          .map(csvEscape)
          .join(",")
      );
    }
  }

  // UTF-8 BOM ensures Microsoft Excel opens Turkish characters flawlessly
  const csvContent = "\uFEFF" + rows.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `peykrun-antrenman-defteri-${plan.profile.distance}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

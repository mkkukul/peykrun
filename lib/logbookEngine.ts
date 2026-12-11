import { calculatePaceZones } from "./paceCalculator";
import {
  LogbookAdaptationInfo,
  TrainingPlan,
  WorkoutLogEntry,
  WorkoutType,
} from "./types";

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function roundTo10(n: number): number {
  return Math.max(0, Math.round(n / 10) * 10);
}

export interface LogbookPlanResult {
  plan: TrainingPlan;
  adaptations: LogbookAdaptationInfo[];
  painActiveWeeks: number[];
}

export function applyLogbookAdaptationToPlan(
  plan: TrainingPlan,
  logs: Record<string, WorkoutLogEntry>
): LogbookPlanResult {
  const entries = Object.values(logs);
  if (entries.length === 0) {
    return { plan, adaptations: [], painActiveWeeks: [] };
  }

  // Group log entries by weekNumber
  const byWeek = new Map<number, WorkoutLogEntry[]>();
  for (const entry of entries) {
    const arr = byWeek.get(entry.weekNumber) ?? [];
    arr.push(entry);
    byWeek.set(entry.weekNumber, arr);
  }

  const painActiveWeeks: number[] = [];
  const nextWeekAdj = new Map<number, LogbookAdaptationInfo>();

  for (const week of plan.weeks) {
    const wLogs = byWeek.get(week.weekNumber) ?? [];
    if (wLogs.length === 0) continue;

    const hasPain = wLogs.some((l) => l.feeling === "pain");
    const tiredCount = wLogs.filter((l) => l.feeling === "tired").length;
    const loggedKm = wLogs.reduce((s, l) => s + (l.actualKm || 0), 0);
    const plannedForLogged = wLogs.reduce((s, l) => {
      const matched = week.days.find((d) => d.id === l.workoutId);
      return s + (matched?.km || 0);
    }, 0);

    if (hasPain) {
      painActiveWeeks.push(week.weekNumber);
      const nextWk = week.weekNumber + 1;
      if (nextWk <= plan.weeks.length) {
        nextWeekAdj.set(nextWk, {
          weekNumber: nextWk,
          type: "pain_protection",
          volumeMultiplier: 0.75,
          paceSlowdownPct: 10,
          message: {
            tr: `Hafta ${week.weekNumber} defterinde "Ağrı Var" kaydı bulunduğu için Hafta ${nextWk} koruma moduna çekildi (-%25 hacim, +%10 rahat tempo). Uzman onayı olmadan sert yüklenmeye dönme.`,
            en: `Because "Pain" was logged in Week ${week.weekNumber}, Week ${nextWk} shifted to Protection Mode (-25% volume, +10% easier pace). Do not resume hard intensity without specialist clearance.`,
          },
        });
      }
      continue;
    }

    const overRatio =
      plannedForLogged > 0 ? loggedKm / plannedForLogged : 1.0;

    if (tiredCount >= 2 || overRatio > 1.2) {
      const nextWk = week.weekNumber + 1;
      if (nextWk <= plan.weeks.length && !nextWeekAdj.has(nextWk)) {
        nextWeekAdj.set(nextWk, {
          weekNumber: nextWk,
          type: "fatigue_cutback",
          volumeMultiplier: 0.85,
          paceSlowdownPct: 6,
          message: {
            tr: `Hafta ${week.weekNumber} defterindeki yorgunluk/yüksek yük verilerine göre Hafta ${nextWk} hacmi -%15 düşürüldü ve tempolar +%6 yumuşatıldı (soğuk su/masaj ve uyku öncelikli).`,
            en: `Based on Week ${week.weekNumber} fatigue/high-load log entries, Week ${nextWk} volume is reduced by -15% and paces softened by +6% (prioritize cold water/massage & sleep).`,
          },
        });
      }
    } else if (wLogs.length >= 2 && overRatio < 0.65) {
      const nextWk = week.weekNumber + 1;
      if (nextWk <= plan.weeks.length && !nextWeekAdj.has(nextWk)) {
        nextWeekAdj.set(nextWk, {
          weekNumber: nextWk,
          type: "low_compliance_safe",
          volumeMultiplier: 0.9,
          paceSlowdownPct: 4,
          message: {
            tr: `Hafta ${week.weekNumber} gerçekleşen hacmi hedefin altında kaldı — Peykrun telafi yığmama kuralı gereği eksik km eklenmedi, Hafta ${nextWk} güvenli dönüş için -%10 hafifletildi.`,
            en: `Week ${week.weekNumber} actual mileage was below target — per Peykrun's never-stack rule, missed km is NOT added and Week ${nextWk} eases -10% for a safe rebuild.`,
          },
        });
      }
    }
  }

  const tenKSec = plan.profile.tenKSeconds || plan.profile.tenKMinutes * 60;

  const updatedWeeks = plan.weeks.map((week) => {
    const isPainWeek = painActiveWeeks.includes(week.weekNumber);
    const adj = nextWeekAdj.get(week.weekNumber);

    if (!isPainWeek && !adj) return week;

    const slowdown = isPainWeek ? 15 : adj?.paceSlowdownPct || 0;
    const volMult = isPainWeek ? 0.5 : adj?.volumeMultiplier || 1;

    const adjPaces = calculatePaceZones(
      tenKSec,
      plan.profile.surface,
      slowdown,
      plan.profile.targetDistanceKm,
      plan.profile.targetElevationGainM
    );

    const days = week.days.map((day) => {
      const alreadyLogged = Boolean(logs[day.id]);
      if (alreadyLogged || day.type === "rest") return day;

      if (isPainWeek) {
        // Shift remaining unlogged workouts in the pain week into strict Protection Mode
        const wasHard =
          day.type === "tempo" ||
          day.type === "interval" ||
          day.type === "hill" ||
          day.type === "long" ||
          day.type === "fartlek";

        const nextType: WorkoutType = wasHard ? "cross" : "easy";
        const nextKm = wasHard ? 0 : round1(Math.max(3, day.km * volMult));
        return {
          ...day,
          type: nextType,
          km: nextKm,
          elevationGainM: nextKm > 0 && day.elevationGainM ? roundTo10(day.elevationGainM * 0.35) : 0,
          paceRange: nextType === "easy" ? adjPaces.easy.targetRange : "—",
          isProtectionMode: true,
          isLogbookAdjusted: true,
          title: wasHard
            ? {
                tr: "Koruma Modu: Dinlenme / Ağrısız Toparlanma",
                en: "Protection Mode: Rest / Pain-Free Recovery",
              }
            : {
                tr: `Koruma Modu: ${nextKm}K Çok Hafif (Ağrı Yoksa)`,
                en: `Protection Mode: ${nextKm}K Very Light (Only if Pain-Free)`,
              },
          detail: {
            tr: "Antrenmanı kes, dinlen ve bir uzmana danış. Ağrı sürüyorsa kesinlikle koşma; yalnızca 4-7-8 nefes ve tam dinlenme uygula.",
            en: "Stop training, rest, and consult a specialist. Do not run if pain persists; focus solely on 4-7-8 breathing and full rest.",
          },
          coachTip: {
            tr: "Koruma Modu Aktif: Ağrı geçene kadar sert antrenmanlar askıya alındı.",
            en: "Protection Mode Active: Hard sessions paused until pain clears.",
          },
        };
      }

      // Next-week automatic adaptation from previous week's logbook
      if (adj && day.km > 0) {
        const nextKm = round1(Math.max(2, day.km * adj.volumeMultiplier));
        const nextElev = day.elevationGainM
          ? roundTo10(day.elevationGainM * adj.volumeMultiplier)
          : undefined;
        const paceMap: Record<WorkoutType, string> = {
          walkJog: adjPaces.walkJog.targetRange,
          easy: adjPaces.easy.targetRange,
          normal: adjPaces.normal.targetRange,
          long: adjPaces.long.targetRange,
          tempo: adjPaces.tempo.targetRange,
          fartlek: adjPaces.tempo.targetRange,
          interval: adjPaces.interval.targetRange,
          hill: adjPaces.uphillClimb.targetRange,
          cross: "—",
          rest: "—",
        };
        return {
          ...day,
          km: nextKm,
          elevationGainM: nextElev,
          paceRange: paceMap[day.type] ?? day.paceRange,
          isLogbookAdjusted: true,
          coachTip: {
            tr: day.coachTip ? `${adj.message.tr} • ${day.coachTip.tr}` : adj.message.tr,
            en: day.coachTip ? `${adj.message.en} • ${day.coachTip.en}` : adj.message.en,
          },
        };
      }

      return day;
    });

    const totalKm = round1(days.reduce((s, d) => s + d.km, 0));
    const targetElevationGainM = isPainWeek
      ? roundTo10(week.targetElevationGainM * 0.4)
      : adj
      ? roundTo10(week.targetElevationGainM * adj.volumeMultiplier)
      : week.targetElevationGainM;

    return {
      ...week,
      totalKm,
      targetElevationGainM,
      days,
    };
  });

  const adaptations = Array.from(nextWeekAdj.values());

  return {
    plan: {
      ...plan,
      totalPlanKm: round1(updatedWeeks.reduce((s, w) => s + w.totalKm, 0)),
      totalPlanElevationM: Math.round(
        updatedWeeks.reduce((s, w) => s + w.targetElevationGainM, 0)
      ),
      peakWeekKm: Math.max(...updatedWeeks.map((w) => w.totalKm)),
      peakWeekElevationM: Math.max(
        ...updatedWeeks.map((w) => w.targetElevationGainM)
      ),
      weeks: updatedWeeks,
    },
    adaptations,
    painActiveWeeks,
  };
}

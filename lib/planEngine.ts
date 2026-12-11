import rules from "@/data/rules.json";
import { RACES_2026_TR } from "@/data/races2026";
import { EXPERIENCE_LABELS } from "./i18n";
import { calculatePaceZones } from "./paceCalculator";
import {
  AthleteProfile,
  BilingualText,
  ChecklistItem,
  ChecklistSection,
  DailyWorkout,
  DayOfWeek,
  DerivedAthleteLevel,
  ExperienceLevel,
  PaceZonesMap,
  PhaseId,
  StravaAdaptationResult,
  TargetDistance,
  TrainingPlan,
  TrainingWeek,
  VolumeBracket,
  WorkoutType,
} from "./types";

const WEEK_ORDER: DayOfWeek[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function roundTo10(n: number): number {
  return Math.max(0, Math.round(n / 10) * 10);
}

export function deriveAthleteLevel(profile: AthleteProfile): DerivedAthleteLevel {
  const past = profile.pastRaces || [];
  const maxPastDistanceKm = past.reduce((m, r) => Math.max(m, r.distanceKm || 0), 0);
  const maxPastElevM = past.reduce((m, r) => Math.max(m, r.elevationGainM || 0), 0);
  const bestItra = past.reduce<number | undefined>((best, r) => {
    if (!r.itraScore || !Number.isFinite(r.itraScore)) return best;
    return best ? Math.max(best, r.itraScore) : r.itraScore;
  }, undefined);

  let score = 0;

  // Base from self-selected experience
  if (profile.experience === "intermediate") score += 2;
  else if (profile.experience === "advanced") score += 4;
  else if (profile.experience === "ultra_experienced") score += 6;

  // Current volume contribution
  if (profile.currentVolume === "1-20") score += 1;
  else if (profile.currentVolume === "20-40") score += 2;
  else if (profile.currentVolume === "40-60") score += 4;
  else if (profile.currentVolume === "60+") score += 5;

  // 10K fitness contribution
  const tenKMins = (profile.tenKSeconds || profile.tenKMinutes * 60) / 60;
  if (tenKMins <= 42) score += 3;
  else if (tenKMins <= 50) score += 2;
  else if (tenKMins <= 60) score += 1;

  // Past races & ITRA strong calibration
  if (maxPastDistanceKm >= 50 || (bestItra && bestItra >= 550)) score += 4;
  else if (maxPastDistanceKm >= 30 || maxPastElevM >= 1500 || (bestItra && bestItra >= 420)) score += 3;
  else if (maxPastDistanceKm >= 15) score += 2;
  else if (maxPastDistanceKm >= 5) score += 1;

  let level: ExperienceLevel = "beginner";
  let volumeScaleFactor = 0.9;

  if (score >= 11) {
    level = "ultra_experienced";
    volumeScaleFactor = 1.05;
  } else if (score >= 7) {
    level = "advanced";
    volumeScaleFactor = 1.0;
  } else if (score >= 4) {
    level = "intermediate";
    volumeScaleFactor = 0.95;
  }

  const label = {
    tr: EXPERIENCE_LABELS[level].tr,
    en: EXPERIENCE_LABELS[level].en,
  };

  const reason: BilingualText =
    past.length > 0
      ? {
          tr: `${past.length} geçmiş yarış (en uzun ${maxPastDistanceKm}K${
            bestItra ? `, ITRA ${bestItra}` : ""
          }) ve mevcut hacmine göre otomatik belirlendi.`,
          en: `Auto-calibrated from ${past.length} past race(s) (longest ${maxPastDistanceKm}K${
            bestItra ? `, ITRA ${bestItra}` : ""
          }) and current volume.`,
        }
      : {
          tr: "Mevcut haftalık hacim, deneyim seçimi ve 10K sürene göre hesaplandı.",
          en: "Calculated from your weekly volume, experience selection, and 10K time.",
        };

  return {
    level,
    label,
    reason,
    volumeScaleFactor,
    maxPastDistanceKm,
    bestItra,
  };
}

function getPhaseForWeek(weekIndex: number, totalWeeks: number): PhaseId {
  const progress = weekIndex / totalWeeks;
  if (progress <= 0.34) return "base";
  if (progress <= 0.72) return "build";
  return "peak_taper";
}

function getPhaseMeta(phase: PhaseId) {
  const found = rules.periodization_3month.phases.find((p) => p.id === phase);
  return found ?? rules.periodization_3month.phases[0];
}

function getPaceForType(type: WorkoutType, paces: PaceZonesMap): { target: string; sea?: string } {
  switch (type) {
    case "walkJog":
      return { target: paces.walkJog.targetRange, sea: paces.walkJog.seaLevelRange };
    case "easy":
      return { target: paces.easy.targetRange, sea: paces.easy.seaLevelRange };
    case "normal":
      return { target: paces.normal.targetRange, sea: paces.normal.seaLevelRange };
    case "long":
      return { target: paces.long.targetRange, sea: paces.long.seaLevelRange };
    case "tempo":
    case "fartlek":
      return { target: paces.tempo.targetRange, sea: paces.tempo.seaLevelRange };
    case "interval":
      return { target: paces.interval.targetRange, sea: paces.interval.seaLevelRange };
    case "hill":
      return { target: paces.uphillClimb.targetRange, sea: paces.uphillClimb.seaLevelRange };
    default:
      return { target: "—" };
  }
}

function computeWeeklyElevationTarget(
  profile: AthleteProfile,
  phase: PhaseId,
  isPeak: boolean,
  isTaper: boolean,
  isRaceWeek: boolean,
  isHillBlockWeek: boolean
): number {
  const courseElev = Math.max(0, profile.targetElevationGainM || 0);
  if (courseElev <= 50 && profile.surface === "road") {
    return 0;
  }

  // Target peak weekly D+ is typically ~80-110% of race D+ (capped reasonably for extreme 100M)
  const peakTarget = Math.min(4800, Math.max(250, Math.round(courseElev * 0.95)));

  let mult = 0.55;
  if (isRaceWeek) mult = 0.25;
  else if (isTaper) mult = 0.45;
  else if (isPeak) mult = 1.05;
  else if (isHillBlockWeek) mult = 0.9;
  else if (phase === "build") mult = 0.8;
  else if (phase === "peak_taper") mult = 0.95;

  return roundTo10(peakTarget * mult);
}

function distributeDailyElevation(
  days: DailyWorkout[],
  weeklyElevationM: number
): DailyWorkout[] {
  if (weeklyElevationM <= 0) return days;

  // Weight elevation distribution heavily toward hill, long, and trail easy/normal days
  const weights: number[] = days.map((d) => {
    if (d.type === "rest" || d.type === "cross" || d.km <= 0) return 0;
    if (d.type === "long") return 3.2;
    if (d.type === "hill") return 2.6;
    if (d.type === "normal" || d.type === "fartlek") return 1.1;
    if (d.type === "easy" || d.type === "walkJog") return 0.9;
    return 0.4; // tempo/interval flatter
  });

  const sumW = weights.reduce((a, b) => a + b, 0);
  if (sumW <= 0) return days;

  return days.map((d, idx) => {
    if (weights[idx] <= 0) return d;
    const dayElev = roundTo10((weeklyElevationM * weights[idx]) / sumW);
    return {
      ...d,
      elevationGainM: dayElev,
    };
  });
}

function getBreathingDrill(weekNumber: number): BilingualText {
  const mins = weekNumber === 1 ? 3 : weekNumber === 2 ? 5 : 7;
  return {
    tr: `4-7-8 Nefes (Sabah/Akşam ${mins} dk, 3 set) + ritmik sağ/sol adım-nefes simetrisi`,
    en: `4-7-8 Breathing (Morning/Evening ${mins}m, 3 sets) + rhythmic L/R stride-breath symmetry`,
  };
}

function getBalanceDrill(weekNumber: number, dayIdx: number): BilingualText {
  const list = rules.drills.balanceDrills.list;
  const item = list[(weekNumber * 3 + dayIdx) % list.length];
  return {
    tr: `Denge Drili: ${item.tr}`,
    en: `Balance Drill: ${item.en}`,
  };
}

function buildDrillsForDay(
  profile: AthleteProfile,
  weekNumber: number,
  totalWeeks: number,
  day: DayOfWeek,
  type: WorkoutType,
  dayIdx: number
): BilingualText[] {
  const drills: BilingualText[] = [];

  if (day === "Mon" || day === "Thu" || type === "rest") {
    drills.push(getBreathingDrill(weekNumber));
  }

  if (day === "Tue" && type !== "rest") {
    drills.push({
      tr: "Aslan Nefesi (3x6 tekrar) — diyafram ve üst gövde rahatlatma",
      en: "Lion Breath (3x6 reps) — diaphragm & upper-body release",
    });
  }

  const needsBalanceToday =
    type === "interval" ||
    type === "hill" ||
    (profile.sensitiveArea === "ankle" && (day === "Mon" || day === "Wed" || day === "Fri")) ||
    (profile.surface !== "road" && day === "Wed");
  if (needsBalanceToday && type !== "rest") {
    drills.push(getBalanceDrill(weekNumber, dayIdx));
  }

  if (profile.sensitiveArea === "knee" && (type === "hill" || type === "easy" || type === "cross")) {
    drills.push({
      tr: "Diz Koruma: İnişlerde dizler hafif bükülü, orta taban basışı + 5 dk güvenli düz zeminde geri koşu drili",
      en: "Knee Protection: Soft bent knees & midfoot on descents + 5m flat backward running drill",
    });
  }

  if ((type === "hill" || (profile.surface !== "road" && type === "normal")) && weekNumber >= 3 && weekNumber <= totalWeeks - 2) {
    drills.push({
      tr: "Eller Arkada Koşu (3x5 dk yokuş veya 4x200m kontrollü iniş) — dik gövde & merkez gücü",
      en: "Hands-Behind-Back Run (3x5m uphill or 4x200m controlled descent) — posture & core",
    });
  }

  if ((day === "Tue" || day === "Thu") && type !== "long" && type !== "rest") {
    drills.push({
      tr: "Kuvvet (3x12-15): Squat, Lunge, Plank, Şınav, Yerde Yüzme, 3-6 merdiven çıkışı",
      en: "Strength (3x12-15): Squat, Lunge, Plank, Push-ups, Floor Swim, 3-6 stair repeats",
    });
  }

  const weeksRemaining = totalWeeks - weekNumber;
  if (
    (profile.distance === "0-5k" || profile.sensitiveArea === "ankle") &&
    weekNumber <= 4 &&
    weeksRemaining >= 3 &&
    day === "Wed"
  ) {
    const bf = rules.beginner_0_to_5k.barefoot4Week.weeks[weekNumber - 1];
    if (bf) {
      drills.push({
        tr: `Yalınayak Adaptasyon (Yumuşak zemin — yarıştan 2-3 hf önce bırak): ${bf.plan.tr}`,
        en: `Barefoot Adaptation (Soft surface — stop 2-3 wks before race): ${bf.plan.en}`,
      });
    }
  }

  if (type === "long" && weekNumber >= 2) {
    drills.push({
      tr: "Toparlanma: Koşu sonrası 5-15 dk alt vücuda soğuk su + 10-15 dk sabunlu masaj; 4-5 saat sonra ılık duş; uyku öncesi Magnezyum",
      en: "Recovery: 5-15m cold water on legs + 10-15m soap massage; warm shower 4-5h later; Magnesium before sleep",
    });
  }

  return drills;
}

function getCoachTip(
  profile: AthleteProfile,
  paces: PaceZonesMap,
  type: WorkoutType,
  weekNumber: number,
  totalWeeks: number
): BilingualText | undefined {
  if (profile.surface === "altitude" && type !== "rest") {
    return {
      tr: `2.000m+ İrtifa: Deniz seviyesine göre %20 yavaş tempo; yokuş çıkış ${paces.uphillClimb.targetRange} / iniş ${paces.downhillTech.targetRange} dk/km. Uzun mola verme, kulaklık takma.`,
      en: `2,000m+ Altitude: 20% slower vs sea level; uphill ${paces.uphillClimb.targetRange} / downhill ${paces.downhillTech.targetRange} min/km. Avoid long stops, no headphones.`,
    };
  }
  if (type === "hill") {
    return {
      tr: `Çıkış ${paces.uphillClimb.targetRange} / Teknik İniş ${paces.downhillTech.targetRange} dk/km. Çıkışta dik duruş + power-hike; inişte orta taban + hafif bükülü diz.`,
      en: `Climb ${paces.uphillClimb.targetRange} / Tech Descent ${paces.downhillTech.targetRange} min/km. Upright posture + power-hike steep climbs; midfoot + soft knees downhill.`,
    };
  }
  if (type === "long" && (profile.distance === "50k-80k" || profile.distance === "100k-160k" || profile.distance === "42k")) {
    return {
      tr: "Beslenme Provası: Saat başı 60-80g karbonhidrat (tatlı+tuzlu dengeli), her 2-3 km'de 2-3 yudum su, ultralarda 2 saatte 1g BCAA.",
      en: "Fueling Rehearsal: 60-80g carbs/hr (sweet+salty balance), 2-3 sips water every 2-3 km, 1g BCAA every 2h in ultras.",
    };
  }
  if (weekNumber === totalWeeks) {
    return {
      tr: "Yarış Haftası: Son 3-4 gün %70-75 kompleks karbonhidrat + bol su. Yeni ayakkabı veya gıda ASLA deneme!",
      en: "Race Week: Final 3-4 days 70-75% complex carbs + high water. NEVER try new shoes or food!",
    };
  }
  if (profile.ageGroup === "50+" || profile.ageGroup === "40-49") {
    if (type === "tempo" || type === "interval") {
      return {
        tr: "Eklem & Toparlanma Odağı: 15-20 dk ısınma/soğuma süresini kısaltma; uyku ve protein alımına öncelik ver.",
        en: "Joint & Recovery Focus: Keep full 15-20m warm-up/cool-down; prioritize sleep and protein intake.",
      };
    }
  }
  return undefined;
}

function getVolumeStartKm(bracket: VolumeBracket): number {
  switch (bracket) {
    case "0":
      return 10;
    case "1-20":
      return 18;
    case "20-40":
      return 32;
    case "40-60":
      return 48;
    case "60+":
      return 64;
  }
}

function getTargetPeakKm(
  distance: TargetDistance,
  bracket: VolumeBracket,
  levelScale: number
): number {
  const baseFactor =
    (bracket === "0" ? 0.82 : bracket === "1-20" ? 0.9 : bracket === "60+" ? 1.12 : 1.0) *
    levelScale;
  switch (distance) {
    case "0-5k":
      return Math.round(20 * Math.max(0.85, baseFactor));
    case "5k":
      return Math.round(32 * baseFactor);
    case "10k":
      return Math.round(44 * baseFactor);
    case "21k":
      return Math.round(58 * baseFactor);
    case "42k":
      return Math.round(78 * baseFactor);
    case "50k-80k":
      return 100;
    case "100k-160k":
      return Math.round(122 * Math.max(0.95, baseFactor));
  }
}

function buildExact50k80kWeeks(profile: AthleteProfile, paces: PaceZonesMap): TrainingWeek[] {
  const sourceWeeks = rules.ultra_50k_80k_16week;
  let selectedSource = sourceWeeks;

  if (profile.weeks === 12) {
    const pick = [1, 3, 4, 5, 6, 7, 9, 10, 12, 13, 15, 16];
    selectedSource = pick.map((w) => sourceWeeks[w - 1]);
  } else if (profile.weeks === 8) {
    const pick = [4, 6, 7, 9, 10, 13, 15, 16];
    selectedSource = pick.map((w) => sourceWeeks[w - 1]);
  }

  const useHillBlock = profile.surface === "trail" || profile.surface === "altitude";
  const hillStartWeek = profile.weeks === 16 ? 5 : profile.weeks === 12 ? 4 : 2;

  return selectedSource.map((rawWeek, idx) => {
    const weekNumber = idx + 1;
    const phase = (rawWeek.phase as PhaseId) || getPhaseForWeek(weekNumber, profile.weeks);
    const phaseMeta = getPhaseMeta(phase);
    const isPeak = Boolean((rawWeek as { isPeak?: boolean }).isPeak);
    const isTaper = Boolean((rawWeek as { isTaper?: boolean }).isTaper);
    const isRaceWeek = Boolean((rawWeek as { isRaceWeek?: boolean }).isRaceWeek);
    const hillBlockIndex =
      useHillBlock && weekNumber >= hillStartWeek && weekNumber < hillStartWeek + 5
        ? weekNumber - hillStartWeek + 1
        : undefined;

    const dayMap = new Map<DayOfWeek, (typeof rawWeek.days)[number]>();
    for (const d of rawWeek.days) {
      dayMap.set(d.day as DayOfWeek, d);
    }
    if (profile.longRunDay === "Sat") {
      const sat = dayMap.get("Sat")!;
      const sun = dayMap.get("Sun")!;
      dayMap.set("Sat", { ...sun, day: "Sat" });
      dayMap.set("Sun", { ...sat, day: "Sun" });
    }

    let ordered = WEEK_ORDER.map((dayName) => {
      const src = dayMap.get(dayName)!;
      return {
        day: dayName,
        type: src.type as WorkoutType,
        km: src.km,
        title: { ...src.title },
        detail: { ...src.detail },
        isHillBlock: false,
      };
    });

    if (hillBlockIndex) {
      const hillSpec = rules.hill_block_5week.weeks[hillBlockIndex - 1];
      if (hillBlockIndex <= 4) {
        const tueIdx = ordered.findIndex((d) => d.day === "Tue");
        if (tueIdx >= 0) {
          ordered[tueIdx] = {
            ...ordered[tueIdx],
            type: "hill",
            km: hillSpec.estimatedKm,
            title: {
              tr: `Yokuş Bloğu H${hillBlockIndex}: ${hillSpec.session.tr}`,
              en: `Hill Block W${hillBlockIndex}: ${hillSpec.session.en}`,
            },
            detail: {
              tr: `15 dk ısınma + ${hillSpec.session.tr} + 15 dk soğuma (${rules.hill_block_5week.technicalDescent.durationMin} dk teknik iniş odaklı)`,
              en: `15m WU + ${hillSpec.session.en} + 15m CD (${rules.hill_block_5week.technicalDescent.durationMin}m technical descent focus)`,
            },
            isHillBlock: true,
          };
        }
      } else {
        const longIdx = ordered.findIndex((d) => d.day === profile.longRunDay);
        if (longIdx >= 0) {
          ordered[longIdx] = {
            ...ordered[longIdx],
            isHillBlock: true,
            title: {
              tr: `${ordered[longIdx].km}K Dalgalı Patika Uzun (Yokuş Bloğu H5)`,
              en: `${ordered[longIdx].km}K Undulating Trail Long (Hill Block W5)`,
            },
            detail: {
              tr: `${ordered[longIdx].detail.tr} — 5 haftalık yokuş bloğu finali (en az 21K dalgalı patika + teknik iniş)`,
              en: `${ordered[longIdx].detail.en} — 5-week hill block finale (21K+ undulating trail + technical descents)`,
            },
          };
        }
      }
    }

    if (profile.surface === "altitude") {
      ordered = ordered.map((d) => {
        if (d.type === "interval" && !d.isHillBlock) {
          return {
            ...d,
            title: {
              tr: "İrtifa Kısa İnterval (8x200m / 6x400m)",
              en: "Altitude Short Intervals (8x200m / 6x400m)",
            },
            detail: {
              tr: "15 dk ısınma + yüksek irtifa uyumlu 8x200m veya 6x400m (uzun mola vermeden) + 15 dk soğuma",
              en: "15m WU + altitude-adapted 8x200m or 6x400m (avoid long cold stops) + 15m CD",
            },
          };
        }
        return d;
      });
    }

    const activeDays = ordered.filter((d) => d.type !== "rest");
    if (activeDays.length > profile.daysPerWeek) {
      let toTrim = activeDays.length - profile.daysPerWeek;
      const trimPriority: DayOfWeek[] = ["Mon", "Thu", "Fri", "Wed", "Sat", "Sun", "Tue"].filter(
        (d) => d !== profile.longRunDay
      ) as DayOfWeek[];

      for (const candidate of trimPriority) {
        if (toTrim <= 0) break;
        const slot = ordered.find((d) => d.day === candidate);
        if (slot && (slot.type === "easy" || slot.type === "normal")) {
          slot.type = toTrim === 1 ? "cross" : "rest";
          slot.km = 0;
          slot.title =
            slot.type === "cross"
              ? { tr: "Çapraz Antrenman & Kuvvet (40 dk)", en: "Cross-Training & Strength (40m)" }
              : { tr: "Dinlenme", en: "Rest" };
          slot.detail =
            slot.type === "cross"
              ? {
                  tr: "Bisiklet/yüzme/yürüyüş + 3x12-15 vücut ağırlığı kuvvet ve mobilite",
                  en: "Cycling/swimming/walking + 3x12-15 bodyweight strength and mobility",
                }
              : { tr: "Tam dinlenme + 4-7-8 nefes ve esneme", en: "Full rest + 4-7-8 breathing & mobility" };
          toTrim--;
        }
      }
    }

    const computedKm = round1(ordered.reduce((sum, d) => sum + d.km, 0));
    const displayTotalKm =
      profile.daysPerWeek >= 6 && !useHillBlock && profile.weeks === 16 ? rawWeek.totalKm : computedKm;

    const targetElevationGainM = computeWeeklyElevationTarget(
      profile,
      phase,
      isPeak,
      isTaper,
      isRaceWeek,
      Boolean(hillBlockIndex)
    );

    const rawDailyWorkouts: DailyWorkout[] = ordered.map((d, dIdx) => {
      const pace = getPaceForType(d.type, paces);
      const hasWuCd = d.type === "tempo" || d.type === "interval" || d.type === "hill";
      return {
        id: `w${weekNumber}-${d.day}`,
        weekNumber,
        day: d.day,
        type: d.type,
        km: round1(d.km),
        title: d.title,
        detail: d.detail,
        paceRange: pace.target,
        seaLevelPaceRange: pace.sea,
        warmupCooldown: hasWuCd
          ? { tr: "15-20 dk ısınma + 15-20 dk soğuma", en: "15-20m warm-up + 15-20m cool-down" }
          : undefined,
        drills: buildDrillsForDay(profile, weekNumber, profile.weeks, d.day, d.type, dIdx),
        coachTip: getCoachTip(profile, paces, d.type, weekNumber, profile.weeks),
        isHillBlock: d.isHillBlock,
      };
    });

    const dailyWorkouts = distributeDailyElevation(rawDailyWorkouts, targetElevationGainM);

    return {
      weekNumber,
      phase,
      phaseLabel: phaseMeta.name,
      ratios: phaseMeta.ratios,
      totalKm: displayTotalKm,
      targetElevationGainM,
      isPeak,
      isTaper,
      isRaceWeek,
      isHillBlockWeek: Boolean(hillBlockIndex),
      hillBlockIndex,
      weekFocus: phaseMeta.focus,
      days: dailyWorkouts,
    };
  });
}

function buildGeneratedWeeks(
  profile: AthleteProfile,
  paces: PaceZonesMap,
  levelScale: number
): TrainingWeek[] {
  const totalWeeks = profile.weeks;
  const isBeginner = profile.distance === "0-5k";
  const isMegaUltra = profile.distance === "100k-160k";
  const peakKm = getTargetPeakKm(profile.distance, profile.currentVolume, levelScale);
  const startKm = isBeginner
    ? 8
    : Math.min(getVolumeStartKm(profile.currentVolume), peakKm * 0.65);
  const peakWeekNumber = totalWeeks === 8 ? 6 : totalWeeks === 12 ? 10 : 13;

  const useHillBlock =
    !isBeginner && (profile.surface === "trail" || profile.surface === "altitude" || isMegaUltra);
  const hillStartWeek = totalWeeks === 16 ? 5 : totalWeeks === 12 ? 4 : 2;

  const weeks: TrainingWeek[] = [];

  for (let weekNumber = 1; weekNumber <= totalWeeks; weekNumber++) {
    const phase = getPhaseForWeek(weekNumber, totalWeeks);
    const phaseMeta = getPhaseMeta(phase);
    const isPeak = weekNumber === peakWeekNumber;
    const isRaceWeek = weekNumber === totalWeeks;
    const isTaper = weekNumber > peakWeekNumber;
    const isCutback = !isTaper && !isPeak && weekNumber > 1 && weekNumber % 4 === 0;

    let weeklyKm: number;
    if (weekNumber <= peakWeekNumber) {
      const progress = (weekNumber - 1) / Math.max(1, peakWeekNumber - 1);
      weeklyKm = startKm + (peakKm - startKm) * progress;
      if (isCutback) weeklyKm *= 0.86;
    } else if (isRaceWeek) {
      weeklyKm = peakKm * 0.45;
    } else {
      const taperSteps = totalWeeks - peakWeekNumber;
      const stepIdx = weekNumber - peakWeekNumber;
      const taperFactor = 1 - (stepIdx / (taperSteps + 0.5)) * 0.52;
      weeklyKm = peakKm * taperFactor;
    }
    weeklyKm = round1(Math.max(isBeginner ? 6 : 14, weeklyKm));

    const hillBlockIndex =
      useHillBlock && weekNumber >= hillStartWeek && weekNumber < hillStartWeek + 5
        ? weekNumber - hillStartWeek + 1
        : undefined;

    const longDay: DayOfWeek = profile.longRunDay;
    const secondaryLongDay: DayOfWeek = longDay === "Sun" ? "Sat" : "Sun";
    const qualityDay1: DayOfWeek = "Tue";
    const qualityDay2: DayOfWeek = "Thu";
    const easyDay1: DayOfWeek = "Wed";
    const easyDay2: DayOfWeek = "Mon";

    const activeOrder: DayOfWeek[] = [longDay, qualityDay1, easyDay1, secondaryLongDay, qualityDay2, easyDay2];
    const runDays = new Set<DayOfWeek>(activeOrder.slice(0, profile.daysPerWeek));

    const weights = new Map<DayOfWeek, number>();
    let totalWeight = 0;
    for (const d of runDays) {
      let w = 1.0;
      if (d === longDay) w = isMegaUltra ? 2.4 : isBeginner ? 1.4 : 2.1;
      else if (d === secondaryLongDay && (isMegaUltra || profile.distance === "42k")) w = 1.5;
      else if (d === qualityDay1 || d === qualityDay2) w = 1.1;
      weights.set(d, w);
      totalWeight += w;
    }

    const rawDays: DailyWorkout[] = WEEK_ORDER.map((day, dIdx) => {
      if (!runDays.has(day)) {
        const isCrossDay = day === "Fri" || (isBeginner && day === "Thu");
        const type: WorkoutType = isCrossDay && !isRaceWeek ? "cross" : "rest";
        return {
          id: `w${weekNumber}-${day}`,
          weekNumber,
          day,
          type,
          km: 0,
          durationMin: type === "cross" ? 35 : 0,
          title:
            type === "cross"
              ? { tr: "Çapraz Antrenman & Mobilite", en: "Cross-Training & Mobility" }
              : { tr: "Dinlenme", en: "Rest" },
          detail:
            type === "cross"
              ? {
                  tr: isBeginner
                    ? "35-40 dk tempolu yürüyüş, bisiklet veya yüzme + esneme"
                    : "35-45 dk bisiklet/yüzme + 3x12-15 vücut ağırlığı kuvvet",
                  en: isBeginner
                    ? "35-40m brisk walk, cycling or swimming + stretching"
                    : "35-45m cycling/swimming + 3x12-15 bodyweight strength",
                }
              : {
                  tr: "Tam dinlenme, kaliteli uyku ve 4-7-8 nefes egzersizi",
                  en: "Full rest, quality sleep, and 4-7-8 breathing drill",
                },
          paceRange: "—",
          drills: buildDrillsForDay(profile, weekNumber, totalWeeks, day, type, dIdx),
          coachTip: getCoachTip(profile, paces, type, weekNumber, totalWeeks),
        };
      }

      const rawKm = round1((weeklyKm * (weights.get(day) ?? 1)) / totalWeight);
      let km = Math.max(isBeginner ? 1.5 : 3, rawKm);
      let type: WorkoutType = "easy";
      let title: BilingualText = { tr: `${km}K Kolay Koşu`, en: `${km}K Easy Run` };
      let detail: BilingualText = {
        tr: `${km}K rahat konuşma temposunda aerobik koşu`,
        en: `${km}K comfortable conversational aerobic run`,
      };
      let durationMin: number | undefined;
      let isHillBlock = false;

      if (isBeginner) {
        const baseMins = Math.min(40, 12 + weekNumber * 3);
        if (day === longDay) {
          type = weekNumber <= 3 ? "walkJog" : "long";
          durationMin = Math.min(45, baseMins + 5);
          title =
            weekNumber <= 3
              ? { tr: `Yürüyüş-Jog (${durationMin} dk)`, en: `Walk-Jog (${durationMin}m)` }
              : { tr: `${km}K Rahat Sürekli Koşu (${durationMin} dk)`, en: `${km}K Easy Continuous (${durationMin}m)` };
          detail = {
            tr:
              weekNumber <= 3
                ? `${durationMin} dk: 3 dk yürüyüş / 2 dk çok hafif jog döngüsü (şarkı söyleyebileceğin tempo)`
                : `${durationMin} dk kesintisiz konuşma temposu — gerekirse kısa yürüyüş molaları ekle`,
            en:
              weekNumber <= 3
                ? `${durationMin}m: 3m walk / 2m very light jog intervals (singing/conversational effort)`
                : `${durationMin}m easy conversational run — take short walk breaks whenever needed`,
          };
        } else if (day === qualityDay1 && weekNumber >= 4 && !isRaceWeek) {
          const starterList = rules.beginner_0_to_5k.rules.starterIntervalsAfterWeek3.time;
          const rep = starterList[(weekNumber - 4) % starterList.length];
          type = "interval";
          durationMin = Math.min(35, baseMins);
          title = { tr: `Başlangıç İnterval (${rep})`, en: `Starter Intervals (${rep})` };
          detail = {
            tr: `10 dk yürüyüş/jog ısınma + ${rep} canlı tempo (aralarda 2 dk yürüyüş) + 10 dk soğuma`,
            en: `10m walk/jog WU + ${rep} brisk effort (2m walk recovery) + 10m CD`,
          };
        } else {
          type = weekNumber <= 4 ? "walkJog" : "easy";
          durationMin = Math.min(35, baseMins);
          title =
            type === "walkJog"
              ? { tr: `Yürüyüş-Jog Adaptasyon (${durationMin} dk)`, en: `Walk-Jog Adaptation (${durationMin}m)` }
              : { tr: `${km}K Kolay Koşu (${durationMin} dk)`, en: `${km}K Easy Run (${durationMin}m)` };
          detail = {
            tr:
              type === "walkJog"
                ? `${durationMin} dk yüksek nabza çıkmadan yürüyüş + hafif jog (maks 40 dk kuralı)`
                : `${km}K konforlu aerobik tempo`,
            en:
              type === "walkJog"
                ? `${durationMin}m walk + light jog keeping HR calm (40-min early cap rule)`
                : `${km}K comfortable aerobic pace`,
          };
        }
      } else if (day === longDay) {
        type = "long";
        if (isTaper && weekNumber === totalWeeks - 1 && km > 21) {
          km = 21;
        }
        if (hillBlockIndex === 5) {
          isHillBlock = true;
          km = Math.max(21, km);
          title = {
            tr: `${km}K Dalgalı Patika Uzun (Yokuş Bloğu H5)`,
            en: `${km}K Undulating Trail Long (Hill Block W5)`,
          };
          detail = {
            tr: `${km}K dalgalı patika uzun koşusu — teknik iniş/çıkış ve yarış beslenme provası`,
            en: `${km}K undulating trail long run — technical ascent/descent & race fueling rehearsal`,
          };
        } else if (isRaceWeek) {
          title = { tr: `${km}K Yarış Haftası Uzun Akıcı`, en: `${km}K Race-Week Easy Run` };
          detail = {
            tr: `${km}K hafif bacak açma koşusu — zorlamadan taze kal`,
            en: `${km}K easy shakeout run — stay fresh without straining`,
          };
        } else {
          title = { tr: `${km}K Uzun Dayanıklılık`, en: `${km}K Long Endurance` };
          detail = {
            tr: isMegaUltra
              ? `${km}K ultra uzun koşu (sırt çantalı yükleme + saat başı 60-80g karbonhidrat provası)`
              : `${km}K kontrollü yavaş başlangıçlı uzun koşu`,
            en: isMegaUltra
              ? `${km}K ultra long run (weighted pack conditioning + 60-80g/hr carb fueling rehearsal)`
              : `${km}K conservative-start long endurance run`,
          };
        }
      } else if (day === secondaryLongDay && (isMegaUltra || profile.distance === "42k") && !isRaceWeek) {
        type = weekNumber >= 4 ? "long" : "easy";
        title = {
          tr: `${km}K Back-to-Back Uzun`,
          en: `${km}K Back-to-Back Long`,
        };
        detail = {
          tr: isMegaUltra
            ? `${km}K ertesi gün yorgun bacak adaptasyonu + çantalı yürüyüş/koşu`
            : `${km}K orta uzunlukta dayanıklılık koşusu`,
          en: isMegaUltra
            ? `${km}K tired-legs adaptation + loaded hike/run conditioning`
            : `${km}K medium-long endurance run`,
        };
      } else if (day === qualityDay1) {
        if (hillBlockIndex && hillBlockIndex <= 4) {
          const hillSpec = rules.hill_block_5week.weeks[hillBlockIndex - 1];
          type = "hill";
          isHillBlock = true;
          km = hillSpec.estimatedKm;
          title = {
            tr: `Yokuş Bloğu H${hillBlockIndex}: ${hillSpec.session.tr}`,
            en: `Hill Block W${hillBlockIndex}: ${hillSpec.session.en}`,
          };
          detail = {
            tr: `15 dk ısınma + ${hillSpec.session.tr} + 15 dk soğuma`,
            en: `15m WU + ${hillSpec.session.en} + 15m CD`,
          };
        } else if (weekNumber <= 3) {
          type = "fartlek";
          title = { tr: `${km}K Fartlek (Temel Uyum)`, en: `${km}K Fartlek (Base Adaptation)` };
          detail = {
            tr: "15 dk ısınma + 6x1 dk canlı / 2 dk kolay hız oyunu + 15 dk soğuma",
            en: "15m WU + 6x1m brisk / 2m easy pace play + 15m CD",
          };
        } else {
          type = "interval";
          const isAlt = profile.surface === "altitude";
          const repLabel = isRaceWeek
            ? "8x200m"
            : isAlt
            ? "8x200m / 6x400m"
            : weekNumber % 2 === 0
            ? "5x1000m"
            : "6x400m";
          title = { tr: `${repLabel} İnterval (${km}K)`, en: `${repLabel} Intervals (${km}K)` };
          detail = {
            tr: `15-20 dk ısınma + ${repLabel} hızlı tekrar (aralarda jog/yürüyüş nabız toparlanması) + 15 dk soğuma`,
            en: `15-20m WU + ${repLabel} fast repeats (jog/walk HR recovery) + 15m CD`,
          };
        }
      } else if (day === qualityDay2 && weekNumber >= 3) {
        type = "tempo";
        const tempoCore = isRaceWeek ? Math.min(4, Math.max(2, round1(km - 4))) : Math.max(4, round1(km - 4.5));
        title = { tr: `${tempoCore}K Tempo (${km}K Toplam)`, en: `${tempoCore}K Tempo (${km}K Total)` };
        detail = {
          tr: isTaper
            ? `15 dk ısınma + ${tempoCore}K akıcı ter atma temposu + 15 dk soğuma`
            : `15 dk ısınma + ${tempoCore}K kesintisiz tempo (10K-15K yarış ritmi) + 15 dk soğuma`,
          en: isTaper
            ? `15m WU + ${tempoCore}K light sweat-run tempo + 15m CD`
            : `15m WU + ${tempoCore}K sustained tempo (10K-15K race rhythm) + 15m CD`,
        };
      } else {
        type = day === easyDay1 && weekNumber >= 5 ? "normal" : "easy";
        title = {
          tr: `${km}K ${type === "normal" ? "Normal" : "Kolay"} Koşu`,
          en: `${km}K ${type === "normal" ? "Steady" : "Easy"} Run`,
        };
        detail = {
          tr:
            type === "normal"
              ? `${km}K kontrollü nefes ve dengeli ritimde aerobik koşu`
              : `${km}K rahat konuşma temposunda toparlanma/hacim koşusu`,
          en:
            type === "normal"
              ? `${km}K steady aerobic rhythm with calm breathing`
              : `${km}K relaxed conversational recovery/volume run`,
        };
      }

      const pace = getPaceForType(type, paces);
      const hasWuCd = type === "tempo" || type === "interval" || type === "hill" || type === "fartlek";
      return {
        id: `w${weekNumber}-${day}`,
        weekNumber,
        day,
        type,
        km,
        durationMin,
        title,
        detail,
        paceRange: pace.target,
        seaLevelPaceRange: pace.sea,
        warmupCooldown: hasWuCd
          ? { tr: "15-20 dk ısınma + 15-20 dk soğuma", en: "15-20m warm-up + 15-20m cool-down" }
          : undefined,
        drills: buildDrillsForDay(profile, weekNumber, totalWeeks, day, type, dIdx),
        coachTip: getCoachTip(profile, paces, type, weekNumber, totalWeeks),
        isHillBlock,
      };
    });

    const targetElevationGainM = computeWeeklyElevationTarget(
      profile,
      phase,
      isPeak,
      isTaper,
      isRaceWeek,
      Boolean(hillBlockIndex)
    );
    const days = distributeDailyElevation(rawDays, targetElevationGainM);
    const actualTotalKm = round1(days.reduce((sum, d) => sum + d.km, 0));

    weeks.push({
      weekNumber,
      phase,
      phaseLabel: phaseMeta.name,
      ratios: phaseMeta.ratios,
      totalKm: actualTotalKm,
      targetElevationGainM,
      isPeak,
      isTaper,
      isRaceWeek,
      isHillBlockWeek: Boolean(hillBlockIndex),
      hillBlockIndex,
      weekFocus: phaseMeta.focus,
      days,
    });
  }

  return weeks;
}

function buildAlerts(
  profile: AthleteProfile,
  derivedLevel: DerivedAthleteLevel,
  paces: PaceZonesMap
): BilingualText[] {
  const alerts: BilingualText[] = [];

  if (profile.gpxRoute) {
    alerts.push({
      tr: `GPX/KML Parkuru Aktif (${profile.gpxRoute.routeName}): ${profile.gpxRoute.distanceKm} km, +${profile.gpxRoute.elevationGainM}m D+, zirve ${profile.gpxRoute.maxElevationM}m. Tahmini bitiş: ${paces.estimatedFinishFormatted} (Çıkış ${paces.uphillClimb.targetRange} / İniş ${paces.downhillTech.targetRange} dk/km).`,
      en: `GPX/KML Course Active (${profile.gpxRoute.routeName}): ${profile.gpxRoute.distanceKm} km, +${profile.gpxRoute.elevationGainM}m D+, peak ${profile.gpxRoute.maxElevationM}m. Est. finish: ${paces.estimatedFinishFormatted} (Climb ${paces.uphillClimb.targetRange} / Descent ${paces.downhillTech.targetRange} min/km).`,
    });
  }

  if (profile.pastRaces && profile.pastRaces.length > 0) {
    alerts.push({
      tr: `Geçmiş Yarış Kalibrasyonu (${derivedLevel.label.tr}): ${derivedLevel.reason.tr}`,
      en: `Past-Race Calibration (${derivedLevel.label.en}): ${derivedLevel.reason.en}`,
    });
  }

  if (profile.surface === "altitude" || profile.maxCourseAltitudeM >= 2000) {
    alerts.push({
      tr: "2.000m+ İrtifa Modu Aktif: Tüm hedef tempolar deniz seviyesine göre otomatik %20 yavaşlatıldı. İrtifadan 3-4 gün önce suyu 2-3 katına çıkar, C vitamini artır, alkol/sigarayı kes ve kulaklık takma.",
      en: "2,000m+ Altitude Mode Active: All target paces auto-slowed by 20% vs sea level. 3-4 days prior, 2-3x water intake, boost Vitamin C, avoid alcohol/smoking, and wear NO headphones.",
    });
  }

  if ((profile.distance === "50k-80k" || profile.distance === "100k-160k") && profile.weeks < 12) {
    alerts.push({
      tr: "Ultra Süre Uyarısı: Uzun ultra maratonlar için minimum 12-16 hafta önerilir; 8 haftalık sıkıştırılmış planda toparlanma ve uyku kritik önceliktir.",
      en: "Ultra Duration Note: A minimum of 12-16 weeks is recommended for long ultras; in this compressed 8-week block prioritize recovery and sleep.",
    });
  }

  if (profile.sensitiveArea === "knee") {
    alerts.push({
      tr: "Diz Hassasiyeti Protokolü: İnişlerde topuk çarpmasından kaçın, dizleri hafif bükülü tut ve orta taban bas. Haftalık plana diz dostu geri koşu ve kuadriseps/kalça kuvvet drilleri eklendi.",
      en: "Knee Sensitivity Protocol: Avoid heel-striking on descents, keep knees slightly bent with midfoot landings. Knee-friendly backward running and quad/glute strength drills are included.",
    });
  }

  if (profile.sensitiveArea === "ankle") {
    alerts.push({
      tr: "Bilek Hassasiyeti Protokolü: Teknik patikalarda aşırı yüksek tabanlı ayakkabılardan kaçın. Haftada 3 gün denge drili ve ilk 4 hafta yumuşak zeminde yalınayak ayak kuvvetlendirmesi eklendi.",
      en: "Ankle Sensitivity Protocol: Avoid overly high-stack shoes on technical trails. 3x/week balance drills and a 4-week soft-surface barefoot foot strengthening block are included.",
    });
  }

  if (profile.distance === "0-5k") {
    alerts.push({
      tr: "0 → 5K Başlangıç Kuralı: Erken haftalarda yüksek nabızda günde 40 dakikayı aşma; rahat konuşabileceğin / şarkı söyleyebileceğin tempoda kademeli ilerle.",
      en: "0 → 5K Beginner Rule: Never exceed 40 min/day at high HR early on; build gradually at a conversational/singing pace.",
    });
  }

  const race2026 = RACES_2026_TR.find((r) => r.id === profile.racePreset);
  if (race2026 && race2026.id !== "custom") {
    alerts.push({
      tr: `${race2026.name.tr} (${race2026.dateLabel.tr}): ${race2026.elevationNote.tr}`,
      en: `${race2026.name.en} (${race2026.dateLabel.en}): ${race2026.elevationNote.en}`,
    });
  }

  return alerts;
}

function buildChecklists(profile: AthleteProfile): ChecklistSection[] {
  const isUltra = profile.distance === "50k-80k" || profile.distance === "100k-160k";
  const isLong = isUltra || profile.distance === "42k" || profile.distance === "21k";
  const isTrailOrAlt = profile.surface === "trail" || profile.surface === "altitude";

  const sections: ChecklistSection[] = [];

  const nutritionItems: ChecklistItem[] = [
    ...rules.nutrition_hydration.preRaceCarbLoad.tr.map((trText, i) => ({
      id: `pre-${i}`,
      text: { tr: trText, en: rules.nutrition_hydration.preRaceCarbLoad.en[i] },
      priority: i === 3 ? ("critical" as const) : ("recommended" as const),
    })),
    {
      id: "morning-fuel",
      text: isLong ? rules.nutrition_hydration.raceMorning.longUltra : rules.nutrition_hydration.raceMorning.short,
      priority: "critical",
    },
  ];
  sections.push({
    id: "pre-race-nutrition",
    title: { tr: "Yarış Öncesi & Sabahı Beslenme", en: "Pre-Race & Race-Morning Nutrition" },
    badge: { tr: "2-3 Saat Önce", en: "2-3 Hours Prior" },
    items: nutritionItems,
  });

  const inRaceItems: ChecklistItem[] = [
    {
      id: "hydr-cadence",
      text: rules.nutrition_hydration.hydration.cadence,
      priority: "critical",
    },
    ...rules.nutrition_hydration.hydration.warnings.tr.map((trText, i) => ({
      id: `hydr-warn-${i}`,
      text: { tr: trText, en: rules.nutrition_hydration.hydration.warnings.en[i] },
      priority: i === 0 ? ("critical" as const) : ("recommended" as const),
    })),
  ];
  if (isLong) {
    inRaceItems.push(
      ...rules.nutrition_hydration.inRaceFueling.rules.tr.map((trText, i) => ({
        id: `fuel-${i}`,
        text: { tr: trText, en: rules.nutrition_hydration.inRaceFueling.rules.en[i] },
        priority: i <= 1 ? ("critical" as const) : ("recommended" as const),
      }))
    );
  }
  if (isUltra) {
    inRaceItems.push({
      id: "bcaa-ultra",
      text: rules.nutrition_hydration.inRaceFueling.bcaaRule,
      priority: "critical",
    });
  }
  sections.push({
    id: "in-race-fueling",
    title: { tr: "Yarış İçi Beslenme & Hidrasyon", en: "In-Race Fueling & Hydration" },
    badge: isLong ? { tr: "60-80g Karb/Saat", en: "60-80g Carbs/Hr" } : { tr: "Susamadan Yudum", en: "Sip Early" },
    items: inRaceItems,
  });

  const gearList = isTrailOrAlt ? rules.safety_recovery_gear.gearBase.trail : rules.safety_recovery_gear.gearBase.road;
  const gearItems: ChecklistItem[] = gearList.tr.map((trText, i) => ({
    id: `gear-base-${i}`,
    text: { tr: trText, en: gearList.en[i] },
    priority: "recommended" as const,
  }));

  if (isUltra) {
    gearItems.push(
      ...rules.safety_recovery_gear.gearBase.ultraExtra.tr.map((trText, i) => ({
        id: `gear-ultra-${i}`,
        text: { tr: trText, en: rules.safety_recovery_gear.gearBase.ultraExtra.en[i] },
        priority: "critical" as const,
      }))
    );
  }

  if (profile.surface === "altitude" || profile.maxCourseAltitudeM >= 2000) {
    gearItems.push(
      ...rules.altitude_2000m_plus.mandatorySafety.tr.map((trText, i) => ({
        id: `gear-alt-${i}`,
        text: { tr: trText, en: rules.altitude_2000m_plus.mandatorySafety.en[i] },
        priority: "critical" as const,
      }))
    );
  }

  if (isTrailOrAlt || isUltra) {
    gearItems.push(
      ...rules.safety_recovery_gear.hypothermia.rules.tr.map((trText, i) => ({
        id: `hypo-${i}`,
        text: { tr: trText, en: rules.safety_recovery_gear.hypothermia.rules.en[i] },
        priority: i === 1 ? ("critical" as const) : ("recommended" as const),
      }))
    );
  }

  sections.push({
    id: "gear-safety",
    title: { tr: "Ekipman, Ayakkabı, Baton & Termal Güvenlik", en: "Gear, Footwear, Poles & Thermal Safety" },
    badge:
      profile.surface === "altitude"
        ? { tr: "2.000m+ Zorunlu", en: "2,000m+ Mandatory" }
        : isTrailOrAlt
        ? { tr: "Patika / Dağ", en: "Trail / Mountain" }
        : { tr: "Yol", en: "Road" },
    items: gearItems,
  });

  const recoveryItems: ChecklistItem[] = [
    ...rules.safety_recovery_gear.recoveryProtocol.tr.map((trText, i) => ({
      id: `rec-${i}`,
      text: { tr: trText, en: rules.safety_recovery_gear.recoveryProtocol.en[i] },
      priority: "recommended" as const,
    })),
    ...rules.safety_recovery_gear.cpAndRaceStrategy.tr.map((trText, i) => ({
      id: `cp-${i}`,
      text: { tr: trText, en: rules.safety_recovery_gear.cpAndRaceStrategy.en[i] },
      priority: "recommended" as const,
    })),
  ];
  sections.push({
    id: "recovery-strategy",
    title: { tr: "Toparlanma & CP Stratejisi", en: "Recovery & Aid-Station Strategy" },
    items: recoveryItems,
  });

  return sections;
}

export function generateDeterministicPlan(profile: AthleteProfile): TrainingPlan {
  const derivedLevel = deriveAthleteLevel(profile);
  const tenKSec = profile.tenKSeconds || profile.tenKMinutes * 60;
  const paces = calculatePaceZones(
    tenKSec,
    profile.surface,
    0,
    profile.targetDistanceKm,
    profile.targetElevationGainM
  );
  const hasExactTable = profile.distance === "50k-80k";

  const weeks = hasExactTable
    ? buildExact50k80kWeeks(profile, paces)
    : buildGeneratedWeeks(profile, paces, derivedLevel.volumeScaleFactor);

  const totalPlanKm = round1(weeks.reduce((sum, w) => sum + w.totalKm, 0));
  const totalPlanElevationM = Math.round(
    weeks.reduce((sum, w) => sum + w.targetElevationGainM, 0)
  );
  const peakWeekKm = Math.max(...weeks.map((w) => w.totalKm));
  const peakWeekElevationM = Math.max(...weeks.map((w) => w.targetElevationGainM));

  return {
    engineMode: "deterministic",
    hasExactTable,
    profile,
    derivedLevel,
    paces,
    totalPlanKm,
    totalPlanElevationM,
    peakWeekKm,
    peakWeekElevationM,
    weeks,
    alerts: buildAlerts(profile, derivedLevel, paces),
    checklists: buildChecklists(profile),
  };
}

export function applyStravaAdaptationToPlan(
  plan: TrainingPlan,
  adaptation: StravaAdaptationResult | null,
  targetWeekNumber: number
): TrainingPlan {
  if (!adaptation) return plan;

  const tenKSec = plan.profile.tenKSeconds || plan.profile.tenKMinutes * 60;
  const adjustedPaces = calculatePaceZones(
    tenKSec,
    plan.profile.surface,
    adaptation.paceSlowdownPct,
    plan.profile.targetDistanceKm,
    plan.profile.targetElevationGainM
  );

  const weeks = plan.weeks.map((week) => {
    if (week.weekNumber !== targetWeekNumber) return week;

    const days = week.days.map((day) => {
      if (day.type === "rest" || day.type === "cross" || day.km <= 0) return day;

      const adjustedKm = round1(Math.max(2, day.km * adaptation.volumeMultiplier));
      const adjustedElev = day.elevationGainM
        ? roundTo10(day.elevationGainM * adaptation.volumeMultiplier)
        : undefined;
      const newPace = getPaceForType(day.type, adjustedPaces);
      const ratioNoteTr =
        adaptation.status === "overload"
          ? `Strava uyarlaması: Son 14 gün yüksek yük nedeniyle hacim %${Math.round((1 - adaptation.volumeMultiplier) * 100)} düşürüldü, tempo %${adaptation.paceSlowdownPct} yumuşatıldı.`
          : adaptation.status === "undertrained"
          ? "Strava uyarlaması: Düşük hacim sonrası telafi yığması yapmadan güvenli dönüş uygulanıyor."
          : "Strava uyarlaması: Son 14 günlük yük hedefle uyumlu, plan akışı korunuyor.";
      const ratioNoteEn =
        adaptation.status === "overload"
          ? `Strava adaptation: High 14d load detected — volume reduced by ${Math.round((1 - adaptation.volumeMultiplier) * 100)}%, pace softened by ${adaptation.paceSlowdownPct}%.`
          : adaptation.status === "undertrained"
          ? "Strava adaptation: Safe return after low volume without stacking missed mileage."
          : "Strava adaptation: Last 14d load matches target — staying on schedule.";

      return {
        ...day,
        km: adjustedKm,
        elevationGainM: adjustedElev,
        paceRange: newPace.target,
        isStravaAdjusted: true,
        coachTip: {
          tr: day.coachTip ? `${ratioNoteTr} • ${day.coachTip.tr}` : ratioNoteTr,
          en: day.coachTip ? `${ratioNoteEn} • ${day.coachTip.en}` : ratioNoteEn,
        },
      };
    });

    const totalKm = round1(days.reduce((sum, d) => sum + d.km, 0));
    const targetElevationGainM = roundTo10(
      week.targetElevationGainM * adaptation.volumeMultiplier
    );
    return {
      ...week,
      totalKm,
      targetElevationGainM,
      days,
    };
  });

  return {
    ...plan,
    totalPlanKm: round1(weeks.reduce((sum, w) => sum + w.totalKm, 0)),
    totalPlanElevationM: Math.round(
      weeks.reduce((sum, w) => sum + w.targetElevationGainM, 0)
    ),
    peakWeekKm: Math.max(...weeks.map((w) => w.totalKm)),
    peakWeekElevationM: Math.max(...weeks.map((w) => w.targetElevationGainM)),
    weeks,
  };
}

import rules from "@/data/rules.json";
import { PaceZoneResult, PaceZonesMap, SurfaceOption } from "./types";

export function formatPaceSeconds(secPerKm: number): string {
  const rounded = Math.round(secPerKm);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatSecondsToMMSS(totalSeconds: number): string {
  const safe = Math.max(32 * 60, Math.min(90 * 60, Math.round(totalSeconds)));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export function formatHoursToHHMM(totalHours: number): string {
  const totalMins = Math.round(totalHours * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h <= 0) {
    return `${m} dk`;
  }
  return `${h}s ${m.toString().padStart(2, "0")}dk`;
}

export function formatHoursToClock(totalHours: number): string {
  const totalMins = Math.round(totalHours * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

export function parseMaskedMMSS(raw: string): number | null {
  const clean = raw.replace(/[^\d:]/g, "").trim();
  if (!clean) return null;

  let mins = 0;
  let secs = 0;

  if (clean.includes(":")) {
    const [mStr, sStr] = clean.split(":");
    mins = parseInt(mStr || "0", 10);
    secs = parseInt((sStr || "0").slice(0, 2), 10);
  } else if (clean.length <= 2) {
    mins = parseInt(clean, 10);
    secs = 0;
  } else {
    mins = parseInt(clean.slice(0, 2), 10);
    secs = parseInt(clean.slice(2, 4), 10);
  }

  if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
  if (secs > 59) secs = 59;
  const total = mins * 60 + secs;
  return Math.max(32 * 60, Math.min(90 * 60, total));
}

export function calculatePaceZones(
  tenKSecondsInput: number,
  surface: SurfaceOption,
  extraSlowdownPct = 0,
  targetDistanceKm = 50,
  targetElevationGainM = 1500
): PaceZonesMap {
  // Support legacy minute inputs if someone passes <= 120
  const tenKSeconds =
    tenKSecondsInput <= 120 ? tenKSecondsInput * 60 : tenKSecondsInput;
  const baseSecPerKm = tenKSeconds / 10;
  const multipliers = rules.paceZones.multipliersFrom10kPace;
  const isAltitude = surface === "altitude";
  const isTrail = surface === "trail";

  const surfaceFactor = isAltitude
    ? rules.paceZones.altitudeSlowdownFactor // 1.20 (+20% slower)
    : isTrail
    ? rules.paceZones.trailSlowdownFactor // 1.10 (+10% trail effort guide)
    : 1.0;

  const totalFactor = surfaceFactor * (1 + extraSlowdownPct / 100);

  const buildZone = (minMult: number, maxMult: number): PaceZoneResult => {
    const seaMin = formatPaceSeconds(baseSecPerKm * minMult);
    const seaMax = formatPaceSeconds(baseSecPerKm * maxMult);
    const adjMin = formatPaceSeconds(baseSecPerKm * minMult * totalFactor);
    const adjMax = formatPaceSeconds(baseSecPerKm * maxMult * totalFactor);
    return {
      seaLevelRange: `${seaMin}–${seaMax}`,
      targetRange: `${adjMin}–${adjMax}`,
      altitudeAdjusted: isAltitude,
      trailAdjusted: isTrail,
    };
  };

  // Steepness factor (meters of D+ per km of course)
  const dPlusPerKm = targetDistanceKm > 0 ? targetElevationGainM / targetDistanceKm : 0;
  const steepPenalty = Math.min(0.45, dPlusPerKm / 120); // steeper courses slow climbs & tech descents

  const uphillClimb = buildZone(
    1.38 + steepPenalty * 0.7,
    1.68 + steepPenalty * 1.15
  );
  const downhillTech = buildZone(
    1.04 + steepPenalty * 0.25,
    1.18 + steepPenalty * 0.4
  );

  // Estimate target race finish time using effort-equivalent km (km + D+/100 * 0.85)
  // plus endurance fatigue scaling for marathons & ultras
  const safeDist = Math.max(5, targetDistanceKm);
  const safeElev = Math.max(0, targetElevationGainM);
  const effortKm = safeDist + (safeElev / 100) * (isTrail || isAltitude ? 0.9 : 0.75);

  let endurancePaceMult = 1.0;
  if (safeDist <= 6) endurancePaceMult = 0.96;
  else if (safeDist <= 12) endurancePaceMult = 1.02;
  else if (safeDist <= 25) endurancePaceMult = 1.11;
  else if (safeDist <= 44) endurancePaceMult = 1.22;
  else if (safeDist <= 75) endurancePaceMult = 1.38;
  else if (safeDist <= 105) endurancePaceMult = 1.52;
  else endurancePaceMult = 1.65;

  const estimatedSec =
    effortKm * baseSecPerKm * endurancePaceMult * totalFactor;
  const estimatedFinishHours = +(estimatedSec / 3600).toFixed(2);

  return {
    walkJog: buildZone(multipliers.walkJog.min, multipliers.walkJog.max),
    easy: buildZone(multipliers.easy.min, multipliers.easy.max),
    normal: buildZone(multipliers.normal.min, multipliers.normal.max),
    long: buildZone(multipliers.long.min, multipliers.long.max),
    tempo: buildZone(multipliers.tempo.min, multipliers.tempo.max),
    interval: buildZone(multipliers.interval.min, multipliers.interval.max),
    hill: buildZone(multipliers.hill.min, multipliers.hill.max),
    uphillClimb,
    downhillTech,
    tenKPaceFormatted: formatPaceSeconds(baseSecPerKm),
    estimatedFinishFormatted: formatHoursToClock(estimatedFinishHours),
    estimatedFinishHours,
  };
}

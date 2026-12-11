import { StravaActivity, StravaAdaptationResult, StravaScenarioId } from "./types";

function daysAgoDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export function getPresetStravaScenario(
  scenarioId: StravaScenarioId,
  plannedWeeklyKm: number
): StravaActivity[] {
  const base = Math.max(20, plannedWeeklyKm);

  if (scenarioId === "overload") {
    // ~138% of planned volume across 14 days with steep elevation & high HR
    const factor = 1.38;
    const wk = base * factor;
    return [
      { id: "sc-1", date: daysAgoDate(1), name: "Uzun Dağ Koşusu", type: "Run", distanceKm: +(wk * 0.36).toFixed(1), movingTimeMin: Math.round(wk * 0.36 * 6.4), elevationGainM: 840, avgHeartRate: 164 },
      { id: "sc-2", date: daysAgoDate(3), name: "Sert Tempo & Yokuş", type: "Run", distanceKm: +(wk * 0.24).toFixed(1), movingTimeMin: Math.round(wk * 0.24 * 5.2), elevationGainM: 320, avgHeartRate: 171 },
      { id: "sc-3", date: daysAgoDate(5), name: "Orta Patika Koşusu", type: "Run", distanceKm: +(wk * 0.22).toFixed(1), movingTimeMin: Math.round(wk * 0.22 * 5.8), elevationGainM: 410, avgHeartRate: 158 },
      { id: "sc-4", date: daysAgoDate(6), name: "Sabah Aerobik", type: "Run", distanceKm: +(wk * 0.18).toFixed(1), movingTimeMin: Math.round(wk * 0.18 * 5.7), elevationGainM: 120, avgHeartRate: 152 },
      { id: "sc-5", date: daysAgoDate(8), name: "Back-to-Back Uzun", type: "Run", distanceKm: +(wk * 0.38).toFixed(1), movingTimeMin: Math.round(wk * 0.38 * 6.3), elevationGainM: 920, avgHeartRate: 163 },
      { id: "sc-6", date: daysAgoDate(10), name: "İnterval 5x1000m", type: "Run", distanceKm: +(wk * 0.22).toFixed(1), movingTimeMin: Math.round(wk * 0.22 * 5.0), elevationGainM: 140, avgHeartRate: 174 },
      { id: "sc-7", date: daysAgoDate(12), name: "Hacim Koşusu", type: "Run", distanceKm: +(wk * 0.25).toFixed(1), movingTimeMin: Math.round(wk * 0.25 * 5.9), elevationGainM: 280, avgHeartRate: 156 },
      { id: "sc-8", date: daysAgoDate(13), name: "Toparlanma Koşusu", type: "Run", distanceKm: +(wk * 0.15).toFixed(1), movingTimeMin: Math.round(wk * 0.15 * 6.0), elevationGainM: 80, avgHeartRate: 148 },
    ];
  }

  if (scenarioId === "undertrained") {
    // ~52% of planned volume (missed several sessions)
    const wk = base * 0.52;
    return [
      { id: "sc-1", date: daysAgoDate(2), name: "Kısa Toparlanma Koşusu", type: "Run", distanceKm: +(wk * 0.45).toFixed(1), movingTimeMin: Math.round(wk * 0.45 * 6.1), elevationGainM: 90, avgHeartRate: 144 },
      { id: "sc-2", date: daysAgoDate(6), name: "Hafif Jog", type: "Run", distanceKm: +(wk * 0.55).toFixed(1), movingTimeMin: Math.round(wk * 0.55 * 6.0), elevationGainM: 110, avgHeartRate: 146 },
      { id: "sc-3", date: daysAgoDate(11), name: "Orta Kolay Koşu", type: "Run", distanceKm: +(wk * 0.6).toFixed(1), movingTimeMin: Math.round(wk * 0.6 * 5.9), elevationGainM: 140, avgHeartRate: 149 },
      { id: "sc-4", date: daysAgoDate(13), name: "Sabah Koşusu", type: "Run", distanceKm: +(wk * 0.4).toFixed(1), movingTimeMin: Math.round(wk * 0.4 * 6.1), elevationGainM: 60, avgHeartRate: 142 },
    ];
  }

  // balanced (~100% compliance)
  const wk = base;
  return [
    { id: "sc-1", date: daysAgoDate(1), name: "Hafta Sonu Uzun Koşu", type: "Run", distanceKm: +(wk * 0.35).toFixed(1), movingTimeMin: Math.round(wk * 0.35 * 6.0), elevationGainM: 420, avgHeartRate: 148 },
    { id: "sc-2", date: daysAgoDate(3), name: "Tempo Koşusu", type: "Run", distanceKm: +(wk * 0.22).toFixed(1), movingTimeMin: Math.round(wk * 0.22 * 5.2), elevationGainM: 110, avgHeartRate: 162 },
    { id: "sc-3", date: daysAgoDate(5), name: "Kolay Aerobik", type: "Run", distanceKm: +(wk * 0.23).toFixed(1), movingTimeMin: Math.round(wk * 0.23 * 5.9), elevationGainM: 150, avgHeartRate: 144 },
    { id: "sc-4", date: daysAgoDate(6), name: "İnterval & Dril", type: "Run", distanceKm: +(wk * 0.2).toFixed(1), movingTimeMin: Math.round(wk * 0.2 * 5.1), elevationGainM: 90, avgHeartRate: 165 },
    { id: "sc-5", date: daysAgoDate(8), name: "Uzun Patika", type: "Run", distanceKm: +(wk * 0.36).toFixed(1), movingTimeMin: Math.round(wk * 0.36 * 6.1), elevationGainM: 480, avgHeartRate: 149 },
    { id: "sc-6", date: daysAgoDate(10), name: "Orta Tempo", type: "Run", distanceKm: +(wk * 0.22).toFixed(1), movingTimeMin: Math.round(wk * 0.22 * 5.3), elevationGainM: 120, avgHeartRate: 160 },
    { id: "sc-7", date: daysAgoDate(12), name: "Kolay Koşu", type: "Run", distanceKm: +(wk * 0.22).toFixed(1), movingTimeMin: Math.round(wk * 0.22 * 5.9), elevationGainM: 100, avgHeartRate: 143 },
    { id: "sc-8", date: daysAgoDate(13), name: "Toparlanma Koşusu", type: "Run", distanceKm: +(wk * 0.2).toFixed(1), movingTimeMin: Math.round(wk * 0.2 * 6.0), elevationGainM: 70, avgHeartRate: 140 },
  ];
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseStravaCsv(csvText: string): StravaActivity[] {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const findCol = (patterns: string[]) =>
    headers.findIndex((h) => patterns.some((p) => h.includes(p)));

  const dateCol = findCol(["activity date", "date", "tarih"]);
  const nameCol = findCol(["activity name", "name", "ad"]);
  const typeCol = findCol(["activity type", "type", "tür"]);
  const distCol = findCol(["distance", "mesafe"]);
  const timeCol = findCol(["moving time", "elapsed time", "süre"]);
  const elevCol = findCol(["elevation gain", "elevation", "irtifa", "yükseklik"]);
  const hrCol = findCol(["average heart rate", "heart rate", "nabız"]);

  const activities: StravaActivity[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const rawType = typeCol >= 0 ? cols[typeCol] || "Run" : "Run";
    const isRunLike =
      /run|trail|walk|hike|koş|yürü/i.test(rawType) || typeCol < 0;
    if (!isRunLike) continue;

    const rawDist = distCol >= 0 ? parseFloat((cols[distCol] || "0").replace(",", ".")) : 0;
    if (!Number.isFinite(rawDist) || rawDist <= 0) continue;

    // Strava CSV exports sometimes store distance in meters (> 300) or km
    const distanceKm = rawDist > 250 ? +(rawDist / 1000).toFixed(2) : +rawDist.toFixed(2);
    const rawTime = timeCol >= 0 ? parseFloat((cols[timeCol] || "0").replace(",", ".")) : distanceKm * 360;
    // Moving time in Strava CSV is usually seconds
    const movingTimeMin = rawTime > 300 ? Math.round(rawTime / 60) : Math.round(rawTime);
    const rawElev = elevCol >= 0 ? parseFloat((cols[elevCol] || "0").replace(",", ".")) : 0;
    const rawHr = hrCol >= 0 ? parseFloat((cols[hrCol] || "0").replace(",", ".")) : undefined;

    let isoDate = daysAgoDate(Math.min(13, i));
    if (dateCol >= 0 && cols[dateCol]) {
      const parsed = new Date(cols[dateCol]);
      if (!Number.isNaN(parsed.getTime())) {
        isoDate = parsed.toISOString().slice(0, 10);
      }
    }

    activities.push({
      id: `csv-${i}`,
      date: isoDate,
      name: nameCol >= 0 && cols[nameCol] ? cols[nameCol] : `Run #${i}`,
      type: rawType,
      distanceKm,
      movingTimeMin,
      elevationGainM: Number.isFinite(rawElev) ? Math.round(rawElev) : 0,
      avgHeartRate: rawHr && Number.isFinite(rawHr) && rawHr > 60 ? Math.round(rawHr) : undefined,
    });
  }

  return activities;
}

export function analyzeStravaLoad(
  activities: StravaActivity[],
  plannedWeeklyKm: number,
  source: "oauth" | "csv" | "scenario",
  scenarioId?: StravaScenarioId
): StravaAdaptationResult {
  const now = Date.now();
  const msDay = 86400000;

  // Filter activities within last 14 days; if CSV contains older test dates, fall back to latest 14-day window
  let relevant = activities.filter((a) => {
    const diffDays = (now - new Date(a.date).getTime()) / msDay;
    return diffDays >= -1 && diffDays <= 14;
  });

  let referenceNow = now;
  if (relevant.length === 0 && activities.length > 0) {
    const sorted = [...activities].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    referenceNow = new Date(sorted[0].date).getTime();
    relevant = sorted.filter((a) => {
      const diffDays = (referenceNow - new Date(a.date).getTime()) / msDay;
      return diffDays >= 0 && diffDays <= 14;
    });
  }

  const last7 = relevant.filter((a) => (referenceNow - new Date(a.date).getTime()) / msDay <= 7);

  const last7DaysKm = +(last7.reduce((s, a) => s + a.distanceKm, 0)).toFixed(1);
  const last14DaysKm = +(relevant.reduce((s, a) => s + a.distanceKm, 0)).toFixed(1);
  const last14DaysElevationM = Math.round(relevant.reduce((s, a) => s + a.elevationGainM, 0));
  const avgWeeklyKm = +(last14DaysKm / 2).toFixed(1);
  const safePlanned = Math.max(10, plannedWeeklyKm);
  const complianceRatio = +(avgWeeklyKm / safePlanned).toFixed(2);

  let status: "overload" | "optimal" | "undertrained" = "optimal";
  let volumeMultiplier = 1.0;
  let paceSlowdownPct = 0;

  if (complianceRatio >= 1.2 || last7DaysKm >= safePlanned * 1.25 || last14DaysElevationM >= 2500) {
    status = "overload";
    volumeMultiplier = complianceRatio >= 1.35 ? 0.8 : 0.85;
    paceSlowdownPct = 8;
  } else if (complianceRatio <= 0.68) {
    status = "undertrained";
    volumeMultiplier = 0.9; // Safe return, NEVER stack missed volume
    paceSlowdownPct = 5;
  }

  const summary =
    status === "overload"
      ? {
          tr: `Yüksek Yüklenme Tespit Edildi (Son 14 gün: ${last14DaysKm} km, ${last14DaysElevationM}m tırmanış — haftalık planın %${Math.round(complianceRatio * 100)}'i).`,
          en: `High Training Load Detected (Last 14d: ${last14DaysKm} km, ${last14DaysElevationM}m gain — ${Math.round(complianceRatio * 100)}% of weekly target).`,
        }
      : status === "undertrained"
      ? {
          tr: `Düşük Hacim / Ara Tespit Edildi (Son 14 gün: ${last14DaysKm} km — haftalık planın %${Math.round(complianceRatio * 100)}'i).`,
          en: `Low Volume / Time Off Detected (Last 14d: ${last14DaysKm} km — ${Math.round(complianceRatio * 100)}% of weekly target).`,
        }
      : {
          tr: `Dengeli Yüklenme (Son 14 gün: ${last14DaysKm} km, ${last14DaysElevationM}m tırmanış — hedefle %${Math.round(complianceRatio * 100)} uyum).`,
          en: `Balanced Load (Last 14d: ${last14DaysKm} km, ${last14DaysElevationM}m gain — ${Math.round(complianceRatio * 100)}% target match).`,
        };

  const recommendation =
    status === "overload"
      ? {
          tr: `Sıradaki haftanın hacmi %${Math.round((1 - volumeMultiplier) * 100)} azaltıldı ve tempolar %${paceSlowdownPct} yumuşatıldı. Soğuk su/sabunlu masaj ve uyku toparlanmasına öncelik ver.`,
          en: `Next week's volume is reduced by ${Math.round((1 - volumeMultiplier) * 100)}% and paces softened by ${paceSlowdownPct}%. Prioritize cold-water/soap massage and sleep recovery.`,
        }
      : status === "undertrained"
      ? {
          tr: "Kaçırılan antrenmanların telafisi yapılmaz! Eksik kilometreleri yığmadan, sıradaki haftayı %10 daha yumuşak hacim ve %5 daha rahat tempoyla güvenli dönüşe uyarladık.",
          en: "Never stack missed mileage! Without cramming lost km, next week is adapted with 10% gentler volume and 5% easier paces for a safe rebuild.",
        }
      : {
          tr: "Yüklenme ritmin harika! Sıradaki haftanın hacmi ve hedeflenen tempoları planlandığı gibi korunuyor.",
          en: "Your load rhythm is right on target! Next week's volume and paces remain right on schedule.",
        };

  return {
    source,
    scenarioId,
    activitiesCount: relevant.length,
    last7DaysKm,
    last14DaysKm,
    last14DaysElevationM,
    avgWeeklyKm,
    plannedWeeklyKm: safePlanned,
    complianceRatio,
    status,
    volumeMultiplier,
    paceSlowdownPct,
    summary,
    recommendation,
    activities: relevant.slice(0, 10),
  };
}

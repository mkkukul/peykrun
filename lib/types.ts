export type Lang = "tr" | "en";

export type TargetDistance =
  | "0-5k"
  | "5k"
  | "10k"
  | "21k"
  | "42k"
  | "50k-80k"
  | "100k-160k";

export type WeeksOption = 8 | 12 | 16;

export type RacePresetId =
  | "kapadokya-38"
  | "kapadokya-64"
  | "kapadokya-119"
  | "sumela-61"
  | "tahtali-27"
  | "tahtali-65"
  | "aladaglar-45"
  | "iznik-55"
  | "iznik-90"
  | "kackar-50"
  | "efes-61"
  | "kazdagi-60"
  | "custom";

export type VolumeBracket = "0" | "1-20" | "20-40" | "40-60" | "60+";

export type ExperienceLevel =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "ultra_experienced";

export type TrainingDaysOption = 3 | 4 | 5 | 6;

export type SurfaceOption = "road" | "trail" | "altitude";

export type AgeGroup = "18-29" | "30-39" | "40-49" | "50+";

export type SensitiveArea = "none" | "knee" | "ankle";

export type LongRunDay = "Sat" | "Sun";

export type DayOfWeek = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";

export type PhaseId = "base" | "build" | "peak_taper";

export type WorkoutType =
  | "easy"
  | "normal"
  | "long"
  | "tempo"
  | "interval"
  | "hill"
  | "fartlek"
  | "walkJog"
  | "cross"
  | "rest";

export interface BilingualText {
  tr: string;
  en: string;
}

export interface PastRaceEntry {
  id: string;
  name: string;
  distanceKm: number;
  elevationGainM: number;
  durationStr: string; // e.g. "04:30:00" or "52:00"
  itraScore?: number;
}

export interface ElevationPoint {
  km: number;
  ele: number;
}

export interface GpxRouteData {
  fileName: string;
  routeName: string;
  distanceKm: number;
  elevationGainM: number;
  elevationLossM: number;
  minElevationM: number;
  maxElevationM: number;
  points: ElevationPoint[];
}

export interface Race2026Item {
  id: RacePresetId;
  name: BilingualText;
  location: BilingualText;
  dateLabel: BilingualText;
  isoDate: string;
  distanceCategory: TargetDistance;
  distanceKm: number;
  elevationGainM: number;
  maxAltitudeM: number;
  suggestedWeeks: WeeksOption;
  surface: SurfaceOption;
  elevationNote: BilingualText;
}

export interface AthleteProfile {
  distance: TargetDistance;
  weeks: WeeksOption;
  racePreset: RacePresetId;
  customRaceName?: string;
  targetDistanceKm: number;
  targetElevationGainM: number;
  maxCourseAltitudeM: number;
  experience: ExperienceLevel;
  pastRaces: PastRaceEntry[];
  gpxRoute?: GpxRouteData | null;
  currentVolume: VolumeBracket;
  tenKMinutes: number; // 32 to 90 minutes (can include 0.5 or exact seconds via tenKSeconds)
  tenKSeconds: number; // exact total seconds for 10K (e.g. 55:00 -> 3300)
  daysPerWeek: TrainingDaysOption;
  surface: SurfaceOption;
  ageGroup: AgeGroup;
  sensitiveArea: SensitiveArea;
  longRunDay: LongRunDay;
}

export interface DerivedAthleteLevel {
  level: ExperienceLevel;
  label: BilingualText;
  reason: BilingualText;
  volumeScaleFactor: number;
  maxPastDistanceKm: number;
  bestItra?: number;
}

export interface PaceZoneResult {
  seaLevelRange: string;
  targetRange: string;
  altitudeAdjusted: boolean;
  trailAdjusted: boolean;
}

export interface PaceZonesMap {
  walkJog: PaceZoneResult;
  easy: PaceZoneResult;
  normal: PaceZoneResult;
  long: PaceZoneResult;
  tempo: PaceZoneResult;
  interval: PaceZoneResult;
  hill: PaceZoneResult;
  uphillClimb: PaceZoneResult;
  downhillTech: PaceZoneResult;
  tenKPaceFormatted: string;
  estimatedFinishFormatted: string;
  estimatedFinishHours: number;
}

export interface DailyWorkout {
  id: string;
  weekNumber: number;
  day: DayOfWeek;
  type: WorkoutType;
  km: number;
  elevationGainM?: number;
  durationMin?: number;
  title: BilingualText;
  detail: BilingualText;
  paceRange: string;
  seaLevelPaceRange?: string;
  warmupCooldown?: BilingualText;
  drills: BilingualText[];
  coachTip?: BilingualText;
  isHillBlock?: boolean;
  isStravaAdjusted?: boolean;
  isLogbookAdjusted?: boolean;
  isProtectionMode?: boolean;
}

export type LogbookFeeling = "good" | "tired" | "pain";

export interface WorkoutLogEntry {
  workoutId: string;
  weekNumber: number;
  day: DayOfWeek;
  loggedAt: string;
  actualKm: number;
  actualElevationM: number;
  actualDurationMin: number;
  avgPaceStr: string;
  feeling: LogbookFeeling;
  notes?: string;
  watchSource?: string; // e.g. "Garmin FIT", "GPX", "Manual"
  avgHeartRate?: number;
}

export interface WatchActivitySummary {
  fileName: string;
  format: "gpx" | "fit";
  device: string;
  name: string;
  dateIso: string;
  distanceKm: number;
  elevationGainM: number;
  durationMin: number;
  avgPaceStr: string;
  avgHeartRate?: number;
}

export interface LogbookAdaptationInfo {
  weekNumber: number;
  type: "pain_protection" | "fatigue_cutback" | "low_compliance_safe" | "on_track";
  volumeMultiplier: number;
  paceSlowdownPct: number;
  message: BilingualText;
}

export interface TrainingWeek {
  weekNumber: number;
  phase: PhaseId;
  phaseLabel: BilingualText;
  ratios: {
    endurance: number;
    speedTempo: number;
    strengthHills: number;
  };
  totalKm: number;
  targetElevationGainM: number;
  isPeak?: boolean;
  isTaper?: boolean;
  isRaceWeek?: boolean;
  isHillBlockWeek?: boolean;
  hillBlockIndex?: number;
  weekFocus: BilingualText;
  days: DailyWorkout[];
}

export interface ChecklistItem {
  id: string;
  text: BilingualText;
  priority?: "critical" | "recommended";
}

export interface ChecklistSection {
  id: string;
  title: BilingualText;
  badge?: BilingualText;
  items: ChecklistItem[];
}

export interface TrainingPlan {
  engineMode: "deterministic" | "hybrid-ai";
  hasExactTable: boolean;
  profile: AthleteProfile;
  derivedLevel: DerivedAthleteLevel;
  paces: PaceZonesMap;
  totalPlanKm: number;
  totalPlanElevationM: number;
  peakWeekKm: number;
  peakWeekElevationM: number;
  weeks: TrainingWeek[];
  alerts: BilingualText[];
  checklists: ChecklistSection[];
  aiNotes?: BilingualText[];
}

export interface StravaActivity {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  type: string;
  distanceKm: number;
  movingTimeMin: number;
  elevationGainM: number;
  avgHeartRate?: number;
}

export type StravaScenarioId = "overload" | "balanced" | "undertrained";

export interface StravaAdaptationResult {
  source: "oauth" | "csv" | "scenario";
  scenarioId?: StravaScenarioId;
  activitiesCount: number;
  last7DaysKm: number;
  last14DaysKm: number;
  last14DaysElevationM: number;
  avgWeeklyKm: number;
  plannedWeeklyKm: number;
  complianceRatio: number;
  status: "overload" | "optimal" | "undertrained";
  volumeMultiplier: number; // e.g., 0.85, 1.0, 0.92
  paceSlowdownPct: number; // e.g., 8, 0, 5
  summary: BilingualText;
  recommendation: BilingualText;
  activities: StravaActivity[];
}

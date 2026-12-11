"use client";

import { useEffect, useRef, useState } from "react";
import { RACES_2026_TR } from "@/data/races2026";
import { DISTANCE_LABELS, EXPERIENCE_LABELS, t } from "@/lib/i18n";
import {
  formatSecondsToMMSS,
  parseMaskedMMSS,
} from "@/lib/paceCalculator";
import {
  generateSampleAladaglarGpx,
  mapDistanceKmToCategory,
  parseGpxOrKmlText,
} from "@/lib/gpxKmlParser";
import { ElevationMountainSlider } from "./ElevationMountainSlider";
import { ElevationProfileChart } from "./ElevationProfileChart";
import {
  AgeGroup,
  AthleteProfile,
  DerivedAthleteLevel,
  ExperienceLevel,
  Lang,
  LongRunDay,
  PaceZonesMap,
  PastRaceEntry,
  RacePresetId,
  SensitiveArea,
  SurfaceOption,
  TargetDistance,
  TrainingDaysOption,
  VolumeBracket,
  WeeksOption,
} from "@/lib/types";
import {
  Activity,
  Award,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Flag,
  Gauge,
  MapPin,
  Mountain,
  Plus,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  User,
} from "lucide-react";

interface IntakeFormProps {
  lang: Lang;
  profile: AthleteProfile;
  derivedLevel: DerivedAthleteLevel;
  paces: PaceZonesMap;
  totalPlanKm: number;
  totalPlanElevationM: number;
  wizardStep: number;
  onStepChange: (step: number) => void;
  onChange: (next: AthleteProfile) => void;
  onAiAdapt?: () => void;
  aiLoading?: boolean;
  engineMode: "deterministic" | "hybrid-ai";
}

const DISTANCES: { id: TargetDistance; defaultKm: number; defaultElev: number }[] = [
  { id: "0-5k", defaultKm: 5, defaultElev: 50 },
  { id: "5k", defaultKm: 5, defaultElev: 60 },
  { id: "10k", defaultKm: 10, defaultElev: 120 },
  { id: "21k", defaultKm: 21.1, defaultElev: 350 },
  { id: "42k", defaultKm: 42.2, defaultElev: 800 },
  { id: "50k-80k", defaultKm: 64, defaultElev: 2030 },
  { id: "100k-160k", defaultKm: 110, defaultElev: 3800 },
];

const EXPERIENCES: ExperienceLevel[] = [
  "beginner",
  "intermediate",
  "advanced",
  "ultra_experienced",
];
const WEEKS_OPTIONS: WeeksOption[] = [8, 12, 16];
const VOLUMES: { value: VolumeBracket; label: string; subTr: string; subEn: string }[] = [
  { value: "0", label: "0 km", subTr: "Yeni başlangıç", subEn: "Fresh start" },
  { value: "1-20", label: "1–20 km", subTr: "Hafif temel", subEn: "Light base" },
  { value: "20-40", label: "20–40 km", subTr: "Düzenli koşucu", subEn: "Regular runner" },
  { value: "40-60", label: "40–60 km", subTr: "Maraton / Ultra", subEn: "Marathon / Ultra" },
  { value: "60+", label: "60+ km", subTr: "Yüksek hacim", subEn: "High volume" },
];
const DAYS_OPTIONS: TrainingDaysOption[] = [3, 4, 5, 6];
const AGE_GROUPS: AgeGroup[] = ["18-29", "30-39", "40-49", "50+"];

export function IntakeForm({
  lang,
  profile,
  derivedLevel,
  paces,
  totalPlanKm,
  totalPlanElevationM,
  wizardStep,
  onStepChange,
  onChange,
  onAiAdapt,
  aiLoading,
  engineMode,
}: IntakeFormProps) {
  const copy = t(lang);
  const gpxInputRef = useRef<HTMLInputElement>(null);

  // Masked 10K time input state ("55:00") synchronized with profile.tenKSeconds
  const [maskedTime, setMaskedTime] = useState<string>(
    formatSecondsToMMSS(profile.tenKSeconds || profile.tenKMinutes * 60)
  );
  const [gpxError, setGpxError] = useState<string | null>(null);

  // Past race draft form
  const [raceName, setRaceName] = useState("");
  const [raceDist, setRaceDist] = useState("");
  const [raceElev, setRaceElev] = useState("");
  const [raceDuration, setRaceDuration] = useState("");
  const [raceItra, setRaceItra] = useState("");

  useEffect(() => {
    setMaskedTime(
      formatSecondsToMMSS(profile.tenKSeconds || profile.tenKMinutes * 60)
    );
  }, [profile.tenKSeconds, profile.tenKMinutes]);

  const update = <K extends keyof AthleteProfile>(
    key: K,
    value: AthleteProfile[K]
  ) => {
    onChange({ ...profile, [key]: value });
  };

  const applyRace2026 = (presetId: RacePresetId) => {
    const race = RACES_2026_TR.find((r) => r.id === presetId);
    if (!race) return;
    if (presetId === "custom") {
      onChange({ ...profile, racePreset: "custom" });
      return;
    }
    onChange({
      ...profile,
      racePreset: presetId,
      distance: race.distanceCategory,
      targetDistanceKm: race.distanceKm,
      targetElevationGainM: race.elevationGainM,
      maxCourseAltitudeM: race.maxAltitudeM,
      weeks: race.suggestedWeeks,
      surface: race.surface,
      gpxRoute: null,
      daysPerWeek:
        race.distanceCategory === "50k-80k" ||
        race.distanceCategory === "100k-160k"
          ? (Math.max(5, profile.daysPerWeek) as TrainingDaysOption)
          : profile.daysPerWeek,
    });
  };

  const applyDistanceCard = (distId: TargetDistance) => {
    const spec = DISTANCES.find((d) => d.id === distId)!;
    onChange({
      ...profile,
      distance: distId,
      racePreset: "custom",
      targetDistanceKm: spec.defaultKm,
      targetElevationGainM:
        profile.surface === "road" ? Math.min(200, spec.defaultElev) : spec.defaultElev,
    });
  };

  const handleMaskedTimeChange = (raw: string) => {
    // Allow only digits and at most one colon; auto-insert colon after 2 digits
    const digitsOnly = raw.replace(/[^\d]/g, "").slice(0, 4);
    let formatted = raw.replace(/[^\d:]/g, "").slice(0, 5);

    if (!raw.includes(":") && digitsOnly.length > 2) {
      formatted = `${digitsOnly.slice(0, 2)}:${digitsOnly.slice(2, 4)}`;
    }
    setMaskedTime(formatted);

    // Sync immediately whenever valid MM:SS (length 5) is entered
    if (/^\d{2}:\d{2}$/.test(formatted)) {
      const parsed = parseMaskedMMSS(formatted);
      if (parsed !== null) {
        onChange({
          ...profile,
          tenKSeconds: parsed,
          tenKMinutes: Math.round(parsed / 60),
        });
      }
    }
  };

  const handleMaskedTimeCommit = () => {
    const parsed = parseMaskedMMSS(maskedTime);
    if (parsed !== null) {
      const clean = formatSecondsToMMSS(parsed);
      setMaskedTime(clean);
      onChange({
        ...profile,
        tenKSeconds: parsed,
        tenKMinutes: Math.round(parsed / 60),
      });
    } else {
      setMaskedTime(
        formatSecondsToMMSS(profile.tenKSeconds || profile.tenKMinutes * 60)
      );
    }
  };

  const handleSliderTimeChange = (mins: number) => {
    const sec = mins * 60;
    setMaskedTime(formatSecondsToMMSS(sec));
    onChange({
      ...profile,
      tenKMinutes: mins,
      tenKSeconds: sec,
    });
  };

  const handleGpxFile = async (file: File) => {
    setGpxError(null);
    try {
      const text = await file.text();
      const parsed = parseGpxOrKmlText(text, file.name);
      const isAlt = parsed.maxElevationM >= 2000;
      onChange({
        ...profile,
        racePreset: "custom",
        gpxRoute: parsed,
        targetDistanceKm: parsed.distanceKm,
        targetElevationGainM: parsed.elevationGainM,
        maxCourseAltitudeM: parsed.maxElevationM,
        distance: mapDistanceKmToCategory(parsed.distanceKm),
        surface: isAlt ? "altitude" : parsed.elevationGainM >= 350 ? "trail" : profile.surface,
      });
    } catch {
      setGpxError(
        lang === "tr"
          ? "GPX/KML dosyası okunamadı. Geçerli bir parkur dosyası (.gpx veya .kml) seçin."
          : "Could not parse GPX/KML file. Please choose a valid .gpx or .kml track file."
      );
    }
  };

  const handleLoadSampleGpx = () => {
    setGpxError(null);
    const sampleXml = generateSampleAladaglarGpx();
    const parsed = parseGpxOrKmlText(sampleXml, "aladaglar-sky-45k.gpx");
    onChange({
      ...profile,
      racePreset: "aladaglar-45",
      gpxRoute: parsed,
      targetDistanceKm: parsed.distanceKm,
      targetElevationGainM: parsed.elevationGainM,
      maxCourseAltitudeM: parsed.maxElevationM,
      distance: mapDistanceKmToCategory(parsed.distanceKm),
      surface: parsed.maxElevationM >= 2000 ? "altitude" : "trail",
      weeks: 16,
    });
  };

  const handleAddPastRace = () => {
    const dist = parseFloat(raceDist.replace(",", "."));
    if (!raceName.trim() || !Number.isFinite(dist) || dist <= 0) return;
    const elev = Math.max(0, Math.round(parseFloat(raceElev.replace(",", ".")) || 0));
    const itraNum = raceItra.trim() ? Math.round(Number(raceItra)) : undefined;

    const entry: PastRaceEntry = {
      id: `pr-${Date.now()}`,
      name: raceName.trim(),
      distanceKm: +dist.toFixed(1),
      elevationGainM: elev,
      durationStr: raceDuration.trim() || "04:00:00",
      itraScore: itraNum && Number.isFinite(itraNum) ? itraNum : undefined,
    };

    onChange({
      ...profile,
      pastRaces: [...(profile.pastRaces || []), entry],
    });
    setRaceName("");
    setRaceDist("");
    setRaceElev("");
    setRaceDuration("");
    setRaceItra("");
  };

  const handleAddSamplePastRace = () => {
    const sample: PastRaceEntry = {
      id: `pr-${Date.now()}`,
      name: "Kapadokya Short Trail 38K",
      distanceKm: 38,
      elevationGainM: 1120,
      durationStr: "04:28:00",
      itraScore: 515,
    };
    onChange({
      ...profile,
      pastRaces: [...(profile.pastRaces || []), sample],
    });
  };

  const handleRemovePastRace = (id: string) => {
    onChange({
      ...profile,
      pastRaces: (profile.pastRaces || []).filter((r) => r.id !== id),
    });
  };

  const steps = [
    { num: 1, label: copy.wizardStep1, icon: User },
    { num: 2, label: copy.wizardStep2, icon: Compass },
    { num: 3, label: copy.wizardStep3, icon: Gauge },
    { num: 4, label: copy.wizardStep4, icon: Calendar },
  ];

  const activeRaceObj = RACES_2026_TR.find((r) => r.id === profile.racePreset);
  const progressPct = (wizardStep / 4) * 100;

  return (
    <section className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Main 4-Step Wizard Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-8">
        {/* Top Progress Header */}
        <div className="mb-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-extrabold text-[#0A2463]">
                  {copy.formTitle}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  <Save className="h-3 w-3" />
                  {copy.savedLocallyBadge}
                </span>
              </div>
              <p className="text-xs text-slate-500">{copy.formSubtitle}</p>
            </div>

            <span className="rounded-lg bg-[#0A2463]/8 px-2.5 py-1 font-display text-xs font-extrabold text-[#0A2463]">
              {wizardStep} / 4
            </span>
          </div>

          {/* Animated Progress Bar */}
          <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0A2463] to-[#FF6B00] transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Clickable 4-Step Tabs */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {steps.map((s) => {
              const Icon = s.icon;
              const isActive = wizardStep === s.num;
              const isDone = wizardStep > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  data-testid={`wizard-step-${s.num}`}
                  onClick={() => onStepChange(s.num)}
                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left text-[11px] font-bold transition cursor-pointer ${
                    isActive
                      ? "border-[#FF6B00] bg-[#FF6B00] text-white shadow-xs"
                      : isDone
                      ? "border-[#0A2463]/20 bg-[#0A2463]/8 text-[#0A2463]"
                      : "border-slate-200 bg-slate-50 text-slate-500 hover:border-[#0A2463]/30 hover:text-[#0A2463]"
                  }`}
                >
                  {isDone ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#FF6B00]" />
                  ) : (
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* STEP 1: Sporcu & Geçmiş Yarışlar */}
        {wizardStep === 1 && (
          <div key="step-1" className="animate-peyk-step space-y-5">
            {/* Big Experience Selection Cards */}
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                {copy.experienceLabel}
              </label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {EXPERIENCES.map((exp) => {
                  const active = profile.experience === exp;
                  const meta = EXPERIENCE_LABELS[exp];
                  return (
                    <button
                      key={exp}
                      type="button"
                      data-testid={`experience-${exp}`}
                      onClick={() => update("experience", exp)}
                      className={`rounded-2xl border-2 p-3.5 text-left transition-all cursor-pointer ${
                        active
                          ? "border-[#FF6B00] bg-[#0A2463] text-white shadow-sm"
                          : "border-slate-200 bg-white text-slate-800 hover:border-[#0A2463]/40 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-extrabold">
                          {meta[lang]}
                        </span>
                        {active && (
                          <span className="rounded-full bg-[#FF6B00] p-0.5 text-white">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-1 text-[11px] leading-snug ${
                          active ? "text-blue-100" : "text-slate-500"
                        }`}
                      >
                        {lang === "tr" ? meta.descTr : meta.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Age Group & Sensitive Area */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                  {copy.ageGroupLabel}
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {AGE_GROUPS.map((age) => {
                    const active = profile.ageGroup === age;
                    return (
                      <button
                        key={age}
                        type="button"
                        onClick={() => update("ageGroup", age)}
                        className={`rounded-xl border py-2.5 text-center text-xs font-bold transition cursor-pointer ${
                          active
                            ? "border-[#0A2463] bg-[#0A2463] text-white shadow-xs"
                            : "border-slate-200 bg-white text-slate-700 hover:border-[#0A2463]/40"
                        }`}
                      >
                        {age}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#FF6B00]" />
                  {copy.sensitiveAreaLabel}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "none", label: copy.sensitiveNone },
                      { id: "knee", label: copy.sensitiveKnee },
                      { id: "ankle", label: copy.sensitiveAnkle },
                    ] as { id: SensitiveArea; label: string }[]
                  ).map((area) => {
                    const active = profile.sensitiveArea === area.id;
                    return (
                      <button
                        key={area.id}
                        type="button"
                        data-testid={`sensitive-${area.id}`}
                        onClick={() => update("sensitiveArea", area.id)}
                        className={`rounded-xl border py-2.5 text-center text-xs font-bold transition cursor-pointer ${
                          active
                            ? area.id === "none"
                              ? "border-[#0A2463] bg-[#0A2463] text-white"
                              : "border-[#FF6B00] bg-[#FF6B00] text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-[#0A2463]/40"
                        }`}
                      >
                        {area.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Past Races Section */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#0A2463]">
                    <Award className="h-4 w-4 text-[#FF6B00]" />
                    {copy.pastRacesTitle}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {copy.pastRacesSubtitle}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="add-sample-past-race"
                  onClick={handleAddSamplePastRace}
                  className="rounded-lg border border-[#0A2463]/20 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0A2463] hover:border-[#FF6B00] hover:text-[#FF6B00] cursor-pointer"
                >
                  + {copy.addSampleRaceBtn}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  placeholder={copy.pastRaceNamePh}
                  value={raceName}
                  data-testid="past-race-name"
                  onChange={(e) => setRaceName(e.target.value)}
                  className="col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-[#FF6B00] focus:outline-none sm:col-span-4"
                />
                <input
                  type="number"
                  min={1}
                  placeholder={copy.pastRaceDistPh}
                  value={raceDist}
                  data-testid="past-race-dist"
                  onChange={(e) => setRaceDist(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-[#FF6B00] focus:outline-none sm:col-span-2"
                />
                <input
                  type="number"
                  min={0}
                  placeholder={copy.pastRaceElevPh}
                  value={raceElev}
                  data-testid="past-race-elev"
                  onChange={(e) => setRaceElev(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-[#FF6B00] focus:outline-none sm:col-span-2"
                />
                <input
                  type="text"
                  placeholder={copy.pastRaceTimePh}
                  value={raceDuration}
                  data-testid="past-race-time"
                  onChange={(e) => setRaceDuration(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-[#FF6B00] focus:outline-none sm:col-span-2"
                />
                <input
                  type="number"
                  min={100}
                  max={1000}
                  placeholder={copy.pastRaceItraPh}
                  value={raceItra}
                  data-testid="past-race-itra"
                  onChange={(e) => setRaceItra(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-[#FF6B00] focus:outline-none sm:col-span-2"
                />
              </div>

              <div className="mt-2.5 flex justify-end">
                <button
                  type="button"
                  data-testid="add-past-race-btn"
                  onClick={handleAddPastRace}
                  disabled={!raceName.trim() || !raceDist}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A2463] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0A2463]/90 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#FF6B00]" />
                  {copy.addPastRaceBtn}
                </button>
              </div>

              {/* Added Past Races List */}
              {(profile.pastRaces?.length || 0) > 0 ? (
                <div className="mt-3 space-y-2" data-testid="past-races-list">
                  {profile.pastRaces.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0A2463]">{r.name}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                          {r.distanceKm} km
                        </span>
                        <span className="rounded bg-orange-50 px-1.5 py-0.5 font-semibold text-[#FF6B00]">
                          +{r.elevationGainM}m D+
                        </span>
                        <span className="text-slate-500">{r.durationStr}</span>
                        {r.itraScore && (
                          <span className="rounded bg-[#0A2463] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            ITRA {r.itraScore}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemovePastRace(r.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2.5 text-[11px] text-slate-400">
                  {copy.noPastRacesHint}
                </p>
              )}
            </div>
          </div>
        )}

        {/* STEP 2: Hedef Yarış & GPX */}
        {wizardStep === 2 && (
          <div key="step-2" className="animate-peyk-step space-y-5">
            {/* 2026 Turkey Ultra Trail Quick Select */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0A2463]">
                    <Flag className="h-3.5 w-3.5 text-[#FF6B00]" />
                    {copy.races2026Title}
                  </label>
                  <p className="text-[11px] text-slate-500">
                    {copy.races2026Subtitle}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {RACES_2026_TR.map((race) => {
                  const active = profile.racePreset === race.id;
                  return (
                    <button
                      key={race.id}
                      type="button"
                      data-testid={`preset-${race.id}`}
                      onClick={() => applyRace2026(race.id)}
                      className={`rounded-xl border-2 p-3 text-left transition-all cursor-pointer ${
                        active
                          ? "border-[#FF6B00] bg-[#0A2463] text-white shadow-sm"
                          : "border-slate-200 bg-white text-slate-800 hover:border-[#0A2463]/40 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="font-display text-xs font-extrabold leading-tight">
                          {race.name[lang]}
                        </span>
                        {race.maxAltitudeM >= 2000 && (
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                              active
                                ? "bg-[#FF6B00] text-white"
                                : "bg-orange-100 text-[#FF6B00]"
                            }`}
                          >
                            2000m+
                          </span>
                        )}
                      </div>
                      <div
                        className={`mt-1 flex items-center gap-1 text-[10px] ${
                          active ? "text-blue-200" : "text-slate-500"
                        }`}
                      >
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span>
                          {race.location[lang]} • {race.dateLabel[lang]}
                        </span>
                      </div>
                      {race.id !== "custom" && (
                        <div className="mt-2 flex items-center gap-1.5 text-[10px] font-bold">
                          <span
                            className={`rounded px-1.5 py-0.5 ${
                              active
                                ? "bg-white/15 text-white"
                                : "bg-slate-100 text-[#0A2463]"
                            }`}
                          >
                            {race.distanceKm} km
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 ${
                              active
                                ? "bg-[#FF6B00]/90 text-white"
                                : "bg-orange-50 text-[#FF6B00]"
                            }`}
                          >
                            +{race.elevationGainM}m D+
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* GPX / KML Upload & Profile Chart */}
            <div className="rounded-2xl border border-dashed border-[#0A2463]/30 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#0A2463]">
                    <Upload className="h-4 w-4 text-[#FF6B00]" />
                    {copy.gpxTitle}
                  </h4>
                  <p className="text-[11px] text-slate-500">{copy.gpxSubtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="gpx-upload-btn"
                    onClick={() => gpxInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A2463] px-3 py-2 text-xs font-bold text-white hover:bg-[#0A2463]/90 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#FF6B00]" />
                    {copy.gpxUploadBtn}
                  </button>
                  <button
                    type="button"
                    data-testid="gpx-sample-btn"
                    onClick={handleLoadSampleGpx}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF6B00]/40 bg-orange-50 px-3 py-2 text-xs font-bold text-[#FF6B00] hover:bg-[#FF6B00] hover:text-white cursor-pointer"
                  >
                    <Mountain className="h-3.5 w-3.5" />
                    {copy.gpxSampleBtn}
                  </button>
                  {profile.gpxRoute && (
                    <button
                      type="button"
                      onClick={() => update("gpxRoute", null)}
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-600 hover:text-red-600 cursor-pointer"
                    >
                      {copy.gpxClearBtn}
                    </button>
                  )}
                  <input
                    ref={gpxInputRef}
                    type="file"
                    accept=".gpx,.kml,application/gpx+xml,application/vnd.google-earth.kml+xml,text/xml"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleGpxFile(file);
                      e.target.value = "";
                    }}
                  />
                </div>
              </div>

              {gpxError && (
                <p className="mt-2 text-xs font-semibold text-red-600">{gpxError}</p>
              )}

              {profile.gpxRoute && (
                <div className="mt-3">
                  <ElevationProfileChart lang={lang} route={profile.gpxRoute} />
                </div>
              )}
            </div>

            {/* Big Target Distance Cards & Manual KM */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {copy.targetDistanceLabel}
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-500">
                    {copy.manualDistLabel}:
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={250}
                    step={0.5}
                    value={profile.targetDistanceKm}
                    data-testid="target-km-input"
                    onChange={(e) => {
                      const km = Number(e.target.value);
                      if (Number.isFinite(km) && km > 0) {
                        onChange({
                          ...profile,
                          targetDistanceKm: km,
                          distance:
                            profile.distance === "0-5k" && km <= 5
                              ? "0-5k"
                              : mapDistanceKmToCategory(km),
                        });
                      }
                    }}
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-display text-sm font-extrabold text-[#0A2463] focus:border-[#FF6B00] focus:outline-none"
                  />
                  <span className="text-xs font-bold text-[#FF6B00]">km</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {DISTANCES.map((dist) => {
                  const active = profile.distance === dist.id;
                  return (
                    <button
                      key={dist.id}
                      type="button"
                      data-testid={`distance-${dist.id}`}
                      onClick={() => applyDistanceCard(dist.id)}
                      className={`rounded-2xl border-2 px-3 py-3 text-left transition-all cursor-pointer ${
                        active
                          ? "border-[#FF6B00] bg-[#FF6B00] text-white shadow-sm scale-[1.01]"
                          : "border-slate-200 bg-white text-[#0A2463] hover:border-[#0A2463]/40 hover:bg-slate-50"
                      } ${dist.id === "0-5k" ? "col-span-2" : ""}`}
                    >
                      <div className="font-display text-xs font-extrabold">
                        {DISTANCE_LABELS[dist.id][lang]}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Big Surface & Altitude Cards */}
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Mountain className="h-3.5 w-3.5 text-[#FF6B00]" />
                {copy.surfaceLabel}
              </label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    {
                      id: "road",
                      label: copy.surfaceRoad,
                      subTr: "Düz asfalt ve şehir parkurları",
                      subEn: "Flat road & urban races",
                    },
                    {
                      id: "trail",
                      label: copy.surfaceTrail,
                      subTr: "5 haftalık yokuş bloğu aktif",
                      subEn: "5-week hill block enabled",
                    },
                    {
                      id: "altitude",
                      label: copy.surfaceAltitude,
                      subTr: "Otomatik %20 yavaş tempo + güvenlik",
                      subEn: "Auto 20% slower pace + safety",
                    },
                  ] as {
                    id: SurfaceOption;
                    label: string;
                    subTr: string;
                    subEn: string;
                  }[]
                ).map((s) => {
                  const active = profile.surface === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      data-testid={`surface-${s.id}`}
                      onClick={() =>
                        onChange({
                          ...profile,
                          surface: s.id,
                          maxCourseAltitudeM:
                            s.id === "altitude"
                              ? Math.max(2200, profile.maxCourseAltitudeM)
                              : profile.maxCourseAltitudeM >= 2000
                              ? 1200
                              : profile.maxCourseAltitudeM,
                        })
                      }
                      className={`rounded-2xl border-2 p-3 text-left transition-all cursor-pointer ${
                        active
                          ? s.id === "altitude"
                            ? "border-[#FF6B00] bg-[#FF6B00] text-white shadow-sm"
                            : "border-[#0A2463] bg-[#0A2463] text-white shadow-sm"
                          : "border-slate-200 bg-white text-slate-800 hover:border-[#0A2463]/40"
                      }`}
                    >
                      <div className="font-display text-xs font-extrabold">
                        {s.label}
                      </div>
                      <div
                        className={`mt-1 text-[10px] ${
                          active ? "text-white/85" : "text-slate-500"
                        }`}
                      >
                        {lang === "tr" ? s.subTr : s.subEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Mountain Runner Elevation SVG */}
            <ElevationMountainSlider
              lang={lang}
              value={profile.targetElevationGainM}
              max={6000}
              onChange={(meters) => update("targetElevationGainM", meters)}
            />
          </div>
        )}

        {/* STEP 3: Şu Anki Koşun */}
        {wizardStep === 3 && (
          <div key="step-3" className="animate-peyk-step space-y-5">
            {/* Current Weekly Volume Big Cards */}
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                {copy.currentVolumeLabel}
              </label>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {VOLUMES.map((v) => {
                  const active = profile.currentVolume === v.value;
                  return (
                    <button
                      key={v.value}
                      type="button"
                      data-testid={`volume-${v.value}`}
                      onClick={() => update("currentVolume", v.value)}
                      className={`rounded-2xl border-2 p-3 text-center transition-all cursor-pointer ${
                        active
                          ? "border-[#FF6B00] bg-[#0A2463] text-white shadow-sm"
                          : "border-slate-200 bg-white text-slate-800 hover:border-[#0A2463]/40"
                      }`}
                    >
                      <div className="font-display text-sm font-extrabold">
                        {v.label}
                      </div>
                      <div
                        className={`mt-0.5 text-[10px] ${
                          active ? "text-blue-200" : "text-slate-500"
                        }`}
                      >
                        {lang === "tr" ? v.subTr : v.subEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 10K Time: Animated Slider + Masked MM:SS Text Input */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor="tenk-slider"
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0A2463]"
                >
                  <Gauge className="h-4 w-4 text-[#FF6B00]" />
                  {copy.tenKTimeLabel}
                </label>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="tenk-masked-input"
                    className="text-[11px] font-bold text-slate-500"
                  >
                    {copy.tenKMaskedLabel}:
                  </label>
                  <input
                    id="tenk-masked-input"
                    data-testid="tenk-masked-input"
                    type="text"
                    inputMode="numeric"
                    placeholder="55:00"
                    value={maskedTime}
                    onChange={(e) => handleMaskedTimeChange(e.target.value)}
                    onBlur={handleMaskedTimeCommit}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleMaskedTimeCommit();
                    }}
                    className="w-24 rounded-xl border-2 border-[#0A2463] bg-white px-3 py-1.5 text-center font-display text-sm font-extrabold text-[#0A2463] shadow-2xs focus:border-[#FF6B00] focus:outline-none"
                  />
                  <span
                    data-testid="tenk-value"
                    className="rounded-lg bg-[#0A2463]/10 px-2 py-1 text-xs font-bold text-[#0A2463] tabular-nums"
                  >
                    {paces.tenKPaceFormatted} {copy.paceUnit}
                  </span>
                </div>
              </div>

              <input
                id="tenk-slider"
                data-testid="tenk-slider"
                type="range"
                min={32}
                max={90}
                step={1}
                value={Math.round((profile.tenKSeconds || profile.tenKMinutes * 60) / 60)}
                onChange={(e) => handleSliderTimeChange(Number(e.target.value))}
                className="peyk-slider my-2 w-full"
              />

              <div className="flex justify-between text-[11px] font-medium text-slate-400">
                <span>{lang === "tr" ? "32:00 (Elit)" : "32:00 (Elite)"}</span>
                <span>50:00</span>
                <span>65:00</span>
                <span>{lang === "tr" ? "90:00 (Başlangıç)" : "90:00 (Beginner)"}</span>
              </div>

              {profile.distance === "0-5k" && (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {copy.tenKBeginnerHint}
                </p>
              )}

              {/* Live Pace Zones including Uphill & Downhill */}
              <div className="mt-4 border-t border-slate-200 pt-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {copy.paceZonesTitle}
                  </span>
                  {profile.surface === "altitude" && (
                    <span className="rounded-full bg-[#FF6B00] px-2 py-0.5 text-[10px] font-bold text-white">
                      {copy.altitudeSlowdownTag}
                    </span>
                  )}
                  {profile.surface === "trail" && (
                    <span className="rounded-full bg-[#0A2463]/10 px-2 py-0.5 text-[10px] font-bold text-[#0A2463]">
                      {copy.trailAdjustmentTag}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    {
                      label: lang === "tr" ? "Kolay / Uzun" : "Easy / Long",
                      val: paces.easy.targetRange,
                      accent: false,
                    },
                    {
                      label: lang === "tr" ? "Tempo" : "Tempo",
                      val: paces.tempo.targetRange,
                      accent: false,
                    },
                    {
                      label: lang === "tr" ? "İnterval" : "Interval",
                      val: paces.interval.targetRange,
                      accent: false,
                    },
                    {
                      label: copy.climbPaceLabel,
                      val: paces.uphillClimb.targetRange,
                      accent: true,
                    },
                    {
                      label: copy.descentPaceLabel,
                      val: paces.downhillTech.targetRange,
                      accent: true,
                    },
                    {
                      label: copy.estimatedFinishLabel,
                      val: paces.estimatedFinishFormatted,
                      isTime: true,
                      accent: true,
                    },
                  ].map((z) => (
                    <div
                      key={z.label}
                      className={`rounded-xl border px-3 py-2 transition-all ${
                        z.accent
                          ? "border-orange-200 bg-orange-50/70"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="text-[10px] font-semibold text-slate-500">
                        {z.label}
                      </div>
                      <div className="font-display text-xs font-extrabold text-[#0A2463] tabular-nums">
                        {z.val}{" "}
                        {!z.isTime && (
                          <span className="font-sans text-[10px] font-medium text-slate-400">
                            {copy.paceUnit}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Hafta Düzeni */}
        {wizardStep === 4 && (
          <div key="step-4" className="animate-peyk-step space-y-5">
            {/* Weeks to Race Big Cards */}
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Calendar className="h-3.5 w-3.5 text-[#FF6B00]" />
                {copy.weeksLabel}
              </label>
              <div className="grid grid-cols-3 gap-3">
                {WEEKS_OPTIONS.map((w) => {
                  const active = profile.weeks === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      data-testid={`weeks-${w}`}
                      onClick={() => update("weeks", w)}
                      className={`rounded-2xl border-2 py-4 text-center transition-all cursor-pointer ${
                        active
                          ? "border-[#FF6B00] bg-[#0A2463] text-white shadow-sm"
                          : "border-slate-200 bg-white text-slate-800 hover:border-[#0A2463]/40"
                      }`}
                    >
                      <div className="font-display text-xl font-extrabold">{w}</div>
                      <div
                        className={`text-xs font-semibold ${
                          active ? "text-[#FF6B00]" : "text-slate-500"
                        }`}
                      >
                        {copy.weekUnit}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Training Days / Week Big Cards */}
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Activity className="h-3.5 w-3.5 text-[#FF6B00]" />
                {copy.daysPerWeekLabel}
              </label>
              <div className="grid grid-cols-4 gap-2.5">
                {DAYS_OPTIONS.map((d) => {
                  const active = profile.daysPerWeek === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      data-testid={`days-${d}`}
                      onClick={() => update("daysPerWeek", d)}
                      className={`rounded-2xl border-2 py-3.5 text-center transition-all cursor-pointer ${
                        active
                          ? "border-[#FF6B00] bg-[#FF6B00] text-white shadow-sm"
                          : "border-slate-200 bg-white text-slate-800 hover:border-[#0A2463]/40"
                      }`}
                    >
                      <div className="font-display text-lg font-extrabold">{d}</div>
                      <div
                        className={`text-[11px] font-semibold ${
                          active ? "text-white/90" : "text-slate-500"
                        }`}
                      >
                        {copy.dayUnit}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Long Run Day Big Cards */}
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                {copy.longRunDayLabel}
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    {
                      id: "Sat",
                      label: lang === "tr" ? "Cumartesi" : "Saturday",
                      subTr: "Pazar toparlanma veya back-to-back",
                      subEn: "Sunday recovery or back-to-back",
                    },
                    {
                      id: "Sun",
                      label: lang === "tr" ? "Pazar" : "Sunday",
                      subTr: "Klasik hafta sonu uzun koşusu",
                      subEn: "Classic weekend long run",
                    },
                  ] as { id: LongRunDay; label: string; subTr: string; subEn: string }[]
                ).map((day) => {
                  const active = profile.longRunDay === day.id;
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => update("longRunDay", day.id)}
                      className={`rounded-2xl border-2 p-3.5 text-left transition-all cursor-pointer ${
                        active
                          ? "border-[#0A2463] bg-[#0A2463] text-white shadow-sm"
                          : "border-slate-200 bg-white text-slate-800 hover:border-[#0A2463]/40"
                      }`}
                    >
                      <div className="font-display text-sm font-extrabold">
                        {day.label}
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] ${
                          active ? "text-blue-200" : "text-slate-500"
                        }`}
                      >
                        {lang === "tr" ? day.subTr : day.subEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Wizard Navigation Footer */}
        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={wizardStep <= 1}
            onClick={() => onStepChange(Math.max(1, wizardStep - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-[#0A2463] transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            {copy.wizardPrev}
          </button>

          {wizardStep < 4 ? (
            <button
              type="button"
              data-testid="wizard-next-btn"
              onClick={() => onStepChange(Math.min(4, wizardStep + 1))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6B00] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#e55f00] cursor-pointer"
            >
              {copy.wizardNext}
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <a
              href="#weekly-plan-section"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A2463] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0A2463]/90"
            >
              <Check className="h-4 w-4 text-[#FF6B00]" />
              {copy.wizardFinish}
            </a>
          )}
        </div>
      </div>

      {/* Right Live Preview Card (Always Visible) */}
      <aside
        data-testid="live-preview-panel"
        className="flex flex-col justify-between rounded-2xl border border-[#0A2463]/20 bg-gradient-to-b from-[#0A2463] to-[#0D2E7A] p-5 text-white shadow-md lg:col-span-4"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
              {copy.livePreviewTitle}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                engineMode === "hybrid-ai"
                  ? "bg-[#FF6B00] text-white"
                  : "bg-white/15 text-white"
              }`}
            >
              {engineMode === "hybrid-ai"
                ? copy.hybridAiBadge
                : copy.deterministicBadge}
            </span>
          </div>

          {/* Big Countdown Banner */}
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-xs">
            <div
              data-testid="preview-weeks-banner"
              className="font-display text-xl font-extrabold text-[#FF6B00]"
            >
              {copy.weeksToRaceBanner.replace("{weeks}", String(profile.weeks))}
            </div>
            <div className="mt-1 text-xs font-semibold text-white">
              {profile.gpxRoute
                ? profile.gpxRoute.routeName
                : activeRaceObj
                ? activeRaceObj.name[lang]
                : DISTANCE_LABELS[profile.distance][lang]}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="rounded-lg bg-white/15 px-2 py-0.5">
                {profile.targetDistanceKm} km
              </span>
              <span className="rounded-lg bg-[#FF6B00] px-2 py-0.5 text-white">
                +{profile.targetElevationGainM}m D+
              </span>
              {profile.surface === "altitude" && (
                <span className="rounded-lg bg-amber-400/20 px-2 py-0.5 text-amber-200">
                  2.000m+
                </span>
              )}
            </div>
          </div>

          {/* Derived Athlete Level */}
          <div className="rounded-xl border border-white/10 bg-white/8 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-blue-200">
                {copy.estimatedLevelLabel}
              </span>
              <span
                data-testid="preview-derived-level"
                className="rounded-full bg-[#FF6B00] px-2.5 py-0.5 text-[11px] font-extrabold text-white"
              >
                {derivedLevel.label[lang]}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-blue-100/90">
              {derivedLevel.reason[lang]}
            </p>
          </div>

          {/* Estimated Finish Time + Uphill / Downhill Pace */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="col-span-2 rounded-xl border border-white/15 bg-white/10 p-3.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-200">
                  <Clock className="h-3.5 w-3.5 text-[#FF6B00]" />
                  {copy.estimatedFinishLabel}
                </span>
                <span
                  data-testid="preview-est-finish"
                  className="font-display text-xl font-extrabold text-white tabular-nums"
                >
                  {paces.estimatedFinishFormatted}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/8 p-3">
              <div className="text-[10px] font-semibold text-blue-200">
                {copy.climbPaceLabel}
              </div>
              <div className="mt-0.5 font-display text-sm font-extrabold text-[#FF6B00] tabular-nums">
                {paces.uphillClimb.targetRange}
              </div>
              <div className="text-[10px] text-blue-200/80">{copy.paceUnit}</div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/8 p-3">
              <div className="text-[10px] font-semibold text-blue-200">
                {copy.descentPaceLabel}
              </div>
              <div className="mt-0.5 font-display text-sm font-extrabold text-emerald-300 tabular-nums">
                {paces.downhillTech.targetRange}
              </div>
              <div className="text-[10px] text-blue-200/80">{copy.paceUnit}</div>
            </div>
          </div>

          {/* Total Plan Volume & D+ */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-white/10 pt-3 text-xs">
            <div>
              <div className="text-[10px] text-blue-200">{copy.statsTotalKm}</div>
              <div className="font-display text-base font-extrabold text-white tabular-nums">
                {totalPlanKm} km
              </div>
            </div>
            <div>
              <div className="text-[10px] text-blue-200">{copy.statsTotalElev}</div>
              <div
                data-testid="preview-total-elev"
                className="flex items-center gap-1 font-display text-base font-extrabold text-[#FF6B00] tabular-nums"
              >
                <TrendingUp className="h-3.5 w-3.5" />+{totalPlanElevationM}m
              </div>
            </div>
          </div>
        </div>

        {/* Optional AI Gap Fill Button */}
        {onAiAdapt && (
          <button
            type="button"
            onClick={onAiAdapt}
            disabled={aiLoading}
            className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#FF6B00] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#e55f00] disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            {aiLoading ? copy.aiEnhancing : copy.aiEnhanceBtn}
          </button>
        )}
      </aside>
    </section>
  );
}

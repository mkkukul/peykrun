"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  ImageDown,
  Link2,
  MessageCircle,
  Mountain,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Header } from "@/components/Header";
import { TodayHeroCard } from "@/components/TodayHeroCard";
import { IntakeForm } from "@/components/IntakeForm";
import { PaceZoneBar } from "@/components/PaceZoneBar";
import { WeeklyVolumeChart } from "@/components/WeeklyVolumeChart";
import { WhyThisWeekBox } from "@/components/WhyThisWeekBox";
import { WorkoutCard } from "@/components/WorkoutCard";
import { MissedWorkoutModal } from "@/components/MissedWorkoutModal";
import { NutritionGearChecklist } from "@/components/NutritionGearChecklist";
import { StravaPanel } from "@/components/StravaPanel";
import { PrintPlanView } from "@/components/PrintPlanView";
import { ActiveToolTab, ToolsModal } from "@/components/ToolsModal";
import { VideoGuideModal } from "@/components/VideoGuideModal";
import { WorkoutLogModal } from "@/components/WorkoutLogModal";
import { LogbookComparisonPanel } from "@/components/LogbookComparisonPanel";
import { MissedSessionBanner } from "@/components/MissedSessionBanner";
import {
  applyStravaAdaptationToPlan,
  generateDeterministicPlan,
} from "@/lib/planEngine";
import { applyLogbookAdaptationToPlan } from "@/lib/logbookEngine";
import { downloadPlanIcs } from "@/lib/icsExport";
import {
  buildShareablePlanUrl,
  buildWhatsAppWeekUrl,
  decodeProfileFromShareParam,
  getMondayOfWeek,
} from "@/lib/shareUtils";
import { downloadWeeklySocialPng } from "@/lib/socialCardCanvas";
import { SessionVideoGuide } from "@/lib/videoGuides";
import { DAY_LABELS, t } from "@/lib/i18n";
import {
  AthleteProfile,
  BilingualText,
  DailyWorkout,
  DayOfWeek,
  Lang,
  StravaAdaptationResult,
  WorkoutLogEntry,
} from "@/lib/types";

const DEFAULT_PROFILE: AthleteProfile = {
  distance: "50k-80k",
  weeks: 16,
  racePreset: "kapadokya-64",
  targetDistanceKm: 64,
  targetElevationGainM: 2030,
  maxCourseAltitudeM: 1480,
  experience: "intermediate",
  pastRaces: [],
  gpxRoute: null,
  currentVolume: "40-60",
  tenKMinutes: 50,
  tenKSeconds: 3000,
  daysPerWeek: 6,
  surface: "trail",
  ageGroup: "30-39",
  sensitiveArea: "none",
  longRunDay: "Sun",
};

const STORAGE_KEY = "peykrun_state_v2";
const PLAN_SNAPSHOT_KEY = "peykrun_plan_snapshot_v2";

function getTodayDayOfWeek(): DayOfWeek {
  const map: DayOfWeek[] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return map[new Date().getDay()];
}

function computeCurrentWeekNumber(planStartIso: string, maxWeeks: number): number {
  const start = getMondayOfWeek(new Date(planStartIso)).getTime();
  const now = Date.now();
  const elapsedDays = Math.floor((now - start) / 86400000);
  const wk = Math.floor(elapsedDays / 7) + 1;
  return Math.max(1, Math.min(maxWeeks, wk));
}

export default function PeykrunHomePage() {
  const [lang, setLang] = useState<Lang>("tr");
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [profile, setProfile] = useState<AthleteProfile>(DEFAULT_PROFILE);
  const [planStartIso, setPlanStartIso] = useState<string>(() =>
    getMondayOfWeek(new Date()).toISOString()
  );
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [selectedWeek, setSelectedWeek] = useState<number>(1);
  const [mobileDayFocus, setMobileDayFocus] = useState<DayOfWeek>(() =>
    getTodayDayOfWeek()
  );
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
  const [missedIds, setMissedIds] = useState<Record<string, boolean>>({});
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [workoutLogs, setWorkoutLogs] = useState<Record<string, WorkoutLogEntry>>({});
  const [logModalWorkout, setLogModalWorkout] = useState<DailyWorkout | null>(null);
  const [missedModalWorkout, setMissedModalWorkout] = useState<DailyWorkout | null>(
    null
  );
  const [activeTool, setActiveTool] = useState<ActiveToolTab>(null);
  const [activeVideo, setActiveVideo] = useState<SessionVideoGuide | null>(null);
  const [stravaAdaptation, setStravaAdaptation] =
    useState<StravaAdaptationResult | null>(null);
  const [aiNotes, setAiNotes] = useState<BilingualText[] | null>(null);
  const [aiStatusMsg, setAiStatusMsg] = useState<BilingualText | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [pngExporting, setPngExporting] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const touchStartX = useRef<number | null>(null);

  // Hydrate persisted state + optional shareable URL (?p=...) + auto-focus current active week
  useEffect(() => {
    try {
      let loadedProfile = DEFAULT_PROFILE;
      let loadedStart = getMondayOfWeek(new Date()).toISOString();

      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.lang === "tr" || parsed.lang === "en") setLang(parsed.lang);
        if (typeof parsed.darkMode === "boolean") setDarkMode(parsed.darkMode);
        if (typeof parsed.planStartIso === "string") loadedStart = parsed.planStartIso;
        if (parsed.profile) {
          loadedProfile = {
            ...DEFAULT_PROFILE,
            ...parsed.profile,
            pastRaces: Array.isArray(parsed.profile.pastRaces)
              ? parsed.profile.pastRaces
              : [],
            tenKSeconds:
              typeof parsed.profile.tenKSeconds === "number"
                ? parsed.profile.tenKSeconds
                : (parsed.profile.tenKMinutes || 50) * 60,
          };
        }
        if (
          typeof parsed.wizardStep === "number" &&
          parsed.wizardStep >= 1 &&
          parsed.wizardStep <= 4
        ) {
          setWizardStep(parsed.wizardStep);
        }
        if (parsed.completedIds) setCompletedIds(parsed.completedIds);
        if (parsed.missedIds) setMissedIds(parsed.missedIds);
        if (parsed.checkedIds) setCheckedIds(parsed.checkedIds);
        if (parsed.workoutLogs) setWorkoutLogs(parsed.workoutLogs);
        if (parsed.stravaAdaptation) setStravaAdaptation(parsed.stravaAdaptation);
        if (Array.isArray(parsed.aiNotes)) setAiNotes(parsed.aiNotes);
      }

      // Override profile if opened via a shared URL (?p=...)
      const urlParams = new URLSearchParams(window.location.search);
      const sharedParam = urlParams.get("p");
      if (sharedParam) {
        const decoded = decodeProfileFromShareParam(sharedParam);
        if (decoded) {
          loadedProfile = { ...loadedProfile, ...decoded };
        }
      }

      setProfile(loadedProfile);
      setPlanStartIso(loadedStart);
      // Open directly on the current active week
      setSelectedWeek(computeCurrentWeekNumber(loadedStart, loadedProfile.weeks));
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  // Apply Dark Mode class on <html>
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  // Priority 1: Instant deterministic plan from data/rules.json
  const deterministicPlan = useMemo(
    () => generateDeterministicPlan(profile),
    [profile]
  );

  // Apply Logbook (Pain Protection + Next-Week Rules) and Strava Adaptation cleanly
  const logbookResult = useMemo(
    () => applyLogbookAdaptationToPlan(deterministicPlan, workoutLogs),
    [deterministicPlan, workoutLogs]
  );

  const activePlan = useMemo(() => {
    const adapted = applyStravaAdaptationToPlan(
      logbookResult.plan,
      stravaAdaptation,
      selectedWeek
    );
    if (aiNotes && aiNotes.length > 0) {
      return { ...adapted, engineMode: "hybrid-ai" as const, aiNotes };
    }
    return adapted;
  }, [logbookResult.plan, stravaAdaptation, selectedWeek, aiNotes]);

  // Persist ALL state + logbook + plan snapshot in localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          lang,
          darkMode,
          planStartIso,
          profile,
          wizardStep,
          selectedWeek,
          completedIds,
          missedIds,
          checkedIds,
          workoutLogs,
          stravaAdaptation,
          aiNotes,
          updatedAt: new Date().toISOString(),
        })
      );
      localStorage.setItem(
        PLAN_SNAPSHOT_KEY,
        JSON.stringify({
          generatedAt: new Date().toISOString(),
          totalPlanKm: activePlan.totalPlanKm,
          totalPlanElevationM: activePlan.totalPlanElevationM,
          estimatedFinish: activePlan.paces.estimatedFinishFormatted,
          derivedLevel: activePlan.derivedLevel,
          weeks: activePlan.weeks,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    hydrated,
    lang,
    darkMode,
    planStartIso,
    profile,
    wizardStep,
    selectedWeek,
    completedIds,
    missedIds,
    checkedIds,
    workoutLogs,
    stravaAdaptation,
    aiNotes,
    activePlan,
  ]);

  // Keep selectedWeek within bounds when weeks option changes
  useEffect(() => {
    if (selectedWeek > profile.weeks) {
      setSelectedWeek(profile.weeks);
    }
  }, [profile.weeks, selectedWeek]);

  // Auto-sync if redirected back from Strava OAuth callback
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("strava_status") === "connected") {
      const plannedKm =
        deterministicPlan.weeks[selectedWeek - 1]?.totalKm ?? 48;
      fetch("/api/strava/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "oauth", plannedWeeklyKm: plannedKm }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.ok && data.adaptation) {
            setStravaAdaptation(data.adaptation);
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const copy = t(lang);
  const currentWeek =
    activePlan.weeks.find((w) => w.weekNumber === selectedWeek) ??
    activePlan.weeks[0];

  const activeCalendarWeekNum = computeCurrentWeekNumber(
    planStartIso,
    activePlan.weeks.length
  );
  const activeCalendarWeek =
    activePlan.weeks.find((w) => w.weekNumber === activeCalendarWeekNum) ??
    activePlan.weeks[0];
  const todayDow = getTodayDayOfWeek();
  const todayWorkout =
    activeCalendarWeek.days.find((d) => d.day === todayDow) ??
    activeCalendarWeek.days[0];

  // Unlogged past sessions in the current week for non-Strava users
  const unloggedPastSessions = useMemo(() => {
    if (stravaAdaptation) return [];
    const dayOrder: DayOfWeek[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const todayIdx = dayOrder.indexOf(todayDow);
    return activeCalendarWeek.days.filter((d) => {
      if (d.type === "rest") return false;
      const idx = dayOrder.indexOf(d.day);
      const isPastDay = idx < todayIdx;
      const isLoggedOrDone = Boolean(completedIds[d.id] || workoutLogs[d.id]);
      const isMarkedMissed = Boolean(missedIds[d.id]);
      return isPastDay && !isLoggedOrDone && !isMarkedMissed;
    });
  }, [stravaAdaptation, activeCalendarWeek.days, todayDow, completedIds, workoutLogs, missedIds]);

  const shareUrl = useMemo(
    () => (hydrated ? buildShareablePlanUrl(profile) : "https://peykrun.com"),
    [hydrated, profile]
  );

  const whatsappWeekUrl = useMemo(
    () => buildWhatsAppWeekUrl(activePlan, currentWeek, lang, shareUrl),
    [activePlan, currentWeek, lang, shareUrl]
  );

  const totalRunnableWorkouts = useMemo(
    () =>
      activePlan.weeks.reduce(
        (acc, w) => acc + w.days.filter((d) => d.type !== "rest").length,
        0
      ),
    [activePlan.weeks]
  );

  const completedCount = useMemo(
    () =>
      activePlan.weeks.reduce(
        (acc, w) =>
          acc +
          w.days.filter((d) => d.type !== "rest" && completedIds[d.id]).length,
        0
      ),
    [activePlan.weeks, completedIds]
  );

  const missedCount = useMemo(
    () =>
      activePlan.weeks.reduce(
        (acc, w) =>
          acc + w.days.filter((d) => d.type !== "rest" && missedIds[d.id]).length,
        0
      ),
    [activePlan.weeks, missedIds]
  );

  const handleProfileChange = (next: AthleteProfile) => {
    setProfile(next);
    setAiNotes(null);
    setAiStatusMsg(null);
  };

  const handleToggleComplete = (id: string) => {
    setCompletedIds((prev) => {
      const nextVal = !prev[id];
      if (nextVal) {
        setMissedIds((m) => {
          const copyM = { ...m };
          delete copyM[id];
          return copyM;
        });
      }
      return { ...prev, [id]: nextVal };
    });
  };

  const handleMarkMissed = (workout: DailyWorkout) => {
    setMissedIds((prev) => ({ ...prev, [workout.id]: true }));
    setCompletedIds((prev) => {
      const copyC = { ...prev };
      delete copyC[workout.id];
      return copyC;
    });
    setMissedModalWorkout(workout);
  };

  const handleToggleChecklist = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2200);
    } catch {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2200);
    }
  };

  const handleExportSocialPng = async (format: "story" | "post") => {
    setPngExporting(true);
    try {
      await downloadWeeklySocialPng(activePlan, currentWeek, lang, format);
    } finally {
      setPngExporting(false);
    }
  };

  const handleAiAdapt = async () => {
    setAiLoading(true);
    setAiStatusMsg(null);
    try {
      const res = await fetch("/api/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, useAiGapFill: true }),
      });
      const data = await res.json();
      if (data?.plan?.aiNotes && data.plan.aiNotes.length > 0) {
        setAiNotes(data.plan.aiNotes);
        setAiStatusMsg({
          tr: "Özel uyarlama notları Peykrun hibrit motoru ile eklendi.",
          en: "Custom adaptation notes added via the Peykrun hybrid engine.",
        });
      } else {
        setAiNotes(null);
        setAiStatusMsg({
          tr: "Planın Peykrun deterministik kural motoru ile %100 eksiksiz hesaplandı (GEMINI_API_KEY tanımlı olmadığında veya birebir kural tablosu mevcut olduğunda sistem deterministik modda sorunsuz çalışır).",
          en: "Your plan is 100% computed by the deterministic Peykrun rule engine (runs seamlessly without GEMINI_API_KEY or whenever exact rule tables apply).",
        });
      }
    } catch {
      setAiStatusMsg({
        tr: "Deterministik Peykrun kural motoru aktif — tüm plan eksiksiz hazır.",
        en: "Deterministic Peykrun rule engine active — your full plan is ready.",
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveWorkoutLog = (entry: WorkoutLogEntry) => {
    setWorkoutLogs((prev) => ({ ...prev, [entry.workoutId]: entry }));
    setCompletedIds((prev) => ({ ...prev, [entry.workoutId]: true }));
    setMissedIds((prev) => {
      const copyM = { ...prev };
      delete copyM[entry.workoutId];
      return copyM;
    });
  };

  const handleDeleteWorkoutLog = (workoutId: string) => {
    setWorkoutLogs((prev) => {
      const copyL = { ...prev };
      delete copyL[workoutId];
      return copyL;
    });
    setCompletedIds((prev) => {
      const copyC = { ...prev };
      delete copyC[workoutId];
      return copyC;
    });
  };

  const handleResetProgress = () => {
    setCompletedIds({});
    setMissedIds({});
    setCheckedIds({});
    setWorkoutLogs({});
  };

  // Mobile horizontal touch swipe between weeks
  const handleWeekTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleWeekTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 55) return;
    if (delta < 0) {
      setSelectedWeek((w) => Math.min(activePlan.weeks.length, w + 1));
    } else {
      setSelectedWeek((w) => Math.max(1, w - 1));
    }
  };

  const isUltraProfile =
    profile.distance === "50k-80k" || profile.distance === "100k-160k";

  return (
    <div className="min-h-screen bg-[#F8FAFC] transition-colors duration-200 dark:bg-slate-950">
      <Header
        lang={lang}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onToggleLang={() => setLang((prev) => (prev === "tr" ? "en" : "tr"))}
        onDownloadIcs={() => downloadPlanIcs(activePlan, lang)}
        onPrintPdf={() => window.print()}
        onOpenTool={setActiveTool}
      />

      {/* Main Interactive App (Hidden in Print) */}
      <main className="no-print mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0A2463] via-[#0E3184] to-[#0A2463] p-6 text-white shadow-lg sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#FF6B00]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-sky-400/10 blur-3xl" />

          <div className="relative grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-bold text-[#FF6B00] backdrop-blur-xs">
                <Sparkles className="h-3.5 w-3.5" />
                {copy.heroBadge}
              </span>
              <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl">
                {copy.heroTitle}
              </h1>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-blue-100/90">
                {copy.heroDesc}
              </p>
            </div>

            {/* Live KPI Strip */}
            <div className="grid grid-cols-2 gap-3 lg:col-span-5">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
                <div className="text-[11px] font-semibold text-blue-100/80">
                  {copy.statsTotalKm}
                </div>
                <div
                  data-testid="stat-total-km"
                  className="mt-1 font-display text-xl font-extrabold text-white tabular-nums"
                >
                  {activePlan.totalPlanKm}{" "}
                  <span className="text-xs font-semibold text-[#FF6B00]">km</span>
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
                <div className="text-[11px] font-semibold text-blue-100/80">
                  {copy.statsTotalElev}
                </div>
                <div
                  data-testid="stat-total-elev"
                  className="mt-1 font-display text-xl font-extrabold text-white tabular-nums"
                >
                  +{activePlan.totalPlanElevationM}{" "}
                  <span className="text-xs font-semibold text-[#FF6B00]">m D+</span>
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
                <div className="text-[11px] font-semibold text-blue-100/80">
                  {copy.estimatedFinishLabel}
                </div>
                <div
                  data-testid="stat-est-finish"
                  className="mt-1 flex items-center gap-1.5 font-display text-xl font-extrabold text-[#FF6B00] tabular-nums"
                >
                  <Clock className="h-4 w-4 text-white/80" />
                  {activePlan.paces.estimatedFinishFormatted}
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
                <div className="text-[11px] font-semibold text-blue-100/80">
                  {copy.statsCompleted} / {copy.statsMissed}
                </div>
                <div className="mt-1 flex items-baseline justify-between font-display text-lg font-extrabold tabular-nums">
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    {completedCount}/{totalRunnableWorkouts}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm text-amber-300">
                      ({missedCount})
                    </span>
                    {(completedCount > 0 || missedCount > 0) && (
                      <button
                        type="button"
                        onClick={handleResetProgress}
                        title={copy.resetProgress}
                        className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Missed / Unlogged Session Reminder Banner (for non-Strava users) */}
        <MissedSessionBanner
          lang={lang}
          unloggedSessions={unloggedPastSessions}
          onLogSession={setLogModalWorkout}
          onMarkMissedClean={handleMarkMissed}
        />

        {/* Featured Today's Workout + Race Countdown Timer */}
        <TodayHeroCard
          lang={lang}
          plan={activePlan}
          todayWorkout={todayWorkout}
          currentWeekNumber={activeCalendarWeekNum}
          planStartIso={planStartIso}
          shareUrl={shareUrl}
          isCompleted={Boolean(completedIds[todayWorkout.id])}
          isMissed={Boolean(missedIds[todayWorkout.id])}
          onToggleComplete={handleToggleComplete}
          onMarkMissed={handleMarkMissed}
          onOpenVideo={setActiveVideo}
        />

        {/* 4-Step Wizard + Live Preview Panel */}
        <IntakeForm
          lang={lang}
          profile={profile}
          derivedLevel={activePlan.derivedLevel}
          paces={activePlan.paces}
          totalPlanKm={activePlan.totalPlanKm}
          totalPlanElevationM={activePlan.totalPlanElevationM}
          wizardStep={wizardStep}
          onStepChange={setWizardStep}
          onChange={handleProfileChange}
          onAiAdapt={handleAiAdapt}
          aiLoading={aiLoading}
          engineMode={activePlan.engineMode}
        />

        {/* Color-Coded Pace Zone Bar (Sohbet, Tempo, Eşik, Yokuş) */}
        <PaceZoneBar
          lang={lang}
          paces={activePlan.paces}
          surface={profile.surface}
        />

        {/* Personalized Alerts & Optional AI Status */}
        {(activePlan.alerts.length > 0 || aiStatusMsg || (aiNotes && aiNotes.length > 0)) && (
          <section className="space-y-2.5">
            {aiStatusMsg && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#0A2463]/20 bg-[#0A2463]/5 px-4 py-3 text-xs font-medium text-[#0A2463] dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-200">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B00]" />
                <span>{aiStatusMsg[lang]}</span>
              </div>
            )}

            {aiNotes && aiNotes.length > 0 && (
              <div className="rounded-2xl border border-[#FF6B00]/30 bg-orange-50/70 p-4 dark:border-orange-900 dark:bg-orange-950/40">
                <h3 className="mb-2 flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#FF6B00]">
                  <Sparkles className="h-4 w-4" />
                  {copy.hybridAiBadge}
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-800 dark:text-slate-200">
                  {aiNotes.map((note, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="font-bold text-[#FF6B00]">•</span>
                      <span>{note[lang]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activePlan.alerts.length > 0 && (
              <div className="rounded-2xl border border-amber-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <h3 className="mb-2.5 flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#0A2463] dark:text-white">
                  <AlertCircle className="h-4 w-4 text-[#FF6B00]" />
                  {copy.alertsTitle}
                </h3>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {activePlan.alerts.map((alert, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-orange-100 bg-orange-50/50 px-3 py-2.5 text-xs leading-relaxed text-slate-700 dark:border-orange-900/50 dark:bg-orange-950/30 dark:text-slate-200"
                    >
                      {alert[lang]}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Dual KM + D+ Clickable Weekly Chart */}
        <div id="weekly-plan-section">
          <WeeklyVolumeChart
            lang={lang}
            weeks={activePlan.weeks}
            peakWeekKm={activePlan.peakWeekKm}
            selectedWeek={selectedWeek}
            onSelectWeek={setSelectedWeek}
            completedIds={completedIds}
          />
        </div>

        {/* Selected Week Header, Share/PNG Bar, "Neden Böyle?" & Swipeable Day-by-Day Cards */}
        {currentWeek && (
          <section
            onTouchStart={handleWeekTouchStart}
            onTouchEnd={handleWeekTouchEnd}
            className="space-y-4"
          >
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      data-testid="selected-week-heading"
                      className="font-display text-xl font-extrabold text-[#0A2463] dark:text-white"
                    >
                      {copy.weekPrefix} {currentWeek.weekNumber}
                    </h2>
                    <span className="rounded-lg bg-[#FF6B00] px-2.5 py-0.5 font-display text-sm font-extrabold text-white tabular-nums">
                      {currentWeek.totalKm} km
                    </span>
                    {currentWeek.targetElevationGainM > 0 && (
                      <span
                        data-testid="selected-week-dplus"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0A2463] px-2.5 py-0.5 font-display text-sm font-extrabold text-white tabular-nums"
                      >
                        <Mountain className="h-3.5 w-3.5 text-[#FF6B00]" />+
                        {currentWeek.targetElevationGainM}m D+
                      </span>
                    )}
                    {currentWeek.isPeak && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0A2463] px-2.5 py-0.5 text-[11px] font-bold text-white">
                        <Flame className="h-3 w-3 text-[#FF6B00]" />
                        {copy.peakBadge}
                      </span>
                    )}
                    {currentWeek.isTaper && (
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                        {copy.taperBadge}
                      </span>
                    )}
                    {currentWeek.isRaceWeek && (
                      <span className="rounded-full bg-[#FF6B00]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FF6B00]">
                        {copy.raceWeekBadge}
                      </span>
                    )}
                    {currentWeek.isHillBlockWeek && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                        <Mountain className="h-3 w-3" />
                        {copy.hillBlockBadge} ({currentWeek.hillBlockIndex}/5)
                      </span>
                    )}
                    {stravaAdaptation && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-[#FF6B00]">
                        <TrendingUp className="h-3 w-3" />
                        {copy.stravaAdjustedBadge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {currentWeek.phaseLabel[lang]} — {currentWeek.weekFocus[lang]}
                  </p>
                </div>

                {/* Week Prev/Next Navigation */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={selectedWeek <= 1}
                    onClick={() => setSelectedWeek((w) => Math.max(1, w - 1))}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#0A2463] transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    {lang === "tr" ? "Önceki" : "Prev"}
                  </button>
                  <button
                    type="button"
                    disabled={selectedWeek >= activePlan.weeks.length}
                    onClick={() =>
                      setSelectedWeek((w) => Math.min(activePlan.weeks.length, w + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#0A2463] transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
                  >
                    {lang === "tr" ? "Sonraki" : "Next"}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Share (WhatsApp + Shareable Link) & Social PNG Canvas Export Row */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={whatsappWeekUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="whatsapp-week-btn"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-600 hover:text-white dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    {lang === "tr" ? "Haftayı WhatsApp'la Gönder" : "Share Week on WhatsApp"}
                  </a>

                  <button
                    type="button"
                    data-testid="copy-share-url-btn"
                    onClick={handleCopyShareLink}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#0A2463] transition hover:border-[#FF6B00] dark:border-slate-700 dark:bg-slate-800 dark:text-blue-200 cursor-pointer"
                  >
                    {linkCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        {lang === "tr" ? "Bağlantı Kopyalandı" : "Link Copied"}
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5 text-[#FF6B00]" />
                        {lang === "tr" ? "Paylaşım Linki" : "Shareable URL"}
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="download-story-png"
                    disabled={pngExporting}
                    onClick={() => handleExportSocialPng("story")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0A2463] to-[#FF6B00] px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:opacity-95 disabled:opacity-50 cursor-pointer"
                  >
                    <ImageDown className="h-3.5 w-3.5" />
                    {lang === "tr" ? "Instagram Story PNG" : "IG Story PNG"}
                  </button>
                  <button
                    type="button"
                    data-testid="download-post-png"
                    disabled={pngExporting}
                    onClick={() => handleExportSocialPng("post")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF6B00]/40 bg-orange-50 px-3 py-1.5 text-xs font-bold text-[#FF6B00] transition hover:bg-[#FF6B00] hover:text-white disabled:opacity-50 dark:bg-orange-950/50 cursor-pointer"
                  >
                    <ImageDown className="h-3.5 w-3.5" />
                    {lang === "tr" ? "Post PNG (1:1)" : "Post PNG (1:1)"}
                  </button>
                </div>
              </div>
            </div>

            {/* "Neden Böyle?" Collapsible Rule Explainer */}
            <WhyThisWeekBox
              lang={lang}
              week={currentWeek}
              surface={profile.surface}
            />

            {/* Mobile Day Selector Strip + Swipe Hint */}
            <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 md:hidden">
              {currentWeek.days.map((d) => {
                const isActive = mobileDayFocus === d.day;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setMobileDayFocus(d.day)}
                    className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? "bg-[#FF6B00] text-white"
                        : "border border-slate-200 bg-white text-[#0A2463] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    }`}
                  >
                    {DAY_LABELS[d.day][lang === "tr" ? "shortTr" : "shortEn"]}
                  </button>
                );
              })}
            </div>

            {/* Mobile Single-Day Focused Card */}
            <div className="md:hidden">
              {currentWeek.days
                .filter((d) => d.day === mobileDayFocus)
                .map((workout) => (
                  <WorkoutCard
                    key={workout.id}
                    lang={lang}
                    workout={workout}
                    planStartIso={planStartIso}
                    isCompleted={Boolean(completedIds[workout.id])}
                    isMissed={Boolean(missedIds[workout.id])}
                    isAltitude={profile.surface === "altitude"}
                    logEntry={workoutLogs[workout.id]}
                    onToggleComplete={handleToggleComplete}
                    onMarkMissed={handleMarkMissed}
                    onOpenLogbook={setLogModalWorkout}
                    onOpenVideo={setActiveVideo}
                  />
                ))}
              <p className="mt-2 text-center text-[11px] text-slate-400">
                {lang === "tr"
                  ? "← Haftalar arasında geçmek için sağa/sola kaydır →"
                  : "← Swipe left/right to switch weeks →"}
              </p>
            </div>

            {/* Desktop / Tablet 7-Day Grid */}
            <div className="hidden grid-cols-1 gap-4 md:grid md:grid-cols-2 xl:grid-cols-4">
              {currentWeek.days.map((workout) => (
                <WorkoutCard
                  key={workout.id}
                  lang={lang}
                  workout={workout}
                  planStartIso={planStartIso}
                  isCompleted={Boolean(completedIds[workout.id])}
                  isMissed={Boolean(missedIds[workout.id])}
                  isAltitude={profile.surface === "altitude"}
                  logEntry={workoutLogs[workout.id]}
                  onToggleComplete={handleToggleComplete}
                  onMarkMissed={handleMarkMissed}
                  onOpenLogbook={setLogModalWorkout}
                  onOpenVideo={setActiveVideo}
                />
              ))}
            </div>
          </section>
        )}

        {/* Digital Logbook: Planned vs Actual Chart, Watch .GPX/.FIT Upload, Excel & PDF Export */}
        <LogbookComparisonPanel
          lang={lang}
          plan={activePlan}
          basePlan={deterministicPlan}
          logs={workoutLogs}
          selectedWeek={selectedWeek}
          adaptations={logbookResult.adaptations}
          painActiveWeeks={logbookResult.painActiveWeeks}
          onSelectWeek={setSelectedWeek}
          onQuickSaveWatchLog={handleSaveWorkoutLog}
          onPrintLogbook={() => window.print()}
        />

        {/* Strava OAuth2 + CSV + Preset Scenario Load Adaptation */}
        <StravaPanel
          lang={lang}
          plannedWeeklyKm={
            deterministicPlan.weeks[selectedWeek - 1]?.totalKm ?? 48
          }
          targetWeekNumber={selectedWeek}
          adaptation={stravaAdaptation}
          onApplyAdaptation={setStravaAdaptation}
        />

        {/* Searchable Nutrition, Hydration, Equipment & Drills Library */}
        <NutritionGearChecklist
          lang={lang}
          sections={activePlan.checklists}
          checkedIds={checkedIds}
          onToggleItem={handleToggleChecklist}
        />
      </main>

      {/* Footer */}
      <footer className="no-print mt-12 border-t border-slate-200 bg-white py-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-slate-500 dark:text-slate-400 sm:px-6 lg:px-8">
          <span className="font-semibold text-[#0A2463] dark:text-white">
            {copy.footerCopy}
          </span>
          <span>peykrun.com • PWA Offline Ready</span>
        </div>
      </footer>

      {/* Missed Workout Non-Stacking Warning Modal */}
      <MissedWorkoutModal
        lang={lang}
        workout={missedModalWorkout}
        onClose={() => setMissedModalWorkout(null)}
      />

      {/* Standalone Pace Calculator & Hour-by-Hour Race Nutrition Tools Modal */}
      <ToolsModal
        lang={lang}
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        initialDistanceKm={profile.targetDistanceKm}
        initialElevM={profile.targetElevationGainM}
        initialTenKSeconds={profile.tenKSeconds || profile.tenKMinutes * 60}
        estimatedFinishHours={activePlan.paces.estimatedFinishHours}
        isUltra={isUltraProfile}
      />

      {/* Session Training Video Modal */}
      <VideoGuideModal
        lang={lang}
        video={activeVideo}
        onClose={() => setActiveVideo(null)}
      />

      {/* Digital Training Logbook Modal (with Watch .GPX/.FIT Reader & Pain Protection) */}
      <WorkoutLogModal
        lang={lang}
        workout={logModalWorkout}
        existingLog={logModalWorkout ? workoutLogs[logModalWorkout.id] : null}
        onClose={() => setLogModalWorkout(null)}
        onSave={handleSaveWorkoutLog}
        onDelete={handleDeleteWorkoutLog}
      />

      {/* A4 Print / PDF Dedicated Layout (includes Logbook table) */}
      <PrintPlanView lang={lang} plan={activePlan} logs={workoutLogs} />
    </div>
  );
}

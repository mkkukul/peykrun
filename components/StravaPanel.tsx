"use client";

import { useRef, useState } from "react";
import {
  Activity,
  Upload,
  Link2,
  Zap,
  RotateCcw,
  Download,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Lang, StravaAdaptationResult, StravaScenarioId } from "@/lib/types";
import { t } from "@/lib/i18n";

interface StravaPanelProps {
  lang: Lang;
  plannedWeeklyKm: number;
  targetWeekNumber: number;
  adaptation: StravaAdaptationResult | null;
  onApplyAdaptation: (res: StravaAdaptationResult | null) => void;
}

const SAMPLE_CSV = `Activity Date,Activity Name,Activity Type,Distance,Moving Time,Elevation Gain,Average Heart Rate
${new Date(Date.now() - 1 * 86400000).toISOString().slice(0, 10)},Morning Trail Long,Trail Run,26.5,10200,760,159
${new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10)},Hill Tempo Session,Run,14.2,4560,310,168
${new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10)},Easy Recovery Run,Run,12.0,4200,120,147
${new Date(Date.now() - 8 * 86400000).toISOString().slice(0, 10)},Weekend Mountain Run,Trail Run,28.0,10800,890,162
${new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10)},Interval 6x1000m,Run,13.5,4100,95,172
${new Date(Date.now() - 12 * 86400000).toISOString().slice(0, 10)},Aerobic Base,Run,11.0,3900,110,145`;

export function StravaPanel({
  lang,
  plannedWeeklyKm,
  targetWeekNumber,
  adaptation,
  onApplyAdaptation,
}: StravaPanelProps) {
  const copy = t(lang);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const runScenario = async (scenarioId: StravaScenarioId) => {
    setLoading(true);
    setInfoMessage(null);
    try {
      const res = await fetch("/api/strava/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "scenario",
          scenarioId,
          plannedWeeklyKm,
        }),
      });
      const data = await res.json();
      if (data.ok && data.adaptation) {
        onApplyAdaptation(data.adaptation);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCsvUpload = async (file: File) => {
    setLoading(true);
    setInfoMessage(null);
    try {
      const csvText = await file.text();
      const res = await fetch("/api/strava/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "csv",
          csvText,
          plannedWeeklyKm,
        }),
      });
      const data = await res.json();
      if (data.ok && data.adaptation) {
        onApplyAdaptation(data.adaptation);
      } else {
        setInfoMessage(
          data.error ||
            (lang === "tr"
              ? "CSV okunamadı; geçerli bir Strava activities.csv dosyası yükleyin."
              : "Could not parse CSV; please upload a valid Strava activities.csv file.")
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConnectOAuth = async () => {
    setLoading(true);
    setInfoMessage(null);
    try {
      const res = await fetch("/api/strava/auth?format=json");
      const data = await res.json();
      if (data.configured && data.url) {
        window.location.href = data.url;
        return;
      }
      setInfoMessage(
        lang === "tr"
          ? "Canlı Strava OAuth2 için .env.local dosyasına STRAVA_CLIENT_ID ve STRAVA_CLIENT_SECRET ekleyebilirsin. Anahtar olmadan da aşağıdaki CSV yükleme veya hazır senaryolarla tüm yüklenme motorunu anında test edebilirsin."
          : "Add STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET in .env.local for live Strava OAuth2. You can test the full adaptation engine right now via CSV upload or preset scenarios below."
      );
    } finally {
      setLoading(false);
    }
  };

  const downloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "peykrun-sample-strava-activities.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF6B00] text-white shadow-xs">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#0A2463]">
              {copy.stravaTitle}
            </h2>
            <p className="text-xs text-slate-500">{copy.stravaSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleConnectOAuth}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6B00] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#e55f00] disabled:opacity-50 cursor-pointer"
          >
            <Link2 className="h-3.5 w-3.5" />
            {copy.stravaConnectBtn}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0A2463]/20 bg-white px-3.5 py-2 text-xs font-bold text-[#0A2463] transition hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-[#FF6B00]" />
            {copy.stravaCsvBtn}
          </button>

          <button
            type="button"
            onClick={downloadSampleCsv}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            {lang === "tr" ? "Örnek CSV" : "Sample CSV"}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleCsvUpload(file);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {infoMessage && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-[#0A2463]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B00]" />
          <span>{infoMessage}</span>
        </div>
      )}

      {/* Zero-key Instant Test Scenarios */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Zap className="h-3.5 w-3.5 text-[#FF6B00]" />
            {copy.stravaScenariosTitle}
          </span>
          {adaptation && (
            <button
              type="button"
              onClick={() => onApplyAdaptation(null)}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#FF6B00] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {copy.stravaClearBtn}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(
            [
              {
                id: "overload" as StravaScenarioId,
                label: copy.scenarioOverload,
                tone: "border-orange-200 hover:border-[#FF6B00] hover:bg-orange-50/60",
              },
              {
                id: "balanced" as StravaScenarioId,
                label: copy.scenarioBalanced,
                tone: "border-emerald-200 hover:border-emerald-500 hover:bg-emerald-50/60",
              },
              {
                id: "undertrained" as StravaScenarioId,
                label: copy.scenarioUndertrained,
                tone: "border-blue-200 hover:border-[#0A2463] hover:bg-blue-50/60",
              },
            ]
          ).map((sc) => {
            const active =
              adaptation?.source === "scenario" && adaptation.scenarioId === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                data-testid={`strava-scenario-${sc.id}`}
                disabled={loading}
                onClick={() => runScenario(sc.id)}
                className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition cursor-pointer ${
                  active
                    ? "border-[#0A2463] bg-[#0A2463] text-white shadow-xs"
                    : `bg-white text-slate-800 ${sc.tone}`
                }`}
              >
                {sc.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Adaptation Result Card */}
      {adaptation && (
        <div
          data-testid="strava-adaptation-result"
          className="rounded-xl border border-[#0A2463]/20 bg-[#0A2463]/[0.03] p-4"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0A2463]">
              <CheckCircle2 className="h-4 w-4 text-[#FF6B00]" />
              {copy.stravaAppliedBanner.replace("{week}", String(targetWeekNumber))}
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                adaptation.status === "overload"
                  ? "bg-[#FF6B00] text-white"
                  : adaptation.status === "undertrained"
                  ? "bg-amber-500 text-white"
                  : "bg-emerald-600 text-white"
              }`}
            >
              {adaptation.status === "overload"
                ? lang === "tr"
                  ? "Hacim Azaltıldı"
                  : "Volume Reduced"
                : adaptation.status === "undertrained"
                ? lang === "tr"
                  ? "Güvenli Dönüş"
                  : "Safe Rebuild"
                : lang === "tr"
                ? "Hedefe Uyumlu"
                : "On Target"}
            </span>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className="text-[10px] font-semibold text-slate-500">
                {copy.stravaLast7}
              </div>
              <div className="font-display text-base font-extrabold text-[#0A2463]">
                {adaptation.last7DaysKm} km
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className="text-[10px] font-semibold text-slate-500">
                {copy.stravaLast14}
              </div>
              <div className="font-display text-base font-extrabold text-[#0A2463]">
                {adaptation.last14DaysKm} km
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className="text-[10px] font-semibold text-slate-500">
                {copy.stravaElev14}
              </div>
              <div className="font-display text-base font-extrabold text-[#0A2463]">
                +{adaptation.last14DaysElevationM} m
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className="text-[10px] font-semibold text-slate-500">
                {copy.stravaNextWeekAdj}
              </div>
              <div className="font-display text-base font-extrabold text-[#FF6B00]">
                {adaptation.volumeMultiplier === 1
                  ? "100%"
                  : `${Math.round(adaptation.volumeMultiplier * 100)}% / +${adaptation.paceSlowdownPct}%`}
              </div>
            </div>
          </div>

          <p className="text-xs font-bold text-[#0A2463]">
            {adaptation.summary[lang]}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {adaptation.recommendation[lang]}
          </p>
        </div>
      )}
    </section>
  );
}

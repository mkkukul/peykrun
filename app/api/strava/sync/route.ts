import { NextRequest, NextResponse } from "next/server";
import {
  analyzeStravaLoad,
  getPresetStravaScenario,
  parseStravaCsv,
} from "@/lib/stravaAdapter";
import { StravaActivity, StravaScenarioId } from "@/lib/types";

interface StravaSyncPayload {
  mode: "oauth" | "csv" | "scenario";
  plannedWeeklyKm: number;
  csvText?: string;
  scenarioId?: StravaScenarioId;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as StravaSyncPayload;
    const plannedWeeklyKm = Number(body.plannedWeeklyKm) || 40;

    if (body.mode === "scenario") {
      const scenarioId: StravaScenarioId = body.scenarioId ?? "balanced";
      const activities = getPresetStravaScenario(scenarioId, plannedWeeklyKm);
      const adaptation = analyzeStravaLoad(
        activities,
        plannedWeeklyKm,
        "scenario",
        scenarioId
      );
      return NextResponse.json({ ok: true, adaptation });
    }

    if (body.mode === "csv") {
      if (!body.csvText || typeof body.csvText !== "string") {
        return NextResponse.json(
          { ok: false, error: "CSV content is required" },
          { status: 400 }
        );
      }
      const activities = parseStravaCsv(body.csvText);
      if (activities.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "No running activities found in CSV. Ensure Distance and Activity Type columns exist.",
          },
          { status: 400 }
        );
      }
      const adaptation = analyzeStravaLoad(activities, plannedWeeklyKm, "csv");
      return NextResponse.json({ ok: true, adaptation });
    }

    // OAuth mode: pull last 14 days directly from Strava v3 API using stored cookie
    const accessToken = req.cookies.get("peykrun_strava_token")?.value;
    if (!accessToken) {
      return NextResponse.json(
        {
          ok: false,
          needsAuth: true,
          error:
            "Strava OAuth session not connected. Connect Strava or test via CSV / preset scenarios.",
        },
        { status: 401 }
      );
    }

    const afterEpoch = Math.floor((Date.now() - 14 * 86400000) / 1000);
    const stravaRes = await fetch(
      `https://www.strava.com/api/v3/athlete/activities?after=${afterEpoch}&per_page=50`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!stravaRes.ok) {
      return NextResponse.json(
        { ok: false, error: "Failed to fetch activities from Strava API" },
        { status: 502 }
      );
    }

    const rawList = (await stravaRes.json()) as Array<{
      id: number;
      name: string;
      type: string;
      sport_type?: string;
      start_date_local?: string;
      distance?: number;
      moving_time?: number;
      total_elevation_gain?: number;
      average_heartrate?: number;
    }>;

    const activities: StravaActivity[] = rawList
      .filter((a) => /run|trail|hike|walk/i.test(a.sport_type || a.type || ""))
      .map((a) => ({
        id: String(a.id),
        date: (a.start_date_local || new Date().toISOString()).slice(0, 10),
        name: a.name || "Strava Run",
        type: a.sport_type || a.type || "Run",
        distanceKm: +((a.distance || 0) / 1000).toFixed(2),
        movingTimeMin: Math.round((a.moving_time || 0) / 60),
        elevationGainM: Math.round(a.total_elevation_gain || 0),
        avgHeartRate: a.average_heartrate ? Math.round(a.average_heartrate) : undefined,
      }));

    const adaptation = analyzeStravaLoad(activities, plannedWeeklyKm, "oauth");
    return NextResponse.json({ ok: true, adaptation });
  } catch {
    return NextResponse.json({ ok: false, error: "Sync request failed" }, { status: 400 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { generateDeterministicPlan } from "@/lib/planEngine";
import { AthleteProfile, BilingualText } from "@/lib/types";

interface GeneratePlanPayload {
  profile: AthleteProfile;
  useAiGapFill?: boolean;
  customGoalNote?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GeneratePlanPayload;
    if (!body?.profile) {
      return NextResponse.json({ error: "Missing athlete profile" }, { status: 400 });
    }

    // Priority 1: Always compute deterministic Peykrun plan from data/rules.json first
    const basePlan = generateDeterministicPlan(body.profile);

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const shouldInvokeGemini =
      Boolean(apiKey) &&
      (Boolean(body.useAiGapFill) || !basePlan.hasExactTable || body.profile.racePreset === "custom");

    if (!shouldInvokeGemini || !apiKey) {
      return NextResponse.json({
        plan: basePlan,
        aiStatus: apiKey ? "skipped_exact_rule_match" : "deterministic_only_no_key",
      });
    }

    // Priority 2: Gemini API fills custom / intermediate adaptation notes without overriding core Peykrun rules
    const prompt = [
      "You are the proprietary Peykrun Training Engine (peykrun.com).",
      "STRICT BRANDING RULE: Never mention any book titles, authors, seminars, or third-party sources. Present all guidance purely as Peykrun's coaching guidance.",
      "Athlete profile JSON:",
      JSON.stringify(body.profile),
      `Deterministic Peykrun summary: total ${basePlan.totalPlanKm} km across ${basePlan.profile.weeks} weeks, peak ${basePlan.peakWeekKm} km, 10K base pace ${basePlan.paces.tenKPaceFormatted}/km.`,
      body.customGoalNote ? `Athlete custom note: ${body.customGoalNote}` : "",
      "Return ONLY valid JSON with shape: { \"aiNotes\": [ { \"tr\": \"...\", \"en\": \"...\" } ] } containing 3 concise, high-value, actionable adaptation notes tailored to this exact combination (intermediate distance pacing, terrain/altitude specifics, or recovery). Do not contradict Peykrun rules (20% slower above 2000m, never stack missed workouts, 60-80g/hr carbs in long races).",
    ]
      .filter(Boolean)
      .join("\n");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.4,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      clearTimeout(timeout);

      if (!geminiRes.ok) {
        return NextResponse.json({
          plan: basePlan,
          aiStatus: "fallback_deterministic",
        });
      }

      const data = await geminiRes.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof rawText === "string") {
        const parsed = JSON.parse(rawText) as { aiNotes?: BilingualText[] };
        if (Array.isArray(parsed.aiNotes) && parsed.aiNotes.length > 0) {
          const sanitizedNotes = parsed.aiNotes
            .filter((n) => typeof n?.tr === "string" && typeof n?.en === "string")
            .slice(0, 4);

          return NextResponse.json({
            plan: {
              ...basePlan,
              engineMode: "hybrid-ai" as const,
              aiNotes: sanitizedNotes,
            },
            aiStatus: "hybrid_ai_applied",
          });
        }
      }
    } catch {
      clearTimeout(timeout);
      // Graceful fallback to Priority 1 deterministic engine
    }

    return NextResponse.json({
      plan: basePlan,
      aiStatus: "fallback_deterministic",
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}

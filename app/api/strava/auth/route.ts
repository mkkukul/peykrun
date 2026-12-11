import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const clientId = process.env.STRAVA_CLIENT_ID?.trim();
  const redirectUri =
    process.env.STRAVA_REDIRECT_URI?.trim() ||
    `${req.nextUrl.origin}/api/strava/callback`;

  const format = req.nextUrl.searchParams.get("format");

  if (!clientId) {
    if (format === "json") {
      return NextResponse.json({
        configured: false,
        message:
          "STRAVA_CLIENT_ID is not set in .env.local. Use CSV upload or instant scenarios to test Strava load adaptation without API keys.",
      });
    }
    const backUrl = new URL("/?strava_status=unconfigured", req.nextUrl.origin);
    return NextResponse.redirect(backUrl);
  }

  const authorizeUrl = new URL("https://www.strava.com/oauth/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("approval_prompt", "auto");
  authorizeUrl.searchParams.set("scope", "read,activity:read_all");

  if (format === "json") {
    return NextResponse.json({ configured: true, url: authorizeUrl.toString() });
  }

  return NextResponse.redirect(authorizeUrl);
}

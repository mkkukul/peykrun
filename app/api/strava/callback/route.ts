import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const error = req.nextUrl.searchParams.get("error");
  const clientId = process.env.STRAVA_CLIENT_ID?.trim();
  const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim();

  if (error || !code || !clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/?strava_status=error", req.nextUrl.origin));
  }

  try {
    const tokenRes = await fetch("https://www.strava.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/?strava_status=error", req.nextUrl.origin));
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      expires_in?: number;
    };

    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL("/?strava_status=error", req.nextUrl.origin));
    }

    const response = NextResponse.redirect(
      new URL("/?strava_status=connected", req.nextUrl.origin)
    );
    response.cookies.set("peykrun_strava_token", tokenData.access_token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: tokenData.expires_in ?? 21600,
      path: "/",
    });
    return response;
  } catch {
    return NextResponse.redirect(new URL("/?strava_status=error", req.nextUrl.origin));
  }
}

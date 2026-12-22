import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Handles the redirect back from Supabase Auth after:
 * 1. Google OAuth sign-in ("Continue with Google")
 * 2. Email confirmation links (when signing up with email + password)
 *
 * Exchanges the temporary `code` query param for a real session cookie.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const errorDescription = searchParams.get("error_description");
  const rawNext = searchParams.get("next") ?? "/list";

  // Security check: only allow relative paths inside our own app (prevent open redirects)
  const nextPath =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/list";

  // If Google or Supabase returned an error (for example, user clicked "Cancel")
  if (errorDescription) {
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("error", errorDescription);
    return NextResponse.redirect(loginUrl);
  }

  if (code) {
    const supabase = createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // On Vercel (production), x-forwarded-host holds your public domain
      const forwardedHost = request.headers.get("x-forwarded-host");
      const isLocalEnv = process.env.NODE_ENV === "development";

      const redirectUrl = isLocalEnv
        ? `${origin}${nextPath}`
        : forwardedHost
          ? `https://${forwardedHost}${nextPath}`
          : `${origin}${nextPath}`;

      const response = NextResponse.redirect(redirectUrl);

      // Signal client-side GA4 tracker for Google OAuth sign-ups / logins
      const provider = data.user?.app_metadata?.provider;
      if (provider === "google") {
        const createdAtMs = data.user?.created_at
          ? Date.parse(data.user.created_at)
          : NaN;
        const isNewUser =
          Number.isFinite(createdAtMs) && Date.now() - createdAtMs < 60_000;
        const authEvent = isNewUser ? "sign_up:google" : "login:google";

        response.cookies.set("pinlist_auth_event", authEvent, {
          httpOnly: false,
          sameSite: "lax",
          path: "/",
          maxAge: 60,
        });
      }

      return response;
    }
  }

  // Fallback: code was missing or expired -> send back to /login with an error message
  const loginUrl = new URL("/login", origin);
  loginUrl.searchParams.set(
    "error",
    "We couldn't complete your sign-in. Please try again."
  );
  return NextResponse.redirect(loginUrl);
}

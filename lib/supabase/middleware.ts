import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the user's Supabase auth session on every request
 * and enforces route protection:
 * - Logged-out users trying to visit private routes are redirected to /login.
 * - Logged-in users visiting /login are redirected to /list.
 * - Public routes (/auth/*, /w/<slug>, and /api/public/*) are allowed without login.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Keep request cookies in sync so Server Components read the latest session
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );

          supabaseResponse = NextResponse.next({
            request,
          });

          // Write updated auth cookies onto the outgoing response
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANT: Always use getUser() on the server (never getSession())
  // because getUser() validates the auth token with Supabase.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isLoginPage = pathname === "/login";
  // Public routes that anyone can visit without signing in:
  // - / (public product landing page)
  // - /privacy (public privacy & analytics disclosure page)
  // - /offline (PWA offline fallback)
  // - /auth/* (OAuth & email callbacks)
  // - /w/<slug> (public shared wishlist pages + OpenGraph image)
  // - /api/public/* (public visitor comment submission)
  // Note: /share itself is private and requires login.
  const isPublicRoute =
    pathname === "/" ||
    pathname === "/privacy" ||
    pathname === "/offline" ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/w/") ||
    pathname.startsWith("/api/public/");

  // Helper to copy any refreshed session cookies onto a redirect response
  const redirectWithCookies = (targetUrl: URL) => {
    const redirectResponse = NextResponse.redirect(targetUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  };

  // 1. Not logged in -> return 401 JSON for API routes, or redirect pages to /login
  if (!user && !isLoginPage && !isPublicRoute) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { ok: false, error: "Please log in to continue." },
        { status: 401 }
      );
    }

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    if (pathname !== "/" && pathname !== "/list") {
      loginUrl.searchParams.set("next", pathname);
    }
    return redirectWithCookies(loginUrl);
  }

  // 2. Already logged in -> keep them out of /login and send to /list
  if (user && isLoginPage) {
    const listUrl = request.nextUrl.clone();
    listUrl.pathname = "/list";
    listUrl.search = "";
    return redirectWithCookies(listUrl);
  }

  return supabaseResponse;
}

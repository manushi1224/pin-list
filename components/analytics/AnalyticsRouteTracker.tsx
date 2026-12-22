"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  trackEvent,
  trackSanitizedPageView,
  type AuthMethod,
} from "@/lib/analytics";

const AUTH_EVENT_COOKIE = "pinlist_auth_event";

function consumeAuthEventCookie(): {
  event: "login" | "sign_up";
  method: AuthMethod;
} | null {
  if (typeof document === "undefined") return null;

  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${AUTH_EVENT_COOKIE}=`));

  if (!match) return null;

  // Clear the one-shot cookie immediately
  document.cookie = `${AUTH_EVENT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;

  const value = decodeURIComponent(match.split("=").slice(1).join("="));
  const [event, method] = value.split(":");

  if (
    (event === "login" || event === "sign_up") &&
    (method === "google" || method === "email")
  ) {
    return { event, method };
  }

  return null;
}

/**
 * 1. Sends sanitized GA4 page_view events on client-side navigations
 *    (replacing /w/<slug> with /w/[slug] and stripping query parameters).
 * 2. Fires any pending post-OAuth login/sign_up event set by /auth/callback.
 */
export default function AnalyticsRouteTracker() {
  const pathname = usePathname();
  const lastTrackedPathRef = useRef<string | null>(null);

  useEffect(() => {
    const pendingAuth = consumeAuthEventCookie();
    if (pendingAuth) {
      trackEvent(pendingAuth.event, { method: pendingAuth.method });
    }
  }, [pathname]);

  useEffect(() => {
    if (!pathname) return;

    // The initial page_view is already sent by gtag('config', gaId) using the
    // sanitized defaults set in app/layout.tsx beforeInteractive.
    if (lastTrackedPathRef.current === null) {
      lastTrackedPathRef.current = pathname;
      return;
    }

    if (lastTrackedPathRef.current === pathname) return;
    lastTrackedPathRef.current = pathname;

    trackSanitizedPageView(pathname);
  }, [pathname]);

  return null;
}

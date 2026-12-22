import { sendGAEvent } from "@next/third-parties/google";
import type { WishPriority } from "@/types/database";

export const ANALYTICS_CONSENT_STORAGE_KEY = "pinlist_analytics_consent";

export type AnalyticsConsentStatus = "granted" | "denied";

export type AuthMethod = "google" | "email";

export type GitHubLinkLocation =
  | "landing_header"
  | "landing_open_source"
  | "landing_contribute"
  | "landing_footer"
  | "settings";

/**
 * Strictly typed GA4 custom events.
 * Privacy rule: NEVER add names, emails, wish titles, descriptions, full URLs,
 * prices, or private share slugs to this map.
 */
export interface AnalyticsEventMap {
  sign_up: { method: AuthMethod };
  login: { method: AuthMethod };
  wish_added: {
    has_link: boolean;
    priority: WishPriority;
    category: string;
    used_autofill: boolean;
    has_photo: boolean;
  };
  link_autofill_success: { domain: string };
  link_autofill_failed: { domain: string };
  wish_marked_got: Record<string, never>;
  share_link_created: Record<string, never>;
  share_link_copied: Record<string, never>;
  share_whatsapp_clicked: Record<string, never>;
  share_email_clicked: Record<string, never>;
  share_page_viewed: Record<string, never>;
  comment_posted: Record<string, never>;
  pwa_install_prompt_shown: Record<string, never>;
  pwa_installed: Record<string, never>;
  github_link_clicked: { location?: GitHubLinkLocation };
}

export type AnalyticsEventName = keyof AnalyticsEventMap;

type EventsWithoutRequiredParams = {
  [K in AnalyticsEventName]: AnalyticsEventMap[K] extends Record<string, never>
    ? K
    : never;
}[AnalyticsEventName];

type EventsWithParams = Exclude<AnalyticsEventName, EventsWithoutRequiredParams>;

/**
 * Returns true when GA4 is active in this browser session
 * (production build + NEXT_PUBLIC_GA_ID configured + window.dataLayer present).
 */
function isAnalyticsAvailable(): boolean {
  if (typeof window === "undefined") return false;
  if (process.env.NODE_ENV !== "production") return false;
  if (!process.env.NEXT_PUBLIC_GA_ID) return false;
  return Array.isArray(window.dataLayer);
}

/**
 * Sends a typed custom event to Google Analytics 4.
 * Safely no-ops in development, when NEXT_PUBLIC_GA_ID is unset,
 * or when GA is blocked by an ad blocker.
 */
export function trackEvent<E extends EventsWithoutRequiredParams>(name: E): void;
export function trackEvent<E extends EventsWithParams>(
  name: E,
  params: AnalyticsEventMap[E]
): void;
export function trackEvent(
  name: AnalyticsEventName,
  params?: Record<string, unknown>
): void {
  if (!isAnalyticsAvailable()) return;

  try {
    if (params && Object.keys(params).length > 0) {
      sendGAEvent("event", name, params);
    } else {
      sendGAEvent("event", name);
    }
  } catch {
    // Never crash the UI if GA is blocked or unavailable
  }
}

/**
 * Replaces private-ish share slugs (/w/abc123) with the literal "/w/[slug]"
 * so GA4 never receives or stores anyone's private share URL.
 */
export function sanitizePagePath(pathname: string): string {
  if (!pathname) return "/";
  if (/^\/w\/[^/]+/.test(pathname)) {
    return "/w/[slug]";
  }
  return pathname;
}

/**
 * Extracts only the store domain (e.g. "amazon.in") from a URL.
 * Strips paths, query strings, and leading "www." so full URLs are never sent.
 */
export function extractStoreDomain(rawUrl: string): string {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const { hostname } = new URL(normalized);
    return hostname.replace(/^www\./i, "").toLowerCase() || "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * Reads the saved Google Consent Mode v2 preference from localStorage.
 */
export function getStoredAnalyticsConsent(): AnalyticsConsentStatus | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY);
    if (value === "granted" || value === "denied") {
      return value;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Persists the user's consent choice in localStorage and updates
 * Google Consent Mode v2 via gtag('consent', 'update', ...).
 */
export function setAnalyticsConsent(status: AnalyticsConsentStatus): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, status);
  } catch {
    // Ignore storage errors (e.g., private browsing restrictions)
  }

  try {
    if (Array.isArray(window.dataLayer)) {
      const gtag = (...args: unknown[]) => {
        window.dataLayer?.push(args as unknown as object);
      };
      gtag("consent", "update", {
        analytics_storage: status,
      });
    }
  } catch {
    // Never crash if gtag/dataLayer is unavailable
  }
}

/**
 * Sends a sanitized GA4 page_view event on client-side route transitions.
 */
export function trackSanitizedPageView(pathname: string): void {
  if (!isAnalyticsAvailable()) return;

  try {
    const sanitizedPath = sanitizePagePath(pathname);
    const isSharePage = sanitizedPath === "/w/[slug]";
    const sanitizedLocation = `${window.location.origin}${sanitizedPath}`;
    const pageTitle = isSharePage
      ? "Shared Wishlist | Pinlist"
      : document.title;

    const gtag = (...args: unknown[]) => {
      window.dataLayer?.push(args as unknown as object);
    };

    // Update default page fields so subsequent events on /w/[slug] also use sanitized values
    gtag("set", {
      page_path: sanitizedPath,
      page_location: sanitizedLocation,
      page_title: pageTitle,
    });

    sendGAEvent("event", "page_view", {
      page_path: sanitizedPath,
      page_location: sanitizedLocation,
      page_title: pageTitle,
    });
  } catch {
    // Safe no-op
  }
}

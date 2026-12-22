"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  getStoredAnalyticsConsent,
  setAnalyticsConsent,
  type AnalyticsConsentStatus,
} from "@/lib/analytics";

interface CookieConsentBannerProps {
  /** Only show the banner when GA4 is active (production + NEXT_PUBLIC_GA_ID set). */
  enabled: boolean;
}

export default function CookieConsentBanner({
  enabled,
}: CookieConsentBannerProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const saved = getStoredAnalyticsConsent();
    if (!saved) {
      setVisible(true);
    }
  }, [enabled]);

  if (!enabled || !visible) return null;

  function handleChoice(status: AnalyticsConsentStatus) {
    setAnalyticsConsent(status);
    setVisible(false);
  }

  return (
    <aside
      role="region"
      aria-label="Cookie consent"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-xl rounded-3xl border border-white/10 bg-card/95 p-4 shadow-2xl shadow-black/60 backdrop-blur-md sm:bottom-6 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-zinc-300 sm:text-sm">
          We use privacy-friendly analytics to understand which features help
          most. We never track wish names, prices, or share links.{" "}
          <Link
            href="/privacy"
            className="font-medium text-accent underline underline-offset-4 transition hover:text-accent-hover"
          >
            Privacy policy
          </Link>
        </p>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => handleChoice("denied")}
            className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.06] hover:text-white active:scale-[0.98] sm:flex-none"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => handleChoice("granted")}
            className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98] sm:flex-none"
          >
            Accept
          </button>
        </div>
      </div>
    </aside>
  );
}

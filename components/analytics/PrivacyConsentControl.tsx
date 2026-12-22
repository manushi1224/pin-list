"use client";

import { useEffect, useState } from "react";
import { Check, ShieldOff } from "lucide-react";
import {
  getStoredAnalyticsConsent,
  setAnalyticsConsent,
  type AnalyticsConsentStatus,
} from "@/lib/analytics";

export default function PrivacyConsentControl() {
  const [status, setStatus] = useState<AnalyticsConsentStatus | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setStatus(getStoredAnalyticsConsent());
    setLoaded(true);
  }, []);

  function handleUpdate(next: AnalyticsConsentStatus) {
    setAnalyticsConsent(next);
    setStatus(next);
  }

  return (
    <div className="rounded-3xl bg-card p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-sans text-base font-semibold text-white">
            Your analytics preference
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            {!loaded
              ? "Checking your current browser setting..."
              : status === "granted"
                ? "Analytics cookies are currently enabled on this browser."
                : "Analytics cookies are currently off (default)."}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => handleUpdate("denied")}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition active:scale-[0.98] ${
              status !== "granted"
                ? "bg-white text-background"
                : "border border-white/15 text-zinc-300 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Decline</span>
          </button>

          <button
            type="button"
            onClick={() => handleUpdate("granted")}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold transition active:scale-[0.98] ${
              status === "granted"
                ? "bg-accent text-accent-foreground"
                : "border border-white/15 text-zinc-300 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Accept</span>
          </button>
        </div>
      </div>
    </div>
  );
}

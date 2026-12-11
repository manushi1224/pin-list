"use client";

import Link from "next/link";
import { RefreshCw, WifiOff } from "lucide-react";

/**
 * Friendly offline fallback page served by the service worker
 * when the user navigates to an uncached page with no internet connection.
 */
export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-12 text-center text-white">
      <div className="w-full max-w-sm rounded-3xl bg-card p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.06] text-zinc-200">
          <WifiOff className="h-6 w-6" aria-hidden="true" />
        </div>

        <h1 className="mt-5 font-display text-3xl text-white">
          You&apos;re offline
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          WishNest needs an internet connection to load fresh wishes. Check your
          connection and try again.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Try again</span>
          </button>

          <Link
            href="/list"
            className="inline-flex items-center justify-center rounded-full bg-white/[0.07] px-5 py-3 text-sm font-medium text-zinc-200 transition hover:bg-white/[0.12] hover:text-white"
          >
            Go to My List
          </Link>
        </div>
      </div>
    </main>
  );
}

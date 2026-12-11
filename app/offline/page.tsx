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
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-header-gradient text-white shadow-md">
          <WifiOff className="h-7 w-7" aria-hidden="true" />
        </div>

        <h1 className="mt-5 font-display text-3xl tracking-wide text-white">
          YOU&apos;RE OFFLINE
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          WishNest needs an internet connection to load fresh wishes from your
          account. Check your connection and try again.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Try again</span>
          </button>

          <Link
            href="/list"
            className="inline-flex items-center justify-center rounded-xl border border-border bg-background px-5 py-3 text-sm font-semibold text-zinc-200 transition hover:bg-card-hover hover:text-white"
          >
            Go to My List
          </Link>
        </div>
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import PrivacyConsentControl from "@/components/analytics/PrivacyConsentControl";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "How Pinlist uses privacy-respecting Google Analytics 4 and what data is never collected.",
};

const TRACKED_ITEMS = [
  "Anonymous page views (public shared wishlist links are sanitized to /w/[slug] so your private link slug is never recorded).",
  "Basic feature usage counts — such as adding a wish (priority, category, whether auto-fill or a photo was used), marking a wish as Got it, creating or copying a share link, posting a comment, or installing the PWA.",
  "Store domain only (for example, amazon.in) when link auto-fill succeeds or fails, so we can improve store compatibility.",
  "Sign-in method (Google or email) and clicks on our GitHub repository links.",
];

const NEVER_TRACKED_ITEMS = [
  "Your name, email address, or profile photo.",
  "Wish names, notes, descriptions, or prices.",
  "Full product URLs (only the store domain is used for auto-fill diagnostics).",
  "Your private share link slug (/w/[slug]) or comment text.",
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-white">
      <header className="border-b border-white/[0.06] bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5 sm:px-6">
          <Link
            href="/"
            translate="no"
            className="inline-flex items-center gap-1.5"
          >
            <span className="font-display text-2xl leading-none text-white">
              Pinlist
            </span>
            <span
              aria-hidden="true"
              className="mt-1 h-2 w-2 rounded-full bg-accent"
            />
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-400 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to home</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-5 py-12 sm:px-6 sm:py-16">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3.5 py-1 text-xs font-semibold text-accent">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Privacy first</span>
          </div>
          <h1 className="font-display text-4xl leading-none text-white sm:text-5xl">
            Privacy &amp; analytics
          </h1>
          <p className="text-base leading-relaxed text-zinc-300">
            Pinlist uses Google Analytics 4 with Google Consent Mode v2 to see
            which features are useful and where things break. Analytics storage
            starts <strong className="text-white">off by default</strong> and is
            only enabled if you click Accept.
          </p>
        </div>

        <PrivacyConsentControl />

        <section className="space-y-3 rounded-3xl bg-card p-6">
          <h2 className="font-display text-2xl text-white">What we measure</h2>
          <ul className="space-y-3 text-sm leading-relaxed text-zinc-300">
            {TRACKED_ITEMS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3 rounded-3xl bg-card p-6">
          <h2 className="font-display text-2xl text-white">
            What we never track
          </h2>
          <ul className="space-y-3 text-sm leading-relaxed text-zinc-300">
            {NEVER_TRACKED_ITEMS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <XCircle
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-400">
          <h2 className="font-sans text-sm font-semibold text-zinc-200">
            Open source &amp; local development
          </h2>
          <p>
            Google Analytics is completely disabled during local development and
            in forks unless a production{" "}
            <code className="rounded bg-card px-1.5 py-0.5 text-xs text-zinc-200">
              NEXT_PUBLIC_GA_ID
            </code>{" "}
            is explicitly configured. You can inspect every analytics event in
            our open-source repository.
          </p>
        </section>
      </main>
    </div>
  );
}

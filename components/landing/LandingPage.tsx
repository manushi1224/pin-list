import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  GripVertical,
  Keyboard,
  Lock,
  Smartphone,
  Star,
  Wallet,
} from "lucide-react";
import TrackedGitHubLink from "@/components/common/TrackedGitHubLink";
import GitHubIcon from "@/components/icons/GitHubIcon";
import { GITHUB_CONTRIBUTING_URL, GITHUB_REPO_URL } from "@/lib/constants";
import { PRIORITY_CONFIG, getPillTextColor } from "@/lib/wishes";
import HeroWishlistPreview from "./HeroWishlistPreview";
import LinkAutofillPreview from "./LinkAutofillPreview";
import ShareControlsPreview from "./ShareControlsPreview";

interface LandingPageProps {
  isAuthenticated: boolean;
}

const SAMPLE_PILLS = [
  { name: "Home", color: "#4ADE80" },
  { name: "Electronics", color: "#38BDF8" },
  { name: "Books", color: "#60A5FA" },
  { name: "Coffee & tea", color: "#FB923C" },
] as const;

const PRIORITY_LIST = [
  PRIORITY_CONFIG.need_it_badly,
  PRIORITY_CONFIG.want_so_bad,
  PRIORITY_CONFIG.would_be_nice,
  PRIORITY_CONFIG.just_a_wish,
  PRIORITY_CONFIG.dream_big,
];

const APP_SPECS = [
  {
    icon: Smartphone,
    title: "iOS & Android PWA",
    detail: "Install to your home screen with offline fallback.",
  },
  {
    icon: Wallet,
    title: "Multi-currency",
    detail: "Format prices in INR, USD, EUR, or GBP.",
  },
  {
    icon: Lock,
    title: "Private by default",
    detail: "Lists stay private until you turn on a share link.",
  },
  {
    icon: Keyboard,
    title: "Keyboard shortcut N",
    detail: "Press N anywhere on desktop to add a new wish.",
  },
] as const;

export default function LandingPage({ isAuthenticated }: LandingPageProps) {
  const primaryHref = isAuthenticated ? "/list" : "/login";
  const primaryLabel = isAuthenticated
    ? "Open my wishlist"
    : "Start your wishlist";

  return (
    <div className="min-h-screen bg-background text-white">
      {/* Keyboard skip link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-foreground"
      >
        Skip to content
      </a>

      {/* Section 0 — Minimal sticky top navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
          <Link
            href="/"
            translate="no"
            className="inline-flex min-h-[44px] items-center gap-1.5 group"
          >
            <span className="font-display text-2xl leading-none text-white transition-colors duration-150 group-hover:text-accent">
              Pinlist
            </span>
            <span
              aria-hidden="true"
              className="mt-1 h-2 w-2 rounded-full bg-accent"
            />
          </Link>

          <nav
            aria-label="Page sections"
            className="hidden items-center gap-7 md:flex"
          >
            <a
              href="#features"
              className="text-sm font-medium text-zinc-300 transition-colors duration-150 hover:text-white"
            >
              Features
            </a>
            <a
              href="#sharing"
              className="text-sm font-medium text-zinc-300 transition-colors duration-150 hover:text-white"
            >
              Sharing
            </a>
            <a
              href="#pwa"
              className="text-sm font-medium text-zinc-300 transition-colors duration-150 hover:text-white"
            >
              Install app
            </a>
            <TrackedGitHubLink
              href={GITHUB_REPO_URL}
              location="landing_header"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-card px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors duration-150 hover:border-accent/40 hover:bg-card-hover hover:text-white active:scale-[0.98]"
            >
              <Star
                aria-hidden="true"
                className="h-3.5 w-3.5 fill-accent text-accent"
              />
              <span>Star on GitHub</span>
            </TrackedGitHubLink>
          </nav>

          <div className="flex items-center gap-3">
            {!isAuthenticated && (
              <Link
                href="/login"
                className="hidden min-h-[44px] items-center px-3 text-sm font-medium text-zinc-300 transition-colors duration-150 hover:text-white sm:inline-flex"
              >
                Log in
              </Link>
            )}
            <Link
              href={primaryHref}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover active:scale-[0.98]"
            >
              {primaryLabel}
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Section 1 — Hero (First Screen, Above the Fold) */}
        <section
          className="relative overflow-hidden"
          style={{
            background:
              "linear-gradient(180deg, #C83E1B 0%, rgba(168, 52, 22, 0.45) 48%, #0E0E10 100%)",
          }}
        >
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-5 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-24 lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:px-8 lg:py-16">
            {/* Left column: Headline, plain copy, hard fact, max 2 actions */}
            <div className="animate-hero-rise space-y-6">
              <h1 className="font-display text-5xl leading-[0.98] text-white text-balance sm:text-6xl lg:text-[4.5rem]">
                Your wishes in one place
              </h1>

              <p className="max-w-md text-base leading-relaxed text-white/85 sm:text-lg">
                Save products from any store, sort them by how badly you want
                them, and send one clean link when birthdays or holidays come
                around.
              </p>

              <p className="text-xs font-medium text-white/75 sm:text-sm">
                Free to use · Paste any link to auto-fill · No login needed for
                friends
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <Link
                  href={primaryHref}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-accent px-7 py-3 text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover active:scale-[0.98]"
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
                <a
                  href="#features"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-white/10 px-6 py-3 text-sm font-medium text-white backdrop-blur-md transition-colors duration-150 hover:bg-white/15 active:scale-[0.98]"
                >
                  See how it works
                </a>
              </div>
            </div>

            {/* Right column: Live Interactive Pinlist App Frame */}
            <div className="animate-hero-rise-delay">
              <HeroWishlistPreview />
            </div>
          </div>
        </section>

        {/* Section 2 — Paste a Link, Done (#features) */}
        <section
          id="features"
          className="scroll-mt-24 py-20 sm:py-28"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-5 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            {/* Copy column (text-first on mobile, right on desktop) */}
            <div className="space-y-5 lg:order-2 lg:col-span-5">
              <h2 className="font-display text-4xl leading-[1.02] text-white text-balance sm:text-5xl">
                Paste a link, skip the typing
              </h2>
              <p className="text-base leading-relaxed text-zinc-300">
                Drop any store URL into{" "}
                <span translate="no">Pinlist</span> and it pulls the product
                name, price, short note, and photo in seconds.
              </p>
              <ul className="space-y-3 pt-1 text-sm text-zinc-300">
                <li className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent"
                  />
                  <span>
                    Reads structured product data, Open Graph tags, and store
                    pricing automatically.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent"
                  />
                  <span>
                    Found something in person? Upload a photo from your phone
                    with instant browser compression.
                  </span>
                </li>
              </ul>
            </div>

            {/* Visual column (left on desktop) */}
            <div className="lg:order-1 lg:col-span-7">
              <LinkAutofillPreview />
            </div>
          </div>
        </section>

        {/* Section 3 — Organize Without Clutter (3-Column Feature Strip) */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-10 px-5 sm:px-6 lg:px-8">
            <div className="max-w-xl space-y-3">
              <h2 className="font-display text-4xl leading-[1.02] text-white text-balance sm:text-5xl">
                Organize without clutter
              </h2>
              <p className="text-base leading-relaxed text-zinc-300">
                Every list stays calm and scannable—whether you are saving three
                birthday ideas or planning a whole apartment refresh.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {/* Card 1: Custom categories & drag-to-reorder */}
              <div className="flex flex-col justify-between gap-6 rounded-3xl bg-card p-6 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#232328] motion-reduce:transform-none motion-reduce:transition-none">
                <div className="space-y-3 rounded-2xl bg-background p-4">
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_PILLS.map((pill) => (
                      <span
                        key={pill.name}
                        style={{
                          backgroundColor: pill.color,
                          color: getPillTextColor(pill.color),
                        }}
                        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      >
                        {pill.name}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-card px-3 py-2 text-xs text-zinc-300">
                    <span className="truncate font-medium text-white">
                      Warm dimmable desk lamp
                    </span>
                    <GripVertical
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-zinc-500"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="font-display text-2xl leading-tight text-white">
                    Custom categories &amp; reorder
                  </h3>
                  <p className="text-sm leading-relaxed text-zinc-400">
                    Color-code your own categories and drag wishes into the
                    exact order you care about.
                  </p>
                </div>
              </div>

              {/* Card 2: Five priority levels & live budget */}
              <div className="flex flex-col justify-between gap-6 rounded-3xl bg-card p-6 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#232328] motion-reduce:transform-none motion-reduce:transition-none">
                <div className="space-y-3 rounded-2xl bg-background p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Live total</span>
                    <span className="font-semibold tabular-nums text-white">
                      ₹16,438 · 4 wishes
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {PRIORITY_LIST.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center gap-2 text-xs text-zinc-300"
                      >
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="font-display text-2xl leading-tight text-white">
                    Priority levels &amp; budget
                  </h3>
                  <p className="text-sm leading-relaxed text-zinc-400">
                    Rank wishes from Need it badly to Dream big while your
                    running total updates automatically.
                  </p>
                </div>
              </div>

              {/* Card 3: Wanted vs. Got it tracking */}
              <div className="flex flex-col justify-between gap-6 rounded-3xl bg-card p-6 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#232328] motion-reduce:transform-none motion-reduce:transition-none">
                <div className="space-y-3 rounded-2xl bg-background p-4">
                  <div
                    aria-hidden="true"
                    className="inline-flex rounded-full bg-card p-1 text-xs"
                  >
                    <span className="rounded-full px-3 py-1 font-medium text-zinc-400">
                      Wanted
                    </span>
                    <span className="rounded-full bg-white px-3 py-1 font-semibold text-background">
                      Got it
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-card px-3 py-2.5">
                    <span className="truncate text-xs text-zinc-400 line-through">
                      Pour-over kettle
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-semibold text-zinc-950">
                      <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
                      <span>Got it</span>
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="font-display text-2xl leading-tight text-white">
                    Wanted &amp; Got it tracking
                  </h3>
                  <p className="text-sm leading-relaxed text-zinc-400">
                    Mark received gifts with one tap to archive them cleanly
                    without deleting your history.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4 — Share One Link, Keep Control (#sharing) */}
        <section id="sharing" className="scroll-mt-24 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
            <ShareControlsPreview />
          </div>
        </section>

        {/* Section 5 — Works Like an App Everywhere (#pwa) */}
        <section id="pwa" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-8 rounded-3xl bg-card p-8 sm:p-10 lg:grid-cols-12 lg:items-center">
              <div className="space-y-3 lg:col-span-5">
                <h2 className="font-display text-4xl leading-[1.02] text-white text-balance sm:text-5xl">
                  Works like an app everywhere
                </h2>
                <p className="text-base leading-relaxed text-zinc-300">
                  Add <span translate="no">Pinlist</span> to your phone home
                  screen or keep it pinned on desktop. No app store download
                  required.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
                {APP_SPECS.map((spec) => {
                  const Icon = spec.icon;
                  return (
                    <div
                      key={spec.title}
                      className="rounded-2xl bg-background p-4"
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-accent"
                        />
                        <div className="text-sm font-semibold text-white">
                          {spec.title}
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                        {spec.detail}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Section 6 — Final Call to Action */}
        <section className="py-20 sm:py-28">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-6 lg:px-8">
            <h2 className="font-display text-5xl leading-[1] text-white text-balance sm:text-6xl">
              Ready for your next wish?
            </h2>
            <p className="mt-4 text-base text-zinc-300 sm:text-lg">
              Create your free list in under a minute.
            </p>
            <div className="mt-8 flex justify-center">
              <Link
                href={primaryHref}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-accent px-8 py-3.5 text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover active:scale-[0.98]"
              >
                <span>{primaryLabel}</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Section 7 — Open Source */}
        <section className="pb-16 sm:pb-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-card p-8 sm:p-10 md:flex-row md:items-center">
              <div className="max-w-xl space-y-2.5">
                <h2 className="font-display text-3xl leading-[1.05] text-white sm:text-4xl">
                  Built in the open
                </h2>
                <p className="text-sm leading-relaxed text-zinc-300 sm:text-base">
                  <span translate="no">Pinlist</span> is open source — explore
                  the code, report an issue, or contribute a pull request to
                  help make it better for everyone.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <TrackedGitHubLink
                  href={GITHUB_REPO_URL}
                  location="landing_open_source"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover active:scale-[0.98]"
                >
                  <GitHubIcon className="h-4 w-4 shrink-0" />
                  <span>View on GitHub</span>
                </TrackedGitHubLink>

                <TrackedGitHubLink
                  href={GITHUB_CONTRIBUTING_URL}
                  location="landing_contribute"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/15 px-6 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:border-white/30 hover:bg-white/[0.06] active:scale-[0.98]"
                >
                  Contribute
                </TrackedGitHubLink>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-white/[0.06] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <Link
            href="/"
            translate="no"
            className="inline-flex items-baseline gap-1.5"
          >
            <span className="font-display text-xl leading-none text-white">
              Pinlist
            </span>
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-accent"
            />
          </Link>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-6 text-sm text-zinc-400"
          >
            <Link
              href={primaryHref}
              className="transition-colors duration-150 hover:text-white"
            >
              {isAuthenticated ? "My wishlist" : "Log in"}
            </Link>
            <a
              href="#features"
              className="transition-colors duration-150 hover:text-white"
            >
              Features
            </a>
            <a
              href="#sharing"
              className="transition-colors duration-150 hover:text-white"
            >
              Sharing
            </a>
            <a
              href="#pwa"
              className="transition-colors duration-150 hover:text-white"
            >
              Install app
            </a>
            <Link
              href="/privacy"
              className="transition-colors duration-150 hover:text-white"
            >
              Privacy
            </Link>
            <TrackedGitHubLink
              href={GITHUB_REPO_URL}
              location="landing_footer"
              className="inline-flex items-center gap-1.5 transition-colors duration-150 hover:text-white"
            >
              <GitHubIcon className="h-4 w-4 shrink-0" />
              <span>GitHub</span>
            </TrackedGitHubLink>
          </nav>
        </div>
      </footer>
    </div>
  );
}

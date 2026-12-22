# Pinlist — Project Context

> Living context document for the **Pinlist** (`wish_waves`) repository. Keep this file up to date after completing meaningful changes.

---

## 1. Overview

**Pinlist** is a personal wishlist web application where users can save, organize, prioritize, and share wishes with friends and family.

- **Package name:** `my-wishlist` (`v0.1.0`)
- **Workspace root:** `d:\Manushi-Delete-Later\wish_waves`
- **Default currency:** `INR` (`₹`)

---

## 2. Tech Stack

- **Framework:** Next.js `14.2.35` (App Router, TypeScript `5`, React `18`)
- **Styling:** Tailwind CSS `3.4.1` (class-based dark mode, custom design tokens in `tailwind.config.ts`)
- **Backend & Auth:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`) — PostgreSQL with RLS, Auth (Google OAuth / Email), and Storage
- **Forms & Validation:** `react-hook-form`, `@hookform/resolvers`, `zod` (`v4`)
- **UI & Feedback:** `lucide-react` icons, `sonner` toasts, `@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/utilities` (drag-to-reorder), `next/font/google` (`Anton` display font, `Inter` body font)
- **PWA:** `@serwist/next` + `serwist` (service worker caching & offline fallback), `public/manifest.json`, full PNG icon set in `public/icons/`
- **Analytics:** `@next/third-parties` (`GoogleAnalytics`) with Google Consent Mode v2 (opt-in banner, `analytics_storage` defaults to `"denied"`), sanitized `/w/[slug]` page paths, and typed privacy-safe custom events (`lib/analytics.ts`)

### Scripts (`package.json`)
- `npm run dev` — Start local Next.js dev server
- `npm run build` — Production build
- `npm run start` — Start production server
- `npm run lint` — Run ESLint (`eslint-config-next`)

### Environment Variables (`.env.local`, template in `.env.local.example`)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL` *(optional — used for absolute OpenGraph preview URLs; falls back to `VERCEL_URL` or `http://localhost:3000`)*
- `NEXT_PUBLIC_GA_ID` *(optional — GA4 Measurement ID; only loads in production when set)*
- `MICROLINK_API_KEY` *(optional, server-side only — Microlink Pro API key used as fallback for `/api/link-preview` when shops block cloud server IPs)*

---

## 3. Directory Structure

```text
app/
├── layout.tsx                  # Root layout: Anton + Inter fonts, PWA metadata, dark mode, Sonner Toaster, production-only GA4 + Consent Mode v2
├── globals.css                 # Global styles, Tailwind directives & high-contrast :focus-visible rings
├── sw.ts                       # Serwist service worker source (app-shell precaching, defaultCache, /offline fallback)
├── page.tsx                    # Public Pinlist product landing page (auth-aware CTA, open-source section, GitHub links + SEO metadata)
├── privacy/page.tsx            # Public privacy & analytics disclosure page with consent preference toggle
├── offline/page.tsx            # Friendly dark-themed offline fallback page
├── login/page.tsx              # Sign-in page
├── auth/callback/route.ts      # Supabase OAuth / magic-link auth callback handler
├── api/
│   ├── link-preview/route.ts   # POST endpoint for server-side URL metadata extraction (SSRF-protected, maxDuration = 30)
│   └── public/
│       └── comments/route.ts   # Public POST endpoint for visitor comments (IP rate limit + Zod + honeypot)
├── w/[slug]/                   # Public shared wishlist viewer (no login required)
│   ├── page.tsx                # Server Component + OpenGraph/Twitter generateMetadata
│   ├── opengraph-image.tsx     # Dynamic 1200x630 OpenGraph preview card for WhatsApp/social sharing
│   ├── loading.tsx             # Public wishlist loading skeleton
│   └── not-found.tsx           # Friendly 404 for invalid or disabled share links
└── (app)/                      # Authenticated app shell (Sidebar on desktop, BottomTabBar on mobile)
    ├── layout.tsx              # Auth check + profile fetch + app shell
    ├── loading.tsx
    ├── list/
    │   ├── page.tsx            # Main wishlist view (custom category chips, drag-to-reorder, friend comments)
    │   ├── actions.ts          # Server actions: toggleWishStatus, deleteWish, reorderWishes, deleteWishComment
    │   └── loading.tsx
    ├── add/
    │   ├── page.tsx            # Add new wish page
    │   └── loading.tsx
    ├── wish/
    │   ├── actions.ts          # Server actions: createWish, updateWish
    │   └── [id]/edit/
    │       ├── page.tsx        # Edit existing wish page
    │       └── loading.tsx
    ├── share/
    │   ├── page.tsx            # Share settings page (category chips with counts, privacy toggles, link controls)
    │   ├── actions.ts          # Server actions: saveShareSettings, regenerateShareLink, disableShareLink
    │   └── loading.tsx
    └── settings/
        ├── page.tsx            # Settings page (profile, avatar, currency, custom categories, logout)
        ├── actions.ts          # Server actions: updateProfileSettings, create/update/deleteCategory
        └── loading.tsx

components/
├── analytics/                  # AnalyticsRouteTracker (sanitized /w/[slug] page views + OAuth event flush), CookieConsentBanner, PrivacyConsentControl
├── auth/                       # LoginForm, UserMenu
├── common/                     # TrackedGitHubLink
├── icons/                      # GitHubIcon
├── landing/                    # LandingPage, HeroWishlistPreview, LinkAutofillPreview, ShareControlsPreview, ProductArt
├── layout/                     # Header, Sidebar, BottomTabBar, KeyboardShortcuts
├── pwa/                        # InstallAppButton (beforeinstallprompt / standalone detection)
├── settings/                   # SettingsClient
├── share/                      # ShareClient, PublicWishlistClient
├── ui/                         # CategoryIcon, PriorityIcon (Lucide icons with legacy DB emoji mapping)
└── wishes/                     # WishCard, SortableWishCard, WishForm, WishFormSkeleton, WishListClient,
                                # WishListSkeleton, PriorityPicker, PhotoUploadField, DeleteWishModal, WishCommentsModal

public/
├── manifest.json               # Web App Manifest (standalone display, themeColor #0E0E10, icons)
└── icons/                      # Branded SVG + PNG icons (72..512, maskable 192/512, apple-touch-icon 180)

lib/
├── analytics.ts                # Typed GA4 event helper (trackEvent), domain extractor, /w/[slug] path sanitizer, Consent Mode v2 helpers
├── constants.ts                # Shared repository URLs (GITHUB_REPO_URL, GITHUB_CONTRIBUTING_URL)
├── supabase/                   # client.ts (browser), server.ts (RSC/Actions), middleware.ts (session/auth guard)
├── validations/
│   ├── wish.ts                 # Zod schema (wishFormSchema), UUID check, DB payload mapper
│   ├── settings.ts             # Zod schemas & presets for profile, currency, and custom categories
│   └── share.ts                # Zod schemas for share settings & public comments, random slug generator
├── image-compression.ts        # Client-side photo compression before upload
├── link-preview.ts             # Server-side HTML/JSON-LD/OG/Twitter metadata fetcher with SSRF protection and Microlink Pro fallback
├── public-share.ts             # Server-side loader for /w/[slug] (enforces hide_prices on the server)
├── rate-limit.ts               # Zero-cost in-memory per-IP sliding-window rate limiter for comments
├── storage.ts                  # Supabase Storage helpers (wish-images bucket path extraction)
└── wishes.ts                   # Wish helpers/constants (priorities, formatting, etc.)

supabase/
├── schema.sql                  # Tables, enums, indexes, RLS policies, Data API grants, signup trigger
├── storage.sql                 # Public "wish-images" bucket (5 MB limit) & per-user folder RLS policies
├── migrations/
│   ├── 20261211_add_wish_position.sql    # Adds position column + backfill + composite index on wishes
│   └── 20261211_public_share_access.sql  # Grants public profile read for active shares + comment length checks
└── seed.sql                    # Optional seed data

types/
└── database.ts                 # TypeScript interfaces & unions mirroring supabase/schema.sql
```

---

## 4. Database & Storage (`supabase/`)

### Enums
- `wish_priority`: `'need_it_badly' | 'want_so_bad' | 'would_be_nice' | 'just_a_wish' | 'dream_big'`
- `wish_status`: `'wanted' | 'got'`

### Tables (all have RLS enabled)
1. **`profiles`** — 1:1 with `auth.users` (`id`, `name`, `avatar_url`, `currency`, `created_at`).
2. **`categories`** — User-owned wish categories (`id`, `user_id`, `name`, `emoji`, `color`, `created_at`).
3. **`wishes`** — Wishlist items (`id`, `user_id`, `name`, `description`, `link`, `price`, `currency`, `image_url`, `category_id`, `priority`, `status`, `position`, `created_at`).
4. **`shares`** — Public share links (`id`, `user_id`, `slug`, `hide_prices`, `allow_comments`, `category_ids`, `created_at`). Empty `category_ids` (`{}`) shares all categories.
5. **`comments`** — Public comments on shared wishes (`id`, `share_id`, `wish_id`, `author_name`, `body`, `created_at`).

### Signup Trigger
- `public.handle_new_user()` on `auth.users` insert automatically creates the user's `profiles` row (default currency `INR`) and seeds 6 default categories (`Home`, `Electronics`, `Books`, `Clothes and shoes`, `Creativity`, `Food`).

### Storage (`supabase/storage.sql`)
- Bucket: `wish-images` (public read, `5 MB` max, `image/jpeg`, `image/png`, `image/webp`, `image/gif`).
- Authenticated users can insert/update/delete only inside their own `<user_id>/` folder.
- Replacing or deleting a wish photo triggers best-effort cleanup of the old object in `wish-images`.

---

## 5. Authentication & Route Protection

- `middleware.ts` delegates to `updateSession()` in `lib/supabase/middleware.ts`.
- Uses `supabase.auth.getUser()` on the server (never `getSession()`).
- **Public routes:** `/` (product landing page), `/privacy`, `/login`, `/offline`, `/auth/*`, `/w/<slug>` (including `/w/<slug>/opengraph-image`), `/api/public/*` (note: `/share` itself is protected; `manifest.json`, `sw.js`, and static assets bypass middleware).
- Unauthenticated requests to `/api/*` receive `401` JSON; page requests redirect to `/login` (with `?next=`).
- Authenticated users visiting `/login` redirect to `/list`.

---

## 6. Feature Status

### Implemented
- Supabase Auth (login, callback, session middleware, protected `(app)` layout)
- Wishlist display (`/list`) with status toggling (`wanted` / `got`), deletion (with modal confirmation and Storage cleanup), custom category filter chips (including Uncategorized), and drag-to-reorder within the same priority (`@dnd-kit` + `wishes.position`)
- Add wish (`/add`) and edit wish (`/wish/[id]/edit`) with Zod validation and priority picker
- Photo upload with client-side compression and Supabase Storage (`wish-images`)
- Link auto-fill (`POST /api/link-preview`, `maxDuration = 30`) with SSRF protection, primary direct fetcher (10s timeout, 3 MB HTML limit, `cache: "no-store"`, up to 6 redirects, JSON-LD / Open Graph / Twitter Card / HTML fallback parsing), Microlink Pro fallback (`https://pro.microlink.io`, 15s timeout, server-side `MICROLINK_API_KEY`) on timeouts, errors, blocked HTTP statuses (`403`/`429`/`503`/`529`), CAPTCHA/anti-bot pages, or missing usable titles, bare-URL/share-text normalization, and a 32s client timeout guard in `WishForm`
- Settings page (`/settings`) with profile name/avatar upload & editing, default currency selector (`INR`, `USD`, `EUR`, `GBP`), custom category CRUD (Lucide icon + color picker, reassigning deleted category wishes to Uncategorized), and logout
- Sonner toast notifications, desktop `"N"` keyboard shortcut to add a wish, and smooth hover/press micro-animations
- Public wishlist sharing (`/share` management UI with category chips & counts, hide-prices/allow-comments toggles, copy/WhatsApp/mailto sharing, regenerate/disable link)
- Public read-only wishlist viewer (`/w/[slug]`) with owner header, server-enforced `hide_prices`, dynamic OpenGraph preview image (`/w/[slug]/opengraph-image`), and rate-limited visitor comments (`POST /api/public/comments`) visible & deletable in the owner's `/list`
- Responsive dark-mode navigation shell (desktop/tablet `Sidebar` + mobile `BottomTabBar`) tuned for tablet widths (`768–1024px`)
- Installable PWA via `@serwist/next` (`app/sw.ts`, `public/manifest.json`, `public/icons/*`, `/offline` fallback, and `InstallAppButton` in Sidebar and mobile Header)
- Public product landing page at `/` with auth-aware CTA (`Start your wishlist` → `/login` vs. `Open my wishlist` → `/list`), live interactive `/list` category-filter preview, `/add` link auto-fill demo, `/share` privacy-toggle live preview, and PWA capability highlights
- Accessibility & Lighthouse polish (skip-to-content link, `<main>` landmark, global `:focus-visible` accent rings, WCAG AA muted-text contrast improvements, Escape-key modal close, `decoding="async"` on images)
- Open-source GitHub links (landing header "Star on GitHub" pill, "Built in the open" section with View on GitHub & Contribute buttons, landing footer GitHub link, and Settings About/GitHub section)
- Privacy-first Google Analytics 4 (`@next/third-parties/google`, production-only via `NEXT_PUBLIC_GA_ID`, Google Consent Mode v2 dark-themed banner defaulting `analytics_storage` to `"denied"`, `/privacy` page with consent toggle, sanitized `/w/[slug]` page views, and typed custom events across auth, wishes, autofill, sharing, comments, PWA, and GitHub links)

### Planned / Placeholder
- Optional future enhancements (push notifications, gift-claiming, or multi-wishlist support)

---

## 7. Design System & Conventions

- **Theme:** Dark mode by default (`#0E0E10` background, `#1C1C1F` cards, `#2A2A30` borders, `#F5C842` primary yellow accent, warm `#C2410C -> #7F1D1D` header gradient).
- **Typography:** `font-display` (`Anton`, tight-tracked sentence-case headings) and `font-sans` (`Inter`, body/UI).
- **Priority colors:** `need-it-badly` (`#EF4444`), `want-so-bad` (`#F97316`), `would-be-nice` (`#F5C842`), `just-a-wish` (`#38BDF8`), `dream-big` (`#EC6B8B`).
- **Server Actions:** Return `{ error: string | null, ... }` objects, validate inputs with Zod, verify auth with `supabase.auth.getUser()`, scope queries with `.eq("user_id", user.id)`, and call `revalidatePath(...)`.

---

## 8. Recent Changes

- **2026-12-11:** Created `context.md` and added `.agents/rules/update-context.md` to keep `context.md` updated after completed prompts.
- **2026-12-11:** Completed Phase 8 — added full `/settings` (profile/avatar editor, INR/USD/EUR/GBP default currency selector, custom category CRUD with emoji/color pickers and Uncategorized reassignment, logout), custom category filter chips + `@dnd-kit` drag-to-reorder (`wishes.position` migration), Sonner toasts, desktop `N` shortcut, and hover/press animations.
- **2026-12-11:** Completed Phase 9 — built `/share` (selectable category chips with product counts, Hide prices / Allow commenting toggles, short-slug generation, Copy / WhatsApp / mailto sharing, regenerate & disable link), public `/w/[slug]` viewer with dynamic OpenGraph image for WhatsApp previews, rate-limited visitor comments (`POST /api/public/comments`), owner comment viewing/deletion on `/list`, and public profile RLS migration (`20261211_public_share_access.sql`).
- **2026-12-11:** Completed Phase 10 — turned WishNest into an installable PWA using `@serwist/next` + `serwist` (`app/sw.ts`, `public/manifest.json`, full PNG/maskable/Apple icon set in `public/icons/`, `/offline` fallback page, middleware exclusions), added `InstallAppButton` in Sidebar and mobile Header, improved tablet (`768–1024px`) layout spacing and grid columns, and applied accessibility & Lighthouse polish (skip link, `<main>`, global `:focus-visible` rings, contrast fixes, Escape-key handling).
- **2026-12-11:** Redesigned the `My wishlist` (`/list`) screen to match the reference design — replaced the boxed gradient header with a seamless terracotta vertical fade behind `Header` and frosted category chips, collapsed the top chrome into a single compact utility bar (status toggle, inline budget stat, expandable search, sort), and redesigned `WishCard` + `WishListSkeleton` with borderless `#1C1C1F` surfaces, solid high-contrast category pills, subtle priority dots, and sentence-case `Anton` headings.
- **2026-12-11:** Rolled the unified borderless design system across all remaining screens — unified `Sidebar` with `BottomTabBar`'s white active pill and sentence-case `WishNest` wordmark, warmed `dream-big` priority to `#EC6B8B`, redesigned `Add/Edit wish` (`WishForm`, `PriorityPicker`, `PhotoUploadField`, `WishFormSkeleton`) on pure `#0E0E10` with borderless `#1C1C1F` fields and solid photo dropzone, added a live wish thumbnail preview strip and flat access toggles to `/share`, and aligned `/w/[slug]`, `/settings`, `/login`, and `/offline` to the same visual language.
- **2026-12-11:** Fixed the profile dropdown clipping in `WishListClient` by removing `overflow-hidden` and adding `z-20` on the terracotta top-fade header wrapper.
- **2026-12-11:** Added `plan.md` at the repository root outlining the architecture, middleware changes, interactive product previews, and implementation checklist for a public WishNest product landing page at `/`.
- **2026-12-11:** Implemented the public WishNest product landing page at `/` (`app/page.tsx`, `components/landing/LandingPage.tsx`, `HeroWishlistPreview.tsx`, `LinkAutofillPreview.tsx`, `ShareControlsPreview.tsx`, `ProductArt.tsx`), opened `/` in `lib/supabase/middleware.ts` while keeping private routes protected, and added `color-scheme: dark`, yellow `::selection`, and `prefers-reduced-motion`-safe hero entrance styles in `app/globals.css`.
- **2026-12-11:** Renamed the app brand from **WishNest** to **Pinlist** across all app routes, metadata, OpenGraph images, landing page components, sidebar, PWA manifest/install prompts, share messages, `plan.md`, and `context.md`.
- **2026-12-14:** Enhanced image uploading with clear drag-and-drop dropzones, drop-to-replace overlays, and clipboard paste support in `PhotoUploadField`, added drag-and-drop avatar upload in `SettingsClient`, and updated `LoginForm`'s default post-login redirect to `/list`.
- **2026-12-17:** Fixed URL extraction reliability in `lib/link-preview.ts` and `components/wishes/WishForm.tsx` — raised HTML read cap to 3 MB (fixing Flipkart JSON-LD truncation), added `cache: "no-store"`, increased timeout to 10s and redirect limit to 6, improved currency/fallback price detection and anti-bot interstitial filtering, added bare-domain and mobile share-text URL extraction on paste, and fixed the `onChange` race that cleared the loading state on re-paste.
- **2026-12-17:** Added a Microlink Pro fallback for `/api/link-preview` on Vercel (`lib/link-preview.ts`, `app/api/link-preview/route.ts`, `components/wishes/WishForm.tsx`, `.env.local.example`) — keeps the SSRF-checked direct fetcher primary and falls back to `https://pro.microlink.io` (15s timeout, `x-api-key` from server-only `MICROLINK_API_KEY`, `cache: "no-store"`) only for validated public URLs on timeouts, errors, blocked statuses (`403`/`429`/`503`/`529`), CAPTCHA/anti-bot pages, or missing usable titles; filters block-page titles/images while preserving valid primary fields, adds structured logs without keys or query strings, sets route `maxDuration = 30`, and adds a 32s client timeout guard in `WishForm`.
- **2026-12-17:** Replaced all UI emojis with Lucide icons — added shared `CategoryIcon` and `PriorityIcon` components (`components/ui/CategoryIcon.tsx`, `components/ui/PriorityIcon.tsx`), replaced the Settings category emoji picker with a 24-icon Lucide grid (`CATEGORY_ICON_OPTIONS` + `normalizeCategoryIcon` mapping legacy DB emojis seamlessly without breaking existing Supabase rows), updated category/priority indicators across `WishListClient`, `WishCard`, `PriorityPicker`, `WishForm`, `ShareClient`, `PublicWishlistClient`, `SettingsClient`, `app/w/[slug]/opengraph-image.tsx`, and `supabase/schema.sql`.
- **2026-12-22:** Added open-source GitHub links across the landing page (header "Star on GitHub" pill, "Built in the open" section, footer) and `/settings`, plus privacy-first Google Analytics 4 via `@next/third-parties` with Google Consent Mode v2 (`CookieConsentBanner`, `/privacy` page + middleware access), sanitized `/w/[slug]` page tracking, and typed custom events in `lib/analytics.ts`.

# WishNest — Product Landing Page Plan (`plan.md`)

> Implementation blueprint for a public, anti-slop product landing page at `/` that shows what **WishNest** does using real product UI, plain copy, and the exact borderless dark + warm terracotta design system used across the app.

---

## 1. Goals & Product Positioning

- **Kind:** `software` (consumer wishlist web app / installable PWA)
- **What is sold / offered:** A personal wishlist web app where you save product links, organize wishes by category and priority, track your budget, and share a read-only link with friends and family—no account required for visitors.
- **Primary action (CTA):** `Start your wishlist` (links to `/login`; if already signed in, shows `Open my wishlist` → `/list`).
- **Secondary action:** `See how it works` (smooth anchor to `#product-walkthrough`) or `Try live demo` (optional read-only sample preview).
- **Anti-slop rules (non-negotiable):**
  - Show **real WishNest UI** built with actual HTML/Tailwind components (live interactive wish cards, category pills, link auto-fill preview, share thumbnail strip)—no generic stock illustrations, no fake 3D blobs, no `Sparkles` icons.
  - **No invented social proof** (no fake user counts, no made-up testimonials, no fake press logos).
  - **No nested `border border-border` boxes**—use surface contrast (`#0E0E10` canvas, `#1C1C1F` cards, `#232328` hover) matching the redesigned app.
  - **No violet/lavender** anywhere in the design. Stick strictly to `#0E0E10`, `#1C1C1F`, `#C83E1B` terracotta fade, `#F5C842` yellow CTA, and crisp white active pills.
  - **Typography:** `Anton` (`font-display`) in **sentence case** with `tracking-normal` (`0em`) for headlines; `Inter` (`font-sans`) for body and UI.
  - **Motion:** Clean CSS load entrance on the hero (`motion-reduce:animate-none`), subtle `2px` card hover lift, pill button press (`active:scale-[0.98]`), and optional lightweight interactive tabs/category filters in the live UI preview. No scroll-jacking, no fade-in-on-every-card, no tilted cards.

---

## 2. Routing, Auth & Middleware Changes

Currently `/` redirects immediately to `/list`, and logged-out users are redirected to `/login` by middleware.

1. **`lib/supabase/middleware.ts`**
   - Add `pathname === "/"` to `isPublicRoute` so logged-out visitors can view the landing page without being bounced to `/login`.
   - Keep `/list`, `/add`, `/wish/*`, `/share`, and `/settings` protected as before.
   - Keep logged-in users visiting `/login` redirecting to `/list`.
2. **`app/page.tsx`**
   - Convert from a bare `redirect("/list")` into the Landing Page Server Component.
   - Call `supabase.auth.getUser()` on the server (non-blocking if unauthenticated) and pass `isAuthenticated={Boolean(user)}` to the landing page header/CTA so signed-in users see `Open my wishlist` (`/list`) while signed-out visitors see `Log in` and `Start your wishlist` (`/login`).
   - Add proper SEO metadata (`title`, `description`, `openGraph`, `twitter`) tailored to the product landing page.

---

## 3. Page Architecture (Screen-by-Screen)

Keep every section focused on **one clear idea**, aligned to a single `max-w-6xl mx-auto px-5 sm:px-6 lg:px-8` container so left and right edges stay equal across all viewports (`1440`, `1024`, `768`, `390`).

### Section 0 — Top Navigation Bar (Minimal, Sticky/Clean)
- **Left:** `WishNest` wordmark (`font-display text-2xl` + small `#F5C842` dot—matching `Sidebar.tsx`).
- **Center (desktop):** 3 quiet anchor links: `Features` (`#features`), `Sharing` (`#sharing`), `Install app` (`#pwa`).
- **Right:**
  - Signed out: `Log in` (text link → `/login`) + `Start your wishlist` (yellow `#F5C842` pill button → `/login`).
  - Signed in: `Open my wishlist` (yellow `#F5C842` pill button → `/list`).

### Section 1 — Hero (First Screen, Above the Fold)
- **Background:** The signature seamless terracotta vertical fade at the top (`linear-gradient(180deg, #C83E1B 0%, rgba(168, 52, 22, 0.45) 48%, #0E0E10 100%)`), identical to `/list` and `/w/[slug]`.
- **Layout:** Asymmetric 2-column split on desktop (`lg:grid-cols-[1.05fr_0.95fr] lg:items-center gap-10`), stacked text-first on mobile.
- **Left column (Copy + Actions):**
  - `h1` (`font-display`, sentence case, `text-5xl sm:text-6xl lg:text-7xl leading-[0.98]`):
    `Your wishes in one place`
  - Subcopy (plain, 1–2 short sentences, `text-base sm:text-lg text-white/80 max-w-md`):
    `Save products from any store, sort them by how badly you want them, and send one clean link when birthdays or holidays come around.`
  - One hard product fact inline (quiet muted row, e.g., `Free to use · Paste any link to auto-fill · No login needed for friends`).
  - Actions (max 2):
    - Primary: `Start your wishlist` (`rounded-full bg-accent text-accent-foreground`)
    - Secondary: `See how it works` (`rounded-full bg-white/10 text-white backdrop-blur-md`)
- **Right column (Live Interactive Product Preview — the Hero Subject):**
  - A sleek, realistic **WishNest app frame** (styled like the actual `/list` screen—NOT a static placeholder image!) where visitors can actually **click the category filter pills** (`All`, `Home 🏠`, `Electronics 🎧`, `Books 📚`) and watch 3–4 realistic sample wish cards filter live!
  - Uses the exact borderless `#1C1C1F` card anatomy: crisp thumbnail, solid high-contrast category pill, 1-line title, 1-line note, formatted price (`₹2,499`, `₹8,990`), and quiet priority dot.
  - Note: Use clean, real product-style imagery or crisp SVG/CSS product visuals that always render reliably at every viewport (no broken external URLs).

### Section 2 — Paste a Link, Done (`#features` — Link Auto-Fill Showcase)
- **One idea:** Adding a wish takes seconds—paste a store URL and WishNest pulls the title, price, description, and product photo automatically.
- **Layout:** 2-column split (visual on left, copy on right on desktop; text-first on mobile).
- **Visual (Real UI Fragment):**
  - Interactive mini-demo of the `/add` screen: 2–3 clickable sample store pills (e.g., `"Headphones link"`, `"Desk lamp link"`, `"Coffee grinder link"`) that populate a realistic borderless `#1C1C1F` WishNest form preview showing the URL bar, auto-filled title/price/photo, and priority pills.
- **Copy:**
  - `h2`: `Paste a link, skip the typing`
  - 2 short bullet facts: automatic title/price/photo extraction, plus manual photo upload with instant browser compression for in-store finds.

### Section 3 — Organize Without Clutter (3-Column Feature Strip)
- **One idea:** Three concrete everyday capabilities, each paired with a tiny real UI fragment (not generic icon-in-a-box cards).
- **Layout:** 3 equal borderless `#1C1C1F` cards (`grid-cols-1 md:grid-cols-3 gap-5`):
  1. **Custom categories & drag-to-reorder** — miniature row of solid colored category pills + subtle reorder indicator.
  2. **Five priority levels & live budget** — compact priority dot list (`Need it badly` → `Dream big`) with inline total (`₹14,290 · 4 wishes`).
  3. **Wanted vs. Got it tracking** — miniature `Wanted` / `Got it` pill switch showing a fulfilled item cleanly archived.

### Section 4 — Share One Link, Keep Control (`#sharing`)
- **One idea:** Share your entire wishlist or just specific categories with a private link—hide prices if you prefer, and let friends leave notes without creating an account.
- **Layout:** 2-column split (copy + interactive toggle demo on left, live Share Preview Card on right).
- **Interactive UI Moment:**
  - Visitors can toggle **`Hide prices`** and **`Allow commenting`** switches on the landing page and watch the adjacent mini shared-wishlist card immediately hide/show prices and comment pills in real time!
  - Also includes the signature warm-gradient **product thumbnail strip** (`N products` + square thumbnails) from `/share` and one-tap WhatsApp / Email / Copy Link preview.

### Section 5 — Works Like an App Everywhere (`#pwa`)
- **One idea:** Installable PWA on iOS, Android, and desktop with offline fallback, keyboard shortcut (`N` to add), and multi-currency support (`INR`, `USD`, `EUR`, `GBP`).
- **Layout:** Clean single-row band on `#1C1C1F` (`rounded-3xl p-8 sm:p-10`) with concise copy on the left and a compact spec/platform strip on the right (`iOS & Android PWA`, `Multi-currency`, `Private by default`, `Keyboard shortcut N`).

### Section 6 — Final Call to Action & Minimal Footer
- **Close band:** Centered, generous whitespace, high-impact sentence-case `Anton` headline:
  - `h2`: `Ready for your next wish?`
  - Short 1-line subcopy: `Create your free list in under a minute.`
  - Primary yellow pill button: `Start your wishlist` → `/login` (or `Open my wishlist` → `/list`).
- **Footer:** Clean single-row border-top (`border-white/[0.06]`) with `WishNest` wordmark on the left and minimal links (`Log in`, `Features`, `Sharing`) on the right.

---

## 4. Proposed File Structure

Keep the landing page modular and cleanly separated from authenticated app components:

```text
app/
└── page.tsx                          # Server Component: checks auth, exports SEO metadata, renders <LandingPage />

components/
└── landing/
    ├── LandingPage.tsx               # Page shell: Navbar, Hero, Sections, Final CTA, Footer
    ├── HeroWishlistPreview.tsx       # Interactive live /list mockup (clickable category pills + real card layout)
    ├── LinkAutofillPreview.tsx       # Interactive /add link-paste demo with clickable sample items
    └── ShareControlsPreview.tsx      # Interactive /share toggle demo (Hide prices / Allow commenting live preview)
```

---

## 5. Step-by-Step Implementation Checklist

1. **Middleware & Root Route**
   - [ ] Update `lib/supabase/middleware.ts` to allow `/` in `isPublicRoute`.
   - [ ] Update `app/page.tsx` to check `supabase.auth.getUser()`, export landing page metadata, and render `<LandingPage isAuthenticated={Boolean(user)} />`.
2. **Build Interactive UI Preview Components (`components/landing/`)**
   - [ ] Create `HeroWishlistPreview.tsx` with realistic sample wishes, clickable category filter pills, and exact `WishCard` styling (solid category pills via `getPillTextColor`, borderless `#1C1C1F` rows, priority dots).
   - [ ] Create `LinkAutofillPreview.tsx` with 3 clickable product URLs that demonstrate instant field auto-fill.
   - [ ] Create `ShareControlsPreview.tsx` with working `Hide prices` and `Allow commenting` switches that live-update the preview card.
3. **Assemble `LandingPage.tsx`**
   - [ ] Build sticky/clean top navbar with `WishNest` wordmark and auth-aware CTA.
   - [ ] Build Hero section with seamless terracotta vertical fade (`#C83E1B` → `#0E0E10`) and equal container edges (`max-w-6xl`).
   - [ ] Build Link Auto-Fill, 3-Card Feature Strip, Share Control, PWA Strip, Final CTA, and Footer sections.
   - [ ] Verify mobile (`390px`), tablet (`768px`, `1024px`), and desktop (`1440px`) responsiveness, `44px` tap targets, and `motion-reduce` support.
4. **Verify & Document**
   - [ ] Run `npx tsc --noEmit` and `npm run lint`.
   - [ ] Verify `/` works both logged out (shows landing page) and logged in (shows `"Open my wishlist"` CTA without redirect loop).
   - [ ] Verify `/list`, `/add`, `/share`, `/settings` still redirect logged-out users to `/login`.
   - [ ] Update `context.md` with the new public `/` landing page route and `components/landing/` directory.


https://github.com/user-attachments/assets/247f75fa-8d4a-4a52-a1f7-0f5d75e55895

# Pinlist

Pinlist is a personal wishlist application for saving, organizing, and sharing the things you want. Create wishes with photos and product links, sort them by priority, track what you have received, and share selected categories through a public link.

## Features

- **Wishlist management** — Add, edit, delete, and mark wishes as wanted or received.
- **Flexible organization** — Create custom categories and reorder wishes by drag and drop.
- **Five priority levels** — From "Need it badly" to "Dream big."
- **Profile and currency settings** — Upload an avatar, update your name, and choose INR, USD, EUR, or GBP.
- **Product link previews** — Automatically fill wish details and metadata from supported product URLs.
- **Public sharing** — Share all categories or a selected set, with optional price hiding and visitor comments.
- **Open Graph previews** — Generate a social preview card for public wishlist links.
- **Responsive PWA** — Install Pinlist on desktop or mobile and use the offline fallback when disconnected.
- **Protected routes** — Supabase authentication keeps personal wishlist screens private.

## Tech Stack

- [Next.js 14](https://nextjs.org/) with the App Router
- [React 18](https://react.dev/) and [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Supabase](https://supabase.com/) for authentication, PostgreSQL, Row Level Security, and Storage
- [Serwist](https://serwist.pages.dev/) for PWA and service worker support
- `@dnd-kit` for sortable wishes
- React Hook Form and Zod for forms and validation
- Lucide React and Sonner for icons and notifications

## Getting Started

### Prerequisites

- Node.js 18 or newer
- npm
- A Supabase project

### 1. Clone and install

```bash
git clone https://github.com/manushi1224/wish_waves.git
cd wish_waves
npm install
```

### 2. Configure Supabase

Create a project in the [Supabase Dashboard](https://supabase.com/dashboard), then open **SQL Editor** and run the database scripts in this order:

1. `supabase/schema.sql`
2. `supabase/storage.sql`
3. `supabase/migrations/20261211_add_wish_position.sql`
4. `supabase/migrations/20261211_public_share_access.sql`

The schema creates profiles, categories, wishes, shares, comments, enums, indexes, and Row Level Security policies. It also creates the user's default profile and categories through a signup trigger.

To add demonstration wishes after creating a user account, run `supabase/seed.sql`.

### 3. Configure authentication

In Supabase, open **Authentication → URL Configuration** and set:

- **Site URL:** `http://localhost:3000`
- **Redirect URLs:** `http://localhost:3000/auth/callback`

For Google sign-in, enable the Google provider and configure its client ID and secret. The callback route also supports Supabase email confirmation links.

### 4. Configure environment variables

Copy the example file:

```bash
cp .env.local.example .env.local
```

Set the values from **Project Settings → API**:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-public-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

`NEXT_PUBLIC_SITE_URL` is optional. It is used for absolute Open Graph URLs and defaults to `http://localhost:3000` locally.

### 5. Start the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run Next.js ESLint checks |

## Project Structure

```text
app/
  (app)/          Authenticated wishlist, add, share, and settings pages
  api/            Link preview and public comment endpoints
  auth/callback/  Supabase OAuth and email confirmation callback
  w/[slug]/       Public shared wishlist pages and Open Graph previews
components/       Authentication, layout, landing, settings, sharing, and wish UI
lib/              Supabase clients, validation, storage, and server helpers
public/           PWA manifest and application icons
supabase/         Database schema, RLS policies, Storage setup, migrations, and seed data
types/            Supabase data types
```

## Deployment

Pinlist can be deployed to Vercel or any platform that supports Next.js.

Before deploying:

1. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the hosting environment.
2. Set `NEXT_PUBLIC_SITE_URL` to the public production URL.
3. Add the production auth callback URL to Supabase:
   `https://your-domain.com/auth/callback`
4. Update the Supabase Site URL and Google OAuth redirect configuration for the production domain.
5. Run `npm run build` to verify a production build.

## Database Notes

- Supabase Row Level Security protects user-owned profiles, categories, and wishes.
- Public sharing is limited by `shares` and public read policies.
- Wish images are stored in the public `wish-images` bucket.
- Uploads are restricted to each authenticated user's `<user_id>/` Storage folder.
- The public comment endpoint applies validation and IP-based rate limiting.

## Contributing

Contributions are welcome. For a focused change:

1. Create a feature branch.
2. Keep changes consistent with the existing App Router and Supabase patterns.
3. Run `npm run lint` and `npm run build`.
4. Open a pull request with a clear summary and testing notes.

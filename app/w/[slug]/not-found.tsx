import Link from "next/link";
import { Link2Off } from "lucide-react";

export default function PublicWishlistNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 text-white">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
          <Link2Off className="h-7 w-7" />
        </div>
        <h1 className="mt-5 font-display text-3xl tracking-wide text-white">
          LINK UNAVAILABLE
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          This wishlist link doesn&apos;t exist or has been disabled by its
          owner.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover"
        >
          Go to WishNest
        </Link>
      </div>
    </div>
  );
}

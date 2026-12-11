// Skeleton loading state matching the My List layout (mobile list + desktop grid)
export default function WishListSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading your wishlist">
      {/* Header skeleton */}
      <div className="h-32 w-full animate-pulse bg-card sm:h-36 md:rounded-2xl" />

      <div className="space-y-5 px-4 md:px-0">
        {/* Budget summary + Wanted / Got it toggle skeleton */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="h-14 w-full animate-pulse rounded-2xl bg-card sm:w-72" />
          <div className="h-11 w-full animate-pulse rounded-xl bg-card sm:w-52" />
        </div>

        {/* Category chips skeleton */}
        <div className="flex gap-2 overflow-hidden">
          <div className="h-9 w-16 shrink-0 animate-pulse rounded-full bg-card" />
          <div className="h-9 w-24 shrink-0 animate-pulse rounded-full bg-card" />
          <div className="h-9 w-28 shrink-0 animate-pulse rounded-full bg-card" />
          <div className="h-9 w-24 shrink-0 animate-pulse rounded-full bg-card" />
          <div className="h-9 w-32 shrink-0 animate-pulse rounded-full bg-card" />
        </div>

        {/* Search + sort toolbar skeleton */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="h-11 flex-1 animate-pulse rounded-xl bg-card" />
          <div className="h-11 w-full animate-pulse rounded-xl bg-card sm:w-52" />
        </div>

        {/* Cards grid skeleton (horizontal rows on mobile, 2 cols on tablet, 3-4 cols on desktop) */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-row gap-3.5 rounded-2xl border border-border bg-card p-3 sm:flex-col sm:gap-0 sm:p-0"
            >
              <div className="h-24 w-24 shrink-0 animate-pulse rounded-xl bg-zinc-800/80 sm:h-44 sm:w-full sm:rounded-b-none sm:rounded-t-2xl" />
              <div className="flex flex-1 flex-col justify-between gap-3 sm:p-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-5 w-20 animate-pulse rounded-full bg-zinc-800" />
                    <div className="h-5 w-14 animate-pulse rounded-md bg-zinc-800" />
                  </div>
                  <div className="h-4 w-3/4 animate-pulse rounded-md bg-zinc-800" />
                  <div className="h-3 w-full animate-pulse rounded-md bg-zinc-800/70" />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <div className="h-5 w-24 animate-pulse rounded-full bg-zinc-800" />
                  <div className="h-7 w-7 animate-pulse rounded-lg bg-zinc-800" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Skeleton loading state matching the streamlined My List layout
export default function WishListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your wishlist">
      {/* Seamless warm header + category chips skeleton */}
      <div className="space-y-4 px-5 pb-4 pt-6 sm:px-6 sm:pt-7 md:px-7">
        <div className="flex items-center justify-between gap-4">
          <div className="h-10 w-44 animate-pulse rounded-xl bg-card" />
          <div className="flex items-center gap-2.5">
            <div className="space-y-1.5">
              <div className="ml-auto h-3 w-12 animate-pulse rounded bg-card" />
              <div className="h-3.5 w-20 animate-pulse rounded bg-card" />
            </div>
            <div className="h-10 w-10 animate-pulse rounded-full bg-card" />
          </div>
        </div>

        <div className="flex gap-2 overflow-hidden">
          <div className="h-8 w-14 shrink-0 animate-pulse rounded-full bg-card" />
          <div className="h-8 w-28 shrink-0 animate-pulse rounded-full bg-card" />
          <div className="h-8 w-32 shrink-0 animate-pulse rounded-full bg-card" />
          <div className="h-8 w-24 shrink-0 animate-pulse rounded-full bg-card" />
        </div>
      </div>

      <div className="space-y-4 px-4 pt-1 sm:px-6 md:px-7">
        {/* Compact utility row skeleton */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-8 w-40 animate-pulse rounded-full bg-card" />
            <div className="h-4 w-28 animate-pulse rounded bg-card" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 animate-pulse rounded-full bg-card" />
            <div className="h-8 w-24 animate-pulse rounded-full bg-card" />
          </div>
        </div>

        {/* Borderless cards grid skeleton */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-row gap-3.5 rounded-2xl bg-card p-3 sm:flex-col sm:gap-0 sm:p-0"
            >
              <div className="h-[84px] w-[84px] shrink-0 animate-pulse rounded-xl bg-zinc-800/80 sm:h-44 sm:w-full sm:rounded-b-none sm:rounded-t-2xl" />
              <div className="flex flex-1 flex-col justify-between gap-2 sm:p-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-4 w-16 animate-pulse rounded-full bg-zinc-800" />
                    <div className="h-4 w-12 animate-pulse rounded-md bg-zinc-800" />
                  </div>
                  <div className="h-4 w-3/4 animate-pulse rounded-md bg-zinc-800" />
                  <div className="h-3 w-full animate-pulse rounded-md bg-zinc-800/70" />
                </div>
                <div className="flex items-center justify-between pt-0.5">
                  <div className="h-3 w-20 animate-pulse rounded-full bg-zinc-800" />
                  <div className="h-5 w-5 animate-pulse rounded-full bg-zinc-800" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

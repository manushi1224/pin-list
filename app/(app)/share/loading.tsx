export default function ShareLoading() {
  return (
    <div className="space-y-6 px-4 py-6 md:px-0 md:py-0">
      <div className="space-y-2">
        <div className="h-9 w-52 animate-pulse rounded-xl bg-card" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded-lg bg-card" />
      </div>

      <div className="space-y-5 rounded-2xl border border-border bg-card p-6">
        <div className="h-6 w-44 animate-pulse rounded-lg bg-zinc-800" />
        <div className="flex flex-wrap gap-2.5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-10 w-36 animate-pulse rounded-2xl bg-zinc-800"
            />
          ))}
        </div>
        <div className="space-y-3 border-t border-border pt-5">
          <div className="h-20 w-full animate-pulse rounded-2xl bg-zinc-800/80" />
          <div className="h-20 w-full animate-pulse rounded-2xl bg-zinc-800/80" />
        </div>
      </div>
    </div>
  );
}

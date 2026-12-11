export default function SettingsLoading() {
  return (
    <div className="space-y-6 px-4 py-6 md:px-0 md:py-0">
      <div className="space-y-2">
        <div className="h-9 w-40 animate-pulse rounded-xl bg-card" />
        <div className="h-4 w-72 animate-pulse rounded-lg bg-card" />
      </div>

      <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center gap-4">
          <div className="h-20 w-20 animate-pulse rounded-full bg-background" />
          <div className="space-y-2">
            <div className="h-8 w-32 animate-pulse rounded-xl bg-background" />
            <div className="h-3 w-48 animate-pulse rounded bg-background" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="h-11 animate-pulse rounded-xl bg-background" />
          <div className="h-11 animate-pulse rounded-xl bg-background" />
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-16 animate-pulse rounded-xl bg-background"
            />
          ))}
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <div className="h-7 w-44 animate-pulse rounded-lg bg-background" />
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-14 animate-pulse rounded-xl bg-background"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

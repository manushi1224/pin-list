export default function PublicWishlistLoading() {
  return (
    <div className="min-h-screen bg-background pb-16">
      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="h-36 w-full animate-pulse rounded-3xl bg-card" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-80 animate-pulse rounded-2xl border border-border bg-card"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

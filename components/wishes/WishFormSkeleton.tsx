export default function WishFormSkeleton() {
  return (
    <div className="mx-auto w-full max-w-2xl animate-pulse px-5 pb-10 pt-6 sm:px-6 md:px-7 md:pt-7">
      <div className="mb-6 space-y-3">
        <div className="h-4 w-24 rounded bg-card" />
        <div className="h-10 w-44 rounded-xl bg-card" />
      </div>

      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div className="h-4 w-20 rounded bg-card" />
          <div className="h-9 w-44 rounded-full bg-card" />
        </div>

        <div className="h-12 w-full rounded-2xl bg-card" />
        <div className="h-12 w-full rounded-2xl bg-card" />
        <div className="h-24 w-full rounded-2xl bg-card" />

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[1fr_10rem]">
          <div className="h-12 rounded-2xl bg-card" />
          <div className="h-12 rounded-2xl bg-card" />
        </div>

        <div className="h-36 w-full rounded-2xl bg-card" />

        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-9 w-28 rounded-full bg-card" />
          ))}
        </div>
      </div>
    </div>
  );
}

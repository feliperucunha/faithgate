/** Shown while a route's server components stream in. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 animate-pulse rounded-full bg-parchment-deep" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="h-32 animate-pulse rounded-[var(--radius-xl2)] bg-parchment-deep"
          />
        ))}
      </div>
    </div>
  );
}

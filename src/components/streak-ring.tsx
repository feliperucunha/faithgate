/**
 * A circular progress ring around the streak count.
 *
 * The ring fills across the current 7-day cycle — a full circle every week —
 * which gives a visible, achievable milestone at any streak length instead of
 * an arbitrary target that a 200-day reader has long since blown past.
 */
export function StreakRing({
  current,
  readToday,
  longest,
}: {
  current: number;
  readToday: boolean;
  longest: number;
}) {
  const withinWeek = current % 7 === 0 && current > 0 ? 7 : current % 7;
  const fraction = withinWeek / 7;

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dash = circumference * fraction;

  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden>
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="var(--color-parchment-deep)"
          strokeWidth="6"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="var(--color-amber-glow)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          className="transition-[stroke-dasharray] duration-700"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-2xl leading-none ${readToday ? "" : "opacity-40 grayscale"}`} aria-hidden>
          🔥
        </span>
        <span className="mt-0.5 font-serif text-xl font-semibold leading-none text-ink">
          {current}
        </span>
      </div>

      <span className="sr-only">
        {current}-day streak. Longest: {longest} days.
      </span>
    </div>
  );
}

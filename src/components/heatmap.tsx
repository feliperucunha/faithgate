import { formatDate } from "@/lib/dates";
import type { HeatmapDay } from "@/lib/streak";

/**
 * A 17-week activity grid, GitHub-style: one column per week, one square per
 * day, shaded by how many chapters were read. It makes consistency (and gaps)
 * visible at a glance, which is the point of tracking at all.
 */
export function Heatmap({ days }: { days: HeatmapDay[] }) {
  // The data arrives oldest-first; chunk it into columns of seven.
  const weeks: HeatmapDay[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  return (
    <div>
      <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar">
        {weeks.map((week, w) => (
          <div key={w} className="flex flex-col gap-1">
            {week.map((day) => (
              <span
                key={day.date}
                title={`${formatDate(day.date)} — ${day.count} ${day.count === 1 ? "chapter" : "chapters"}`}
                className={`h-3 w-3 rounded-[3px] ${levelClass(day.count)}`}
              />
            ))}
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs text-muted">
        <span>Less</span>
        {[0, 1, 2, 4, 8].map((n) => (
          <span key={n} className={`h-3 w-3 rounded-[3px] ${levelClass(n)}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}

/** Four intensity steps keeps the scale readable without a legend key. */
function levelClass(count: number) {
  if (count === 0) return "bg-parchment-deep";
  if (count === 1) return "bg-amber-glow/30";
  if (count <= 3) return "bg-amber-glow/55";
  if (count <= 6) return "bg-amber-glow/80";
  return "bg-amber-glow";
}

import { bookById } from "./books";
import { prisma } from "./db";
import { parsePlanRefs, type PassageRef } from "./plans";

// ---------------------------------------------------------------------------
// Reading-plan progress, shared by the dashboard and the plan pages.
//
// Plans here are *self-paced*: "today's reading" is the earliest day you
// haven't finished, not the day the calendar says you should be on. Missing a
// Tuesday shouldn't leave you permanently behind a schedule you can't catch —
// that's the single biggest reason people abandon a plan.
// ---------------------------------------------------------------------------

export type PlanProgress = {
  userPlanId: string;
  slug: string;
  title: string;
  emoji: string;
  dayCount: number;
  completedCount: number;
  startedAt: Date;
  completedAt: Date | null;
  /** The earliest unfinished day, or null when the plan is complete. */
  nextDay: { day: number; title: string; refs: PassageRef[] } | null;
};

export async function getPlanProgress(userId: string): Promise<PlanProgress[]> {
  const userPlans = await prisma.userPlan.findMany({
    where: { userId },
    orderBy: { startedAt: "desc" },
    include: {
      plan: { select: { slug: true, title: true, emoji: true, dayCount: true, id: true } },
      completedDays: { select: { day: true } },
    },
  });

  return Promise.all(
    userPlans.map(async (up) => {
      const done = new Set(up.completedDays.map((d) => d.day));

      // Scan for the first gap so that completing days out of order still
      // resolves to something sensible.
      let nextDayNumber: number | null = null;
      for (let day = 1; day <= up.plan.dayCount; day++) {
        if (!done.has(day)) {
          nextDayNumber = day;
          break;
        }
      }

      let nextDay: PlanProgress["nextDay"] = null;
      if (nextDayNumber !== null) {
        const row = await prisma.planDay.findUnique({
          where: { planId_day: { planId: up.plan.id, day: nextDayNumber } },
          select: { day: true, title: true, refs: true },
        });
        if (row) nextDay = { day: row.day, title: row.title, refs: parsePlanRefs(row.refs) };
      }

      return {
        userPlanId: up.id,
        slug: up.plan.slug,
        title: up.plan.title,
        emoji: up.plan.emoji,
        dayCount: up.plan.dayCount,
        completedCount: done.size,
        startedAt: up.startedAt,
        completedAt: up.completedAt,
        nextDay,
      };
    }),
  );
}

/** Turn a plan day's references into reader links. */
export function refLinks(refs: PassageRef[]) {
  return refs.flatMap((r) => {
    const book = bookById(r.bookId);
    if (!book) return [];
    return [
      {
        label: `${book.name} ${r.chapter}`,
        href: `/read/${book.slug}/${r.chapter}`,
        bookId: r.bookId,
        chapter: r.chapter,
      },
    ];
  });
}

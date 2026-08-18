import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LeavePlanButton, PlanDayRow, StartPlanButton } from "@/components/plans/plan-actions";
import { Badge, Card, LinkButton, ProgressBar } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { refLinks } from "@/lib/plan-progress";
import { parsePlanRefs } from "@/lib/plans";

/** How many days of a plan to show per page — a year-long plan needs paging. */
const PAGE_SIZE = 30;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const plan = await prisma.plan.findUnique({
    where: { slug },
    select: { title: true, description: true },
  });
  return plan
    ? { title: plan.title, description: plan.description }
    : { title: "Plan not found" };
}

export default async function PlanDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;

  const plan = await prisma.plan.findUnique({ where: { slug } });
  if (!plan) notFound();

  const user = await getCurrentUser();

  const userPlan = user
    ? await prisma.userPlan.findUnique({
        where: { userId_planId: { userId: user.id, planId: plan.id } },
        include: { completedDays: { select: { day: true } } },
      })
    : null;

  const completedDays = new Set(userPlan?.completedDays.map((d) => d.day) ?? []);

  // The next unfinished day drives both the "up next" marker and which page of
  // days we open on, so returning to a year-long plan lands in the right place.
  let nextDay: number | null = null;
  for (let day = 1; day <= plan.dayCount; day++) {
    if (!completedDays.has(day)) {
      nextDay = day;
      break;
    }
  }

  const totalPages = Math.ceil(plan.dayCount / PAGE_SIZE);
  const defaultPage = nextDay ? Math.floor((nextDay - 1) / PAGE_SIZE) + 1 : 1;
  const page = Math.min(
    Math.max(1, Number(pageParam) || defaultPage),
    Math.max(1, totalPages),
  );

  const days = await prisma.planDay.findMany({
    where: { planId: plan.id },
    orderBy: { day: "asc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const percent = Math.round((completedDays.size / plan.dayCount) * 100);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/plans" className="text-sm font-medium text-muted hover:text-ink">
        ← All plans
      </Link>

      <header className="mt-5">
        <div className="flex items-start gap-4">
          <span className="text-5xl" aria-hidden>{plan.emoji}</span>
          <div className="min-w-0">
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {plan.title}
            </h1>
            <p className="mt-1 text-sm text-muted">{plan.subtitle}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Badge tone="amber">{plan.dayCount} days</Badge>
              <Badge tone="neutral">{plan.category.replace(/-/g, " ")}</Badge>
            </div>
          </div>
        </div>

        <p className="mt-5 text-[0.95rem] leading-relaxed text-ink-soft">{plan.description}</p>
      </header>

      <Card className="mt-7 p-5">
        {!user ? (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-soft">
              Create a free account to start this plan and track your progress.
            </p>
            <LinkButton href={`/sign-up?next=${encodeURIComponent(`/plans/${slug}`)}`}>
              Get started
            </LinkButton>
          </div>
        ) : !userPlan ? (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-soft">
              Ready when you are — day one takes about ten minutes.
            </p>
            <StartPlanButton slug={slug} />
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-serif text-xl font-semibold text-ink">
                  {completedDays.size} of {plan.dayCount} days
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  {userPlan.completedAt
                    ? "Plan complete — well done."
                    : nextDay
                      ? `Up next: day ${nextDay}`
                      : "All caught up."}
                </p>
              </div>
              <span className="font-serif text-2xl font-semibold text-amber-deep">{percent}%</span>
            </div>
            <ProgressBar
              value={completedDays.size}
              total={plan.dayCount}
              tone={userPlan.completedAt ? "olive" : "amber"}
              className="mt-3"
            />
            <div className="mt-4 flex justify-end">
              <LeavePlanButton slug={slug} />
            </div>
          </>
        )}
      </Card>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-ink">Readings</h2>
          {totalPages > 1 ? (
            <span className="text-xs text-muted">
              Days {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, plan.dayCount)} of{" "}
              {plan.dayCount}
            </span>
          ) : null}
        </div>

        <div className="space-y-2.5">
          {days.map((day) => (
            <PlanDayRow
              key={day.id}
              slug={slug}
              day={day.day}
              title={day.title}
              completed={completedDays.has(day.day)}
              enrolled={Boolean(userPlan)}
              isNext={day.day === nextDay}
              links={refLinks(parsePlanRefs(day.refs))}
            />
          ))}
        </div>

        {totalPages > 1 ? (
          <nav className="mt-6 flex items-center justify-between" aria-label="Plan days pagination">
            {page > 1 ? (
              <Link
                href={`/plans/${slug}?page=${page - 1}`}
                className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink-soft hover:border-amber-glow hover:text-amber-deep"
              >
                ← Earlier days
              </Link>
            ) : (
              <span />
            )}
            <span className="text-sm text-muted">
              Page {page} of {totalPages}
            </span>
            {page < totalPages ? (
              <Link
                href={`/plans/${slug}?page=${page + 1}`}
                className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink-soft hover:border-amber-glow hover:text-amber-deep"
              >
                Later days →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";

import { StartPlanButton } from "@/components/plans/plan-actions";
import { Badge, Card, ProgressBar, SectionHeading } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPlanProgress } from "@/lib/plan-progress";

export const metadata: Metadata = {
  title: "Reading plans",
  description: "Structured Bible reading plans — whole-Bible, chronological, topical and devotional.",
};

const CATEGORY_LABELS: Record<string, string> = {
  "whole-bible": "Whole Bible",
  "new-testament": "New Testament",
  chronological: "Chronological",
  topical: "Topical",
  devotional: "Devotional",
};

export default async function PlansPage() {
  const user = await getCurrentUser();

  const [plans, progress] = await Promise.all([
    prisma.plan.findMany({
      orderBy: [{ category: "asc" }, { dayCount: "asc" }],
      include: { _count: { select: { userPlans: true } } },
    }),
    user ? getPlanProgress(user.id) : Promise.resolve([]),
  ]);

  const progressBySlug = new Map(progress.map((p) => [p.slug, p]));
  const active = progress.filter((p) => !p.completedAt);
  const finished = progress.filter((p) => p.completedAt);

  // Group the catalogue by category for a scannable browse experience.
  const byCategory = plans.reduce<Record<string, typeof plans>>((acc, plan) => {
    (acc[plan.category] ??= []).push(plan);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-9">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Reading plans
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Every plan is self-paced — your next reading is always the next one you haven&apos;t done,
          so a missed day never leaves you behind.
        </p>
      </header>

      {active.length > 0 ? (
        <section className="mb-12">
          <SectionHeading title="Your plans" />
          <div className="grid gap-4 sm:grid-cols-2">
            {active.map((plan) => (
              <Card key={plan.userPlanId} className="p-5">
                <div className="flex items-start gap-3">
                  <span className="text-2xl" aria-hidden>{plan.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/plans/${plan.slug}`}
                      className="font-serif text-base font-semibold text-ink hover:text-amber-deep"
                    >
                      {plan.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">
                      {plan.completedCount} of {plan.dayCount} days ·{" "}
                      {Math.round((plan.completedCount / plan.dayCount) * 100)}%
                    </p>
                    <ProgressBar
                      value={plan.completedCount}
                      total={plan.dayCount}
                      className="mt-2.5 h-1.5"
                    />
                    {plan.nextDay ? (
                      <p className="mt-2.5 text-sm text-ink-soft">
                        <span className="text-muted">Up next:</span> {plan.nextDay.title}
                      </p>
                    ) : null}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {finished.length > 0 ? (
        <section className="mb-12">
          <SectionHeading title="Completed" />
          <div className="flex flex-wrap gap-2">
            {finished.map((plan) => (
              <Link key={plan.userPlanId} href={`/plans/${plan.slug}`}>
                <Badge tone="olive">
                  {plan.emoji} {plan.title} ✓
                </Badge>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {Object.entries(byCategory).map(([category, list]) => (
        <section key={category} className="mb-11">
          <SectionHeading title={CATEGORY_LABELS[category] ?? category} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((plan) => {
              const enrolled = progressBySlug.get(plan.slug);
              return (
                <Card key={plan.id} className="flex flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-3xl" aria-hidden>{plan.emoji}</span>
                    <Badge tone="neutral">{plan.dayCount} days</Badge>
                  </div>

                  <Link
                    href={`/plans/${plan.slug}`}
                    className="mt-3 font-serif text-lg font-semibold leading-snug text-ink hover:text-amber-deep"
                  >
                    {plan.title}
                  </Link>
                  <p className="mt-1 text-sm text-muted">{plan.subtitle}</p>
                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-soft">
                    {plan.description}
                  </p>

                  <div className="mt-4 flex items-center gap-2 pt-1">
                    {enrolled ? (
                      <Link
                        href={`/plans/${plan.slug}`}
                        className="text-sm font-semibold text-amber-deep hover:underline"
                      >
                        {enrolled.completedAt ? "Completed ✓" : "Continue →"}
                      </Link>
                    ) : user ? (
                      <StartPlanButton slug={plan.slug} size="sm" label="Start plan" />
                    ) : (
                      <Link
                        href={`/sign-up?next=${encodeURIComponent(`/plans/${plan.slug}`)}`}
                        className="text-sm font-semibold text-amber-deep hover:underline"
                      >
                        Sign up to start →
                      </Link>
                    )}
                    {plan._count.userPlans > 0 ? (
                      <span className="ml-auto text-xs text-muted">
                        {plan._count.userPlans} reading
                      </span>
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

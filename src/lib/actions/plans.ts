"use server";

import { revalidatePath } from "next/cache";

import { syncAchievements } from "../achievements";
import { requireUser } from "../auth";
import { prisma } from "../db";
import { parsePlanRefs } from "../plans";
import { recordReading } from "../streak";

// ---------------------------------------------------------------------------
// Reading plan enrolment and day completion.
// ---------------------------------------------------------------------------

export async function startPlan(planSlug: string) {
  const user = await requireUser();

  const plan = await prisma.plan.findUnique({ where: { slug: planSlug }, select: { id: true } });
  if (!plan) return { ok: false as const, error: "That plan no longer exists." };

  await prisma.userPlan.upsert({
    where: { userId_planId: { userId: user.id, planId: plan.id } },
    create: { userId: user.id, planId: plan.id },
    update: {}, // already enrolled — starting again is a no-op, not a reset
  });

  revalidatePath("/plans");
  revalidatePath(`/plans/${planSlug}`);
  revalidatePath("/");
  return { ok: true as const };
}

/** Leave a plan and discard its progress. */
export async function leavePlan(planSlug: string) {
  const user = await requireUser();
  const plan = await prisma.plan.findUnique({ where: { slug: planSlug }, select: { id: true } });
  if (!plan) return { ok: false as const };

  await prisma.userPlan.deleteMany({ where: { userId: user.id, planId: plan.id } });

  revalidatePath("/plans");
  revalidatePath(`/plans/${planSlug}`);
  revalidatePath("/");
  return { ok: true as const };
}

export type PlanDayResult = {
  ok: boolean;
  completed: boolean;
  planFinished: boolean;
  streak?: { current: number; advanced: boolean };
  unlocked: { name: string; emoji: string; description: string }[];
  error?: string;
};

/**
 * Toggle a plan day as complete.
 *
 * Completing a day also marks every chapter it contains as read and counts
 * toward today's streak — finishing your plan for the day *is* reading.
 */
export async function togglePlanDay(planSlug: string, day: number): Promise<PlanDayResult> {
  const user = await requireUser();

  const plan = await prisma.plan.findUnique({
    where: { slug: planSlug },
    select: { id: true, dayCount: true },
  });
  if (!plan) return { ok: false, completed: false, planFinished: false, unlocked: [], error: "Plan not found." };

  const [userPlan, planDay] = await Promise.all([
    prisma.userPlan.findUnique({
      where: { userId_planId: { userId: user.id, planId: plan.id } },
      select: { id: true },
    }),
    prisma.planDay.findUnique({
      where: { planId_day: { planId: plan.id, day } },
      select: { id: true, refs: true },
    }),
  ]);

  if (!userPlan) return { ok: false, completed: false, planFinished: false, unlocked: [], error: "Start the plan first." };
  if (!planDay) return { ok: false, completed: false, planFinished: false, unlocked: [], error: "Unknown plan day." };

  const existing = await prisma.userPlanDay.findUnique({
    where: { userPlanId_day: { userPlanId: userPlan.id, day } },
    select: { id: true },
  });

  // --- un-complete -------------------------------------------------------
  if (existing) {
    await prisma.userPlanDay.delete({ where: { id: existing.id } });
    // The plan is no longer finished; clear the completion stamp.
    await prisma.userPlan.update({ where: { id: userPlan.id }, data: { completedAt: null } });
    revalidatePath(`/plans/${planSlug}`);
    revalidatePath("/");
    return { ok: true, completed: false, planFinished: false, unlocked: [] };
  }

  // --- complete ----------------------------------------------------------
  await prisma.userPlanDay.create({
    data: { userPlanId: userPlan.id, planDayId: planDay.id, day },
  });

  // Record each chapter of the day as read, skipping any already recorded.
  const refs = parsePlanRefs(planDay.refs);
  let newChapters = 0;
  for (const ref of refs) {
    const already = await prisma.chapterRead.findUnique({
      where: {
        userId_bookId_chapter: { userId: user.id, bookId: ref.bookId, chapter: ref.chapter },
      },
      select: { id: true },
    });
    if (!already) {
      await prisma.chapterRead.create({
        data: { userId: user.id, bookId: ref.bookId, chapter: ref.chapter },
      });
      newChapters++;
    }
  }

  const streak = await recordReading(user.id, user.timezone, newChapters);

  // Did that finish the whole plan?
  const completedCount = await prisma.userPlanDay.count({ where: { userPlanId: userPlan.id } });
  const planFinished = completedCount >= plan.dayCount;
  if (planFinished) {
    await prisma.userPlan.update({
      where: { id: userPlan.id },
      data: { completedAt: new Date() },
    });
  }

  const unlocked = await syncAchievements(user.id);

  revalidatePath(`/plans/${planSlug}`);
  revalidatePath("/plans");
  revalidatePath("/");
  revalidatePath("/profile");

  return {
    ok: true,
    completed: true,
    planFinished,
    streak: { current: streak.currentStreak, advanced: streak.advanced },
    unlocked: unlocked.map((a) => ({ name: a.name, emoji: a.emoji, description: a.description })),
  };
}

import { prisma } from "./db";
import { addDays, daysBetween, localDateString } from "./dates";

/** A streak survives one missed day if the user has a freeze banked. */
const MAX_FREEZES = 3;
/** Every N consecutive days, the user banks one freeze (up to MAX_FREEZES). */
const FREEZE_EARNED_EVERY = 7;

export type StreakState = {
  currentStreak: number;
  longestStreak: number;
  totalDaysRead: number;
  lastReadDate: string | null;
  freezesRemaining: number;
  /** True if the user has already recorded reading for their local today. */
  readToday: boolean;
  /** Set when this call actually advanced the streak (used to celebrate in the UI). */
  advanced: boolean;
  /** Set when a banked freeze was spent to cover exactly one missed day. */
  usedFreeze: boolean;
};

/**
 * Record reading activity for `userId` and roll the streak forward.
 *
 * Idempotent per local day: reading five chapters on one day counts the day
 * once for the streak, while still incrementing that day's chapter tally.
 *
 * The rules, in order of the gap since the last recorded day:
 *   gap 0  → already read today; nothing changes.
 *   gap 1  → consecutive day; streak + 1.
 *   gap 2  → exactly one day missed; spend a freeze if one is banked to keep
 *            the streak alive, otherwise restart at 1.
 *   gap >2 → streak is broken; restart at 1.
 */
export async function recordReading(
  userId: string,
  timezone: string,
  chapters = 1,
): Promise<StreakState> {
  const today = localDateString(timezone);

  // Upsert the per-day activity row (drives the heatmap and chapter tallies).
  const existingDay = await prisma.readingDay.findUnique({
    where: { userId_date: { userId, date: today } },
  });

  await prisma.readingDay.upsert({
    where: { userId_date: { userId, date: today } },
    create: { userId, date: today, chapterCount: chapters },
    update: { chapterCount: { increment: chapters } },
  });

  const streak = await prisma.streak.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });

  // The day was already counted — only the chapter tally moved.
  if (existingDay) {
    return {
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      totalDaysRead: streak.totalDaysRead,
      lastReadDate: streak.lastReadDate,
      freezesRemaining: streak.freezesRemaining,
      readToday: true,
      advanced: false,
      usedFreeze: false,
    };
  }

  const gap = streak.lastReadDate ? daysBetween(streak.lastReadDate, today) : null;

  let current: number;
  let freezes = streak.freezesRemaining;
  let usedFreeze = false;

  if (gap === null) {
    current = 1; // first ever reading day
  } else if (gap <= 0) {
    // Clock skew or a timezone change that moved "today" backwards; hold steady.
    current = Math.max(streak.currentStreak, 1);
  } else if (gap === 1) {
    current = streak.currentStreak + 1;
  } else if (gap === 2 && freezes > 0) {
    // One missed day, covered by a freeze: the streak continues unbroken.
    freezes -= 1;
    usedFreeze = true;
    current = streak.currentStreak + 1;
  } else {
    current = 1; // streak broken
  }

  // Bank a freeze at each weekly milestone.
  if (current > 0 && current % FREEZE_EARNED_EVERY === 0 && freezes < MAX_FREEZES) {
    freezes += 1;
  }

  const updated = await prisma.streak.update({
    where: { userId },
    data: {
      currentStreak: current,
      longestStreak: Math.max(current, streak.longestStreak),
      totalDaysRead: streak.totalDaysRead + 1,
      lastReadDate: today,
      freezesRemaining: freezes,
    },
  });

  return {
    currentStreak: updated.currentStreak,
    longestStreak: updated.longestStreak,
    totalDaysRead: updated.totalDaysRead,
    lastReadDate: updated.lastReadDate,
    freezesRemaining: updated.freezesRemaining,
    readToday: true,
    advanced: true,
    usedFreeze,
  };
}

/**
 * Read the streak for display *without* recording activity.
 *
 * The stored `currentStreak` is only correct as of `lastReadDate`, so this
 * lazily expires it: if the user hasn't read today or yesterday (and has no
 * freeze to cover the gap), the live streak they should see is 0. The row
 * itself is left untouched — the next `recordReading` reconciles it — so a
 * page view never writes to the database.
 */
export async function getStreak(userId: string, timezone: string): Promise<StreakState> {
  const today = localDateString(timezone);
  const streak = await prisma.streak.findUnique({ where: { userId } });

  if (!streak || !streak.lastReadDate) {
    return {
      currentStreak: 0,
      longestStreak: streak?.longestStreak ?? 0,
      totalDaysRead: streak?.totalDaysRead ?? 0,
      lastReadDate: null,
      freezesRemaining: streak?.freezesRemaining ?? 0,
      readToday: false,
      advanced: false,
      usedFreeze: false,
    };
  }

  const gap = daysBetween(streak.lastReadDate, today);
  // gap 0 = read today, 1 = read yesterday (still live, today is pending),
  // 2 = one day missed, survivable only with a banked freeze.
  const alive = gap <= 1 || (gap === 2 && streak.freezesRemaining > 0);

  return {
    currentStreak: alive ? streak.currentStreak : 0,
    longestStreak: streak.longestStreak,
    totalDaysRead: streak.totalDaysRead,
    lastReadDate: streak.lastReadDate,
    freezesRemaining: streak.freezesRemaining,
    readToday: gap === 0,
    advanced: false,
    usedFreeze: false,
  };
}

export type HeatmapDay = { date: string; count: number };

/** The last `days` local days, oldest first, for the activity heatmap. */
export async function getHeatmap(
  userId: string,
  timezone: string,
  days = 119,
): Promise<HeatmapDay[]> {
  const today = localDateString(timezone);
  const start = addDays(today, -(days - 1));

  const rows = await prisma.readingDay.findMany({
    where: { userId, date: { gte: start, lte: today } },
    select: { date: true, chapterCount: true },
  });

  const byDate = new Map(rows.map((r) => [r.date, r.chapterCount]));
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(start, i);
    return { date, count: byDate.get(date) ?? 0 };
  });
}

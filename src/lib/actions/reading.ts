"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "../auth";
import { bookById } from "../books";
import { prisma } from "../db";
import { recordReading } from "../streak";
import { syncAchievements, type AchievementDef } from "../achievements";

// ---------------------------------------------------------------------------
// Recording reading progress.
// ---------------------------------------------------------------------------

export type ReadResult = {
  ok: true;
  alreadyRead: boolean;
  streak: { current: number; longest: number; advanced: boolean; usedFreeze: boolean };
  unlocked: { name: string; emoji: string; description: string }[];
};

/**
 * Mark a chapter as read.
 *
 * Two separate ideas are updated here, and they are deliberately not the same:
 *   • ChapterRead — "I have read this chapter", recorded once, ever. Drives
 *     book completion bars.
 *   • recordReading — "I read *today*", recorded once per local day. Drives
 *     the streak and heatmap.
 *
 * Re-reading a chapter you already finished still counts toward today's
 * activity (it should — you still read), but doesn't double-count the chapter.
 */
export async function markChapterRead(bookId: number, chapter: number): Promise<ReadResult> {
  const user = await requireUser();

  const book = bookById(bookId);
  if (!book || chapter < 1 || chapter > book.chapterCount) {
    throw new Error(`Invalid chapter reference: book ${bookId}, chapter ${chapter}`);
  }

  const existing = await prisma.chapterRead.findUnique({
    where: { userId_bookId_chapter: { userId: user.id, bookId, chapter } },
    select: { id: true },
  });

  if (!existing) {
    await prisma.chapterRead.create({ data: { userId: user.id, bookId, chapter } });
  }

  const streak = await recordReading(user.id, user.timezone, existing ? 0 : 1);
  const unlocked: AchievementDef[] = await syncAchievements(user.id);

  revalidatePath("/");
  revalidatePath("/profile");
  revalidatePath(`/read/${book.slug}/${chapter}`);

  return {
    ok: true,
    alreadyRead: Boolean(existing),
    streak: {
      current: streak.currentStreak,
      longest: streak.longestStreak,
      advanced: streak.advanced,
      usedFreeze: streak.usedFreeze,
    },
    unlocked: unlocked.map((a) => ({ name: a.name, emoji: a.emoji, description: a.description })),
  };
}

/** Undo a chapter completion (the streak day itself is intentionally kept). */
export async function unmarkChapterRead(bookId: number, chapter: number) {
  const user = await requireUser();
  await prisma.chapterRead.deleteMany({ where: { userId: user.id, bookId, chapter } });

  const book = bookById(bookId);
  if (book) revalidatePath(`/read/${book.slug}/${chapter}`);
  revalidatePath("/");
  return { ok: true as const };
}

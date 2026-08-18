import { bookById } from "./books";
import { prisma } from "./db";

// ---------------------------------------------------------------------------
// Achievements.
//
// Each badge is a pure predicate over a small stats snapshot, so unlocking is
// a single pass with no per-badge queries. `syncAchievements` is called after
// any action that could move a counter and returns only the *newly* unlocked
// badges, which the UI turns into a celebration toast.
// ---------------------------------------------------------------------------

export type AchievementStats = {
  currentStreak: number;
  longestStreak: number;
  totalDaysRead: number;
  chaptersRead: number;
  notesWritten: number;
  highlightsMade: number;
  plansCompleted: number;
  postsShared: number;
  booksFinished: number;
};

export type AchievementDef = {
  key: string;
  name: string;
  description: string;
  emoji: string;
  /** Progress toward the badge, for the "3 / 7 days" bar on locked badges. */
  progress: (s: AchievementStats) => { value: number; target: number };
};

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    key: "first-light",
    name: "First Light",
    description: "Read your first chapter",
    emoji: "🌅",
    progress: (s) => ({ value: s.chaptersRead, target: 1 }),
  },
  {
    key: "week-one",
    name: "Faithful Week",
    description: "Keep a 7-day reading streak",
    emoji: "🔥",
    progress: (s) => ({ value: s.longestStreak, target: 7 }),
  },
  {
    key: "month-strong",
    name: "Steadfast",
    description: "Keep a 30-day reading streak",
    emoji: "💪",
    progress: (s) => ({ value: s.longestStreak, target: 30 }),
  },
  {
    key: "hundred-days",
    name: "Hundredfold",
    description: "Keep a 100-day reading streak",
    emoji: "🏆",
    progress: (s) => ({ value: s.longestStreak, target: 100 }),
  },
  {
    key: "chapters-25",
    name: "Well Read",
    description: "Read 25 chapters",
    emoji: "📚",
    progress: (s) => ({ value: s.chaptersRead, target: 25 }),
  },
  {
    key: "chapters-100",
    name: "Century",
    description: "Read 100 chapters",
    emoji: "💯",
    progress: (s) => ({ value: s.chaptersRead, target: 100 }),
  },
  {
    key: "book-finished",
    name: "Cover to Cover",
    description: "Finish an entire book of the Bible",
    emoji: "📗",
    progress: (s) => ({ value: s.booksFinished, target: 1 }),
  },
  {
    key: "books-5",
    name: "Librarian",
    description: "Finish five books of the Bible",
    emoji: "🗂️",
    progress: (s) => ({ value: s.booksFinished, target: 5 }),
  },
  {
    key: "first-note",
    name: "Pen in Hand",
    description: "Write your first note",
    emoji: "✍️",
    progress: (s) => ({ value: s.notesWritten, target: 1 }),
  },
  {
    key: "notes-25",
    name: "Student of the Word",
    description: "Write 25 notes",
    emoji: "🎓",
    progress: (s) => ({ value: s.notesWritten, target: 25 }),
  },
  {
    key: "first-highlight",
    name: "Marked",
    description: "Highlight your first verse",
    emoji: "🖍️",
    progress: (s) => ({ value: s.highlightsMade, target: 1 }),
  },
  {
    key: "highlights-50",
    name: "Illuminated",
    description: "Highlight 50 verses",
    emoji: "✨",
    progress: (s) => ({ value: s.highlightsMade, target: 50 }),
  },
  {
    key: "plan-complete",
    name: "Finisher",
    description: "Complete a reading plan",
    emoji: "🎯",
    progress: (s) => ({ value: s.plansCompleted, target: 1 }),
  },
  {
    key: "community-voice",
    name: "Encourager",
    description: "Share five posts with the community",
    emoji: "🤝",
    progress: (s) => ({ value: s.postsShared, target: 5 }),
  },
  {
    key: "days-365",
    name: "A Year in the Word",
    description: "Read on 365 separate days",
    emoji: "👑",
    progress: (s) => ({ value: s.totalDaysRead, target: 365 }),
  },
];

export async function getAchievementStats(userId: string): Promise<AchievementStats> {
  const [streak, chaptersRead, notesWritten, highlightsMade, plansCompleted, postsShared, byBook] =
    await Promise.all([
      prisma.streak.findUnique({ where: { userId } }),
      prisma.chapterRead.count({ where: { userId } }),
      prisma.note.count({ where: { userId } }),
      prisma.highlight.count({ where: { userId } }),
      prisma.userPlan.count({ where: { userId, completedAt: { not: null } } }),
      prisma.post.count({ where: { userId } }),
      prisma.chapterRead.groupBy({ by: ["bookId"], where: { userId }, _count: { _all: true } }),
    ]);

  // A book counts as finished when the user has read as many distinct chapters
  // as the book contains.
  const booksFinished = byBook.filter(
    (row) => row._count._all >= (bookById(row.bookId)?.chapterCount ?? Infinity),
  ).length;

  return {
    currentStreak: streak?.currentStreak ?? 0,
    longestStreak: streak?.longestStreak ?? 0,
    totalDaysRead: streak?.totalDaysRead ?? 0,
    chaptersRead,
    notesWritten,
    highlightsMade,
    plansCompleted,
    postsShared,
    booksFinished,
  };
}

/**
 * Unlock any newly earned achievements. Returns the definitions that were
 * unlocked by *this* call so the caller can celebrate them.
 */
export async function syncAchievements(userId: string): Promise<AchievementDef[]> {
  const stats = await getAchievementStats(userId);
  const existing = await prisma.achievement.findMany({
    where: { userId },
    select: { key: true },
  });
  const owned = new Set(existing.map((a) => a.key));

  const newlyEarned = ACHIEVEMENTS.filter((a) => {
    if (owned.has(a.key)) return false;
    const { value, target } = a.progress(stats);
    return value >= target;
  });

  // Upsert rather than createMany: it is idempotent (so a double-submit can't
  // fail on the unique constraint) and portable across SQLite and Postgres.
  for (const badge of newlyEarned) {
    await prisma.achievement.upsert({
      where: { userId_key: { userId, key: badge.key } },
      create: { userId, key: badge.key },
      update: {},
    });
  }

  return newlyEarned;
}

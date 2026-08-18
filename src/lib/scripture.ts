import { bookById, bookByName, type BookMeta } from "./books";
import { prisma } from "./db";

// ---------------------------------------------------------------------------
// Reading and searching the seeded scripture text.
// ---------------------------------------------------------------------------

export type VerseRow = { number: number; text: string };

export async function getChapter(bookId: number, chapter: number): Promise<VerseRow[]> {
  return prisma.verse.findMany({
    where: { bookId, chapter },
    orderBy: { number: "asc" },
    select: { number: true, text: true },
  });
}

/** A contiguous verse range, used for quoted passages on notes and posts. */
export async function getPassage(
  bookId: number,
  chapter: number,
  verseStart?: number | null,
  verseEnd?: number | null,
): Promise<VerseRow[]> {
  if (!verseStart) return getChapter(bookId, chapter);
  return prisma.verse.findMany({
    where: {
      bookId,
      chapter,
      number: { gte: verseStart, lte: verseEnd ?? verseStart },
    },
    orderBy: { number: "asc" },
    select: { number: true, text: true },
  });
}

/** "John 3:16", "John 3:16–18", "John 3". */
export function formatReference(
  bookId: number | null | undefined,
  chapter?: number | null,
  verseStart?: number | null,
  verseEnd?: number | null,
): string {
  if (!bookId || !chapter) return "";
  const book = bookById(bookId);
  if (!book) return "";
  if (!verseStart) return `${book.name} ${chapter}`;
  if (!verseEnd || verseEnd === verseStart) return `${book.name} ${chapter}:${verseStart}`;
  return `${book.name} ${chapter}:${verseStart}–${verseEnd}`;
}

export type SearchHit = {
  book: BookMeta;
  chapter: number;
  number: number;
  text: string;
};

export type SearchResult = {
  /** Set when the query looked like a reference ("john 3:16") rather than words. */
  reference: { book: BookMeta; chapter: number; verse?: number } | null;
  hits: SearchHit[];
  total: number;
};

/**
 * Try to read the query as a scripture reference: "john 3", "1 cor 13:4",
 * "psalm 23". Returns null when it clearly isn't one, so the caller falls
 * through to full-text search.
 */
export function parseReference(query: string) {
  const match = query.trim().match(/^(\d?\s*[a-z]+(?:\s+[a-z]+)*)\.?\s*(\d+)(?::(\d+))?$/i);
  if (!match) return null;

  const book = bookByName(match[1]);
  if (!book) return null;

  const chapter = Number(match[2]);
  if (chapter < 1 || chapter > book.chapterCount) return null;

  const verse = match[3] ? Number(match[3]) : undefined;
  return { book, chapter, verse };
}

/**
 * Full-text search over the seeded verses.
 *
 * Uses a plain `contains` filter, which Prisma compiles to SQL LIKE. Across
 * 31,100 rows that is comfortably fast on both SQLite and Postgres for an app
 * of this size; if the corpus or traffic grew, this is the one function to
 * swap for a dedicated index (SQLite FTS5 or Postgres tsvector).
 */
export async function searchScripture(
  rawQuery: string,
  options: { testament?: "OT" | "NT"; bookId?: number; limit?: number; offset?: number } = {},
): Promise<SearchResult> {
  const query = rawQuery.trim();
  if (query.length < 2) return { reference: null, hits: [], total: 0 };

  const reference = parseReference(query);
  const { testament, bookId, limit = 25, offset = 0 } = options;

  const where = {
    text: { contains: query },
    ...(bookId ? { bookId } : {}),
    ...(testament ? { book: { testament } } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.verse.findMany({
      where,
      orderBy: [{ bookId: "asc" }, { chapter: "asc" }, { number: "asc" }],
      take: limit,
      skip: offset,
      select: { bookId: true, chapter: true, number: true, text: true },
    }),
    prisma.verse.count({ where }),
  ]);

  const hits: SearchHit[] = rows.flatMap((r) => {
    const book = bookById(r.bookId);
    return book ? [{ book, chapter: r.chapter, number: r.number, text: r.text }] : [];
  });

  return { reference, hits, total };
}

// ---------------------------------------------------------------------------
// Verse of the day
// ---------------------------------------------------------------------------

/**
 * A curated rotation of well-loved verses. Chosen deterministically from the
 * calendar date, so everyone opening the app on the same day sees the same
 * verse — and no database table or cron job is needed.
 */
const VERSE_OF_THE_DAY = [
  "John 3:16", "Psalms 23:1", "Proverbs 3:5", "Philippians 4:13", "Romans 8:28",
  "Joshua 1:9", "Isaiah 41:10", "Jeremiah 29:11", "Matthew 6:33", "Psalms 46:1",
  "2 Corinthians 5:17", "Galatians 5:22", "Hebrews 11:1", "1 Corinthians 13:4",
  "Ephesians 2:8", "Psalms 119:105", "Isaiah 40:31", "Matthew 11:28", "John 14:6",
  "Romans 12:2", "Philippians 4:6", "1 Peter 5:7", "Psalms 27:1", "Lamentations 3:22",
  "Micah 6:8", "James 1:2", "Colossians 3:23", "Deuteronomy 31:6", "Psalms 34:8",
  "Proverbs 16:3", "1 John 4:19", "Matthew 5:16", "Romans 15:13", "Psalms 91:1",
  "Isaiah 53:5", "John 15:5", "2 Timothy 1:7", "Hebrews 12:1", "Psalms 37:4",
  "Ecclesiastes 3:1", "Nahum 1:7", "Zephaniah 3:17", "Psalms 121:1", "Matthew 28:19",
  "Acts 1:8", "Romans 5:8", "Ephesians 6:10", "1 Thessalonians 5:16", "Psalms 139:14",
  "Isaiah 26:3", "John 1:1", "Genesis 1:1", "Revelation 21:4", "Psalms 51:10",
  "Proverbs 4:23", "Luke 6:31", "Galatians 2:20", "Titus 3:5", "1 Corinthians 10:13",
  "Psalms 145:18",
];

export type DailyVerse = {
  reference: string;
  text: string;
  book: BookMeta;
  chapter: number;
  verse: number;
};

/** The verse for a given YYYY-MM-DD date. */
export async function getVerseOfTheDay(date: string): Promise<DailyVerse | null> {
  // Days since the epoch gives a stable, evenly advancing index.
  const dayNumber = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  const raw = VERSE_OF_THE_DAY[Math.abs(dayNumber) % VERSE_OF_THE_DAY.length];

  const [, bookName, chapterStr, verseStr] = raw.match(/^(.+?)\s+(\d+):(\d+)$/) ?? [];
  const book = bookName ? bookByName(bookName) : undefined;
  if (!book) return null;

  const chapter = Number(chapterStr);
  const verse = Number(verseStr);

  const row = await prisma.verse.findUnique({
    where: { bookId_chapter_number: { bookId: book.id, chapter, number: verse } },
    select: { text: true },
  });
  if (!row) return null;

  return {
    reference: `${book.name} ${chapter}:${verse}`,
    text: row.text,
    book,
    chapter,
    verse,
  };
}

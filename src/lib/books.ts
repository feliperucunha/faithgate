// ---------------------------------------------------------------------------
// The 66-book Protestant canon, generated from the public-domain KJV source
// text so names and chapter counts always match the seeded database exactly.
//
// Keeping this in code (rather than only in the DB) lets reading-plan
// definitions, URL parsing and the book picker work without a query.
// ---------------------------------------------------------------------------

export type Testament = "OT" | "NT";

export interface BookMeta {
  /** Canonical order, 1 (Genesis) – 66 (Revelation). Matches Book.id in the DB. */
  id: number;
  name: string;
  /** URL segment used by the reader, e.g. /read/1-corinthians/13 */
  slug: string;
  abbrev: string;
  testament: Testament;
  chapterCount: number;
}

export const BOOKS: BookMeta[] = [
  { id: 1, name: "Genesis", slug: "genesis", abbrev: "gn", testament: "OT", chapterCount: 50 },
  { id: 2, name: "Exodus", slug: "exodus", abbrev: "ex", testament: "OT", chapterCount: 40 },
  { id: 3, name: "Leviticus", slug: "leviticus", abbrev: "lv", testament: "OT", chapterCount: 27 },
  { id: 4, name: "Numbers", slug: "numbers", abbrev: "nm", testament: "OT", chapterCount: 36 },
  { id: 5, name: "Deuteronomy", slug: "deuteronomy", abbrev: "dt", testament: "OT", chapterCount: 34 },
  { id: 6, name: "Joshua", slug: "joshua", abbrev: "js", testament: "OT", chapterCount: 24 },
  { id: 7, name: "Judges", slug: "judges", abbrev: "jud", testament: "OT", chapterCount: 21 },
  { id: 8, name: "Ruth", slug: "ruth", abbrev: "rt", testament: "OT", chapterCount: 4 },
  { id: 9, name: "1 Samuel", slug: "1-samuel", abbrev: "1sm", testament: "OT", chapterCount: 31 },
  { id: 10, name: "2 Samuel", slug: "2-samuel", abbrev: "2sm", testament: "OT", chapterCount: 24 },
  { id: 11, name: "1 Kings", slug: "1-kings", abbrev: "1kgs", testament: "OT", chapterCount: 22 },
  { id: 12, name: "2 Kings", slug: "2-kings", abbrev: "2kgs", testament: "OT", chapterCount: 25 },
  { id: 13, name: "1 Chronicles", slug: "1-chronicles", abbrev: "1ch", testament: "OT", chapterCount: 29 },
  { id: 14, name: "2 Chronicles", slug: "2-chronicles", abbrev: "2ch", testament: "OT", chapterCount: 36 },
  { id: 15, name: "Ezra", slug: "ezra", abbrev: "ezr", testament: "OT", chapterCount: 10 },
  { id: 16, name: "Nehemiah", slug: "nehemiah", abbrev: "ne", testament: "OT", chapterCount: 13 },
  { id: 17, name: "Esther", slug: "esther", abbrev: "et", testament: "OT", chapterCount: 10 },
  { id: 18, name: "Job", slug: "job", abbrev: "job", testament: "OT", chapterCount: 42 },
  { id: 19, name: "Psalms", slug: "psalms", abbrev: "ps", testament: "OT", chapterCount: 150 },
  { id: 20, name: "Proverbs", slug: "proverbs", abbrev: "prv", testament: "OT", chapterCount: 31 },
  { id: 21, name: "Ecclesiastes", slug: "ecclesiastes", abbrev: "ec", testament: "OT", chapterCount: 12 },
  { id: 22, name: "Song of Solomon", slug: "song-of-solomon", abbrev: "so", testament: "OT", chapterCount: 8 },
  { id: 23, name: "Isaiah", slug: "isaiah", abbrev: "is", testament: "OT", chapterCount: 66 },
  { id: 24, name: "Jeremiah", slug: "jeremiah", abbrev: "jr", testament: "OT", chapterCount: 52 },
  { id: 25, name: "Lamentations", slug: "lamentations", abbrev: "lm", testament: "OT", chapterCount: 5 },
  { id: 26, name: "Ezekiel", slug: "ezekiel", abbrev: "ez", testament: "OT", chapterCount: 48 },
  { id: 27, name: "Daniel", slug: "daniel", abbrev: "dn", testament: "OT", chapterCount: 12 },
  { id: 28, name: "Hosea", slug: "hosea", abbrev: "ho", testament: "OT", chapterCount: 14 },
  { id: 29, name: "Joel", slug: "joel", abbrev: "jl", testament: "OT", chapterCount: 3 },
  { id: 30, name: "Amos", slug: "amos", abbrev: "am", testament: "OT", chapterCount: 9 },
  { id: 31, name: "Obadiah", slug: "obadiah", abbrev: "ob", testament: "OT", chapterCount: 1 },
  { id: 32, name: "Jonah", slug: "jonah", abbrev: "jn", testament: "OT", chapterCount: 4 },
  { id: 33, name: "Micah", slug: "micah", abbrev: "mi", testament: "OT", chapterCount: 7 },
  { id: 34, name: "Nahum", slug: "nahum", abbrev: "na", testament: "OT", chapterCount: 3 },
  { id: 35, name: "Habakkuk", slug: "habakkuk", abbrev: "hk", testament: "OT", chapterCount: 3 },
  { id: 36, name: "Zephaniah", slug: "zephaniah", abbrev: "zp", testament: "OT", chapterCount: 3 },
  { id: 37, name: "Haggai", slug: "haggai", abbrev: "hg", testament: "OT", chapterCount: 2 },
  { id: 38, name: "Zechariah", slug: "zechariah", abbrev: "zc", testament: "OT", chapterCount: 14 },
  { id: 39, name: "Malachi", slug: "malachi", abbrev: "ml", testament: "OT", chapterCount: 4 },
  { id: 40, name: "Matthew", slug: "matthew", abbrev: "mt", testament: "NT", chapterCount: 28 },
  { id: 41, name: "Mark", slug: "mark", abbrev: "mk", testament: "NT", chapterCount: 16 },
  { id: 42, name: "Luke", slug: "luke", abbrev: "lk", testament: "NT", chapterCount: 24 },
  { id: 43, name: "John", slug: "john", abbrev: "jo", testament: "NT", chapterCount: 21 },
  { id: 44, name: "Acts", slug: "acts", abbrev: "act", testament: "NT", chapterCount: 28 },
  { id: 45, name: "Romans", slug: "romans", abbrev: "rm", testament: "NT", chapterCount: 16 },
  { id: 46, name: "1 Corinthians", slug: "1-corinthians", abbrev: "1co", testament: "NT", chapterCount: 16 },
  { id: 47, name: "2 Corinthians", slug: "2-corinthians", abbrev: "2co", testament: "NT", chapterCount: 13 },
  { id: 48, name: "Galatians", slug: "galatians", abbrev: "gl", testament: "NT", chapterCount: 6 },
  { id: 49, name: "Ephesians", slug: "ephesians", abbrev: "eph", testament: "NT", chapterCount: 6 },
  { id: 50, name: "Philippians", slug: "philippians", abbrev: "ph", testament: "NT", chapterCount: 4 },
  { id: 51, name: "Colossians", slug: "colossians", abbrev: "cl", testament: "NT", chapterCount: 4 },
  { id: 52, name: "1 Thessalonians", slug: "1-thessalonians", abbrev: "1ts", testament: "NT", chapterCount: 5 },
  { id: 53, name: "2 Thessalonians", slug: "2-thessalonians", abbrev: "2ts", testament: "NT", chapterCount: 3 },
  { id: 54, name: "1 Timothy", slug: "1-timothy", abbrev: "1tm", testament: "NT", chapterCount: 6 },
  { id: 55, name: "2 Timothy", slug: "2-timothy", abbrev: "2tm", testament: "NT", chapterCount: 4 },
  { id: 56, name: "Titus", slug: "titus", abbrev: "tt", testament: "NT", chapterCount: 3 },
  { id: 57, name: "Philemon", slug: "philemon", abbrev: "phm", testament: "NT", chapterCount: 1 },
  { id: 58, name: "Hebrews", slug: "hebrews", abbrev: "hb", testament: "NT", chapterCount: 13 },
  { id: 59, name: "James", slug: "james", abbrev: "jm", testament: "NT", chapterCount: 5 },
  { id: 60, name: "1 Peter", slug: "1-peter", abbrev: "1pe", testament: "NT", chapterCount: 5 },
  { id: 61, name: "2 Peter", slug: "2-peter", abbrev: "2pe", testament: "NT", chapterCount: 3 },
  { id: 62, name: "1 John", slug: "1-john", abbrev: "1jo", testament: "NT", chapterCount: 5 },
  { id: 63, name: "2 John", slug: "2-john", abbrev: "2jo", testament: "NT", chapterCount: 1 },
  { id: 64, name: "3 John", slug: "3-john", abbrev: "3jo", testament: "NT", chapterCount: 1 },
  { id: 65, name: "Jude", slug: "jude", abbrev: "jd", testament: "NT", chapterCount: 1 },
  { id: 66, name: "Revelation", slug: "revelation", abbrev: "re", testament: "NT", chapterCount: 22 },
];

export const OLD_TESTAMENT = BOOKS.filter((b) => b.testament === "OT");
export const NEW_TESTAMENT = BOOKS.filter((b) => b.testament === "NT");

export const TOTAL_CHAPTERS = BOOKS.reduce((sum, b) => sum + b.chapterCount, 0);

const BY_ID = new Map(BOOKS.map((b) => [b.id, b]));
const BY_SLUG = new Map(BOOKS.map((b) => [b.slug, b]));
/** Lower-cased lookup covering full names and abbreviations, for search parsing. */
const BY_NAME = new Map<string, BookMeta>();
for (const b of BOOKS) {
  BY_NAME.set(b.name.toLowerCase(), b);
  BY_NAME.set(b.abbrev.toLowerCase(), b);
  BY_NAME.set(b.slug, b);
  BY_NAME.set(b.slug.replace(/-/g, " "), b);
}

export function bookById(id: number): BookMeta | undefined {
  return BY_ID.get(id);
}

export function bookBySlug(slug: string): BookMeta | undefined {
  return BY_SLUG.get(slug.toLowerCase());
}

/** Tolerant lookup: "1 cor", "1corinthians", "First Corinthians" all resolve. */
export function bookByName(raw: string): BookMeta | undefined {
  const key = raw.trim().toLowerCase().replace(/\./g, "");
  const direct = BY_NAME.get(key) ?? BY_NAME.get(key.replace(/\s+/g, "-"));
  if (direct) return direct;

  const normalised = key
    .replace(/^first\s+/, "1 ")
    .replace(/^second\s+/, "2 ")
    .replace(/^third\s+/, "3 ")
    .replace(/^([123])\s*/, "$1 ")
    .replace(/\s+/g, " ");
  const byNorm = BY_NAME.get(normalised) ?? BY_NAME.get(normalised.replace(/\s+/g, "-"));
  if (byNorm) return byNorm;

  // Prefix match ("phil" -> Philippians, "rev" -> Revelation).
  const compact = normalised.replace(/\s+/g, "");
  return BOOKS.find((b) => b.name.toLowerCase().replace(/\s+/g, "").startsWith(compact));
}

/** The chapter that follows the given one, or null at the end of Revelation. */
export function nextChapter(bookId: number, chapter: number) {
  const book = bookById(bookId);
  if (!book) return null;
  if (chapter < book.chapterCount) return { book, chapter: chapter + 1 };
  const next = bookById(bookId + 1);
  return next ? { book: next, chapter: 1 } : null;
}

/** The chapter before the given one, or null at the start of Genesis. */
export function prevChapter(bookId: number, chapter: number) {
  const book = bookById(bookId);
  if (!book) return null;
  if (chapter > 1) return { book, chapter: chapter - 1 };
  const prev = bookById(bookId - 1);
  return prev ? { book: prev, chapter: prev.chapterCount } : null;
}

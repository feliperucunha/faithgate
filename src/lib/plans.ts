import { BOOKS, bookByName, bookById, NEW_TESTAMENT } from "./books";

// ---------------------------------------------------------------------------
// Reading plans.
//
// Plans are *defined here in code* and pushed into the database by the seed
// script. Keeping the definitions in TypeScript means a plan is a small
// declarative object (or a generator over the canon) rather than thousands of
// hand-written rows, and re-seeding stays idempotent.
// ---------------------------------------------------------------------------

/** A single passage in a plan day. Chapter-level granularity throughout. */
export type PassageRef = { bookId: number; chapter: number };

export type PlanDayDefinition = { day: number; title: string; refs: PassageRef[] };

export type PlanDefinition = {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: "whole-bible" | "new-testament" | "chronological" | "topical" | "devotional";
  emoji: string;
  days: PlanDayDefinition[];
};

// --- reference helpers ------------------------------------------------------

/** Every chapter of the given books, in canonical order. */
function chaptersOf(bookIds: number[]): PassageRef[] {
  const out: PassageRef[] = [];
  for (const id of bookIds) {
    const book = bookById(id);
    if (!book) continue;
    for (let c = 1; c <= book.chapterCount; c++) out.push({ bookId: id, chapter: c });
  }
  return out;
}

/**
 * Parse human references like "John 3", "1 Cor 13", "Psalm 23".
 * Used only for the hand-curated topical plans below.
 */
export function ref(text: string): PassageRef {
  const match = text.trim().match(/^(.+?)\s+(\d+)$/);
  if (!match) throw new Error(`Unparseable reference: "${text}"`);
  const book = bookByName(match[1]);
  if (!book) throw new Error(`Unknown book in reference: "${text}"`);
  return { bookId: book.id, chapter: Number(match[2]) };
}

const refs = (...items: string[]): PassageRef[] => items.map(ref);

/**
 * Spread `passages` across `days`, keeping canonical order and distributing the
 * remainder across the earliest days so the daily load never differs by more
 * than one chapter.
 */
function spread(passages: PassageRef[], days: number): PassageRef[][] {
  const base = Math.floor(passages.length / days);
  const remainder = passages.length % days;

  const result: PassageRef[][] = [];
  let cursor = 0;
  for (let d = 0; d < days; d++) {
    const size = base + (d < remainder ? 1 : 0);
    result.push(passages.slice(cursor, cursor + size));
    cursor += size;
  }
  return result;
}

/** "Matthew 1–3" / "Matthew 5" / "Luke 2 · John 1" for a day's heading. */
export function formatRefs(list: PassageRef[]): string {
  if (list.length === 0) return "Rest day";

  const groups: { bookId: number; chapters: number[] }[] = [];
  for (const r of list) {
    const last = groups[groups.length - 1];
    if (last && last.bookId === r.bookId) last.chapters.push(r.chapter);
    else groups.push({ bookId: r.bookId, chapters: [r.chapter] });
  }

  return groups
    .map(({ bookId, chapters }) => {
      const name = bookById(bookId)?.name ?? "?";
      const first = chapters[0];
      const last = chapters[chapters.length - 1];
      // Contiguous runs collapse to a range; anything else lists the chapters.
      const contiguous = chapters.every((c, i) => c === first + i);
      if (chapters.length === 1) return `${name} ${first}`;
      if (contiguous) return `${name} ${first}–${last}`;
      return `${name} ${chapters.join(", ")}`;
    })
    .join(" · ");
}

/** Safely decode the JSON string stored in PlanDay.refs. */
export function parsePlanRefs(raw: string): PassageRef[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is PassageRef =>
        r && typeof r.bookId === "number" && typeof r.chapter === "number",
    );
  } catch {
    return [];
  }
}

// --- plan definitions -------------------------------------------------------

/**
 * Book-level chronological ordering of the canon — the order events are
 * generally understood to have occurred, rather than the order books are
 * printed. It is an approximation (scholars interleave at passage level), but
 * it gives the narrative arc that makes chronological plans worth reading.
 */
const CHRONOLOGICAL_ORDER = [
  "Genesis", "Job", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua",
  "Judges", "Ruth", "1 Samuel", "2 Samuel", "1 Chronicles", "Psalms", "Proverbs",
  "Ecclesiastes", "Song of Solomon", "1 Kings", "2 Chronicles", "Obadiah", "Joel",
  "Jonah", "Amos", "Hosea", "Isaiah", "Micah", "Nahum", "Zephaniah", "Habakkuk",
  "Jeremiah", "Lamentations", "2 Kings", "Ezekiel", "Daniel", "Ezra", "Esther",
  "Nehemiah", "Haggai", "Zechariah", "Malachi",
  "Luke", "Mark", "Matthew", "John", "Acts", "James", "Galatians",
  "1 Thessalonians", "2 Thessalonians", "1 Corinthians", "2 Corinthians", "Romans",
  "Ephesians", "Philippians", "Colossians", "Philemon", "1 Timothy", "Titus",
  "2 Timothy", "1 Peter", "2 Peter", "Hebrews", "Jude", "1 John", "2 John",
  "3 John", "Revelation",
].map((name) => {
  const book = bookByName(name);
  if (!book) throw new Error(`Chronological order references unknown book: ${name}`);
  return book.id;
});

/** Build a sequential plan by spreading a chapter list over N days. */
function sequentialPlan(
  meta: Omit<PlanDefinition, "days">,
  passages: PassageRef[],
  dayCount: number,
): PlanDefinition {
  const days = spread(passages, dayCount).map((dayRefs, i) => ({
    day: i + 1,
    title: formatRefs(dayRefs),
    refs: dayRefs,
  }));
  return { ...meta, days };
}

/** Build a curated plan from an explicit day-by-day list. */
function curatedPlan(
  meta: Omit<PlanDefinition, "days">,
  days: { title: string; refs: PassageRef[] }[],
): PlanDefinition {
  return { ...meta, days: days.map((d, i) => ({ day: i + 1, ...d })) };
}

export const PLAN_DEFINITIONS: PlanDefinition[] = [
  sequentialPlan(
    {
      slug: "new-testament-90",
      title: "New Testament in 90 Days",
      subtitle: "Three chapters a day, Matthew to Revelation",
      description:
        "Walk through the entire New Testament in three months — the life of Jesus, the birth of the church, the letters that shaped it, and the hope it ends on. About 10–12 minutes of reading a day.",
      category: "new-testament",
      emoji: "✝️",
    },
    chaptersOf(NEW_TESTAMENT.map((b) => b.id)),
    90,
  ),

  sequentialPlan(
    {
      slug: "gospels-30",
      title: "The Gospels in 30 Days",
      subtitle: "Matthew, Mark, Luke and John in one month",
      description:
        "Four accounts of one life. Read the Gospels straight through in a month and watch the same story deepen from four different angles.",
      category: "new-testament",
      emoji: "🕊️",
    },
    chaptersOf([40, 41, 42, 43]),
    30,
  ),

  sequentialPlan(
    {
      slug: "bible-in-a-year",
      title: "The Whole Bible in a Year",
      subtitle: "Genesis to Revelation, 365 days",
      description:
        "The classic. All 1,189 chapters in canonical order, paced at three to four chapters a day. The most complete picture of Scripture you can get in twelve months.",
      category: "whole-bible",
      emoji: "📖",
    },
    chaptersOf(BOOKS.map((b) => b.id)),
    365,
  ),

  sequentialPlan(
    {
      slug: "chronological-year",
      title: "Chronological Bible in a Year",
      subtitle: "Scripture in the order it happened",
      description:
        "Read the Bible as a story unfolding in time: Job beside the patriarchs, the Psalms alongside David's life, the prophets among the kings they preached to. Ordering is book-level and approximate, but the arc is unmistakable.",
      category: "chronological",
      emoji: "🧭",
    },
    chaptersOf(CHRONOLOGICAL_ORDER),
    365,
  ),

  sequentialPlan(
    {
      slug: "proverbs-31",
      title: "Proverbs in 31 Days",
      subtitle: "One chapter a day for a month of wisdom",
      description:
        "Thirty-one chapters, thirty-one days. A short daily dose of practical wisdom that fits any month of the year.",
      category: "devotional",
      emoji: "🌾",
    },
    chaptersOf([20]),
    31,
  ),

  sequentialPlan(
    {
      slug: "psalms-60",
      title: "Psalms in 60 Days",
      subtitle: "The prayer book of the Bible",
      description:
        "Two to three psalms a day through the whole Psalter — lament, praise, repentance and trust. A gentle plan for seasons when you need words to pray.",
      category: "devotional",
      emoji: "🎵",
    },
    chaptersOf([19]),
    60,
  ),

  curatedPlan(
    {
      slug: "foundations-14",
      title: "Foundations: 14 Days",
      subtitle: "Start here if you're new to the Bible",
      description:
        "Fourteen short readings covering the essentials — who God is, what went wrong, who Jesus is, and what it means to follow him. No prior background assumed.",
      category: "topical",
      emoji: "🌱",
    },
    [
      { title: "In the beginning", refs: refs("Genesis 1") },
      { title: "What went wrong", refs: refs("Genesis 3") },
      { title: "A promise to Abraham", refs: refs("Genesis 12") },
      { title: "God rescues a people", refs: refs("Exodus 14") },
      { title: "The Shepherd psalm", refs: refs("Psalms 23") },
      { title: "A servant who suffers", refs: refs("Isaiah 53") },
      { title: "The Word became flesh", refs: refs("John 1") },
      { title: "Born again", refs: refs("John 3") },
      { title: "The Sermon on the Mount", refs: refs("Matthew 5") },
      { title: "The cross", refs: refs("Luke 23") },
      { title: "The resurrection", refs: refs("Luke 24") },
      { title: "The church begins", refs: refs("Acts 2") },
      { title: "Nothing can separate us", refs: refs("Romans 8") },
      { title: "All things new", refs: refs("Revelation 21") },
    ],
  ),

  curatedPlan(
    {
      slug: "peace-in-anxiety-7",
      title: "Peace in Anxiety",
      subtitle: "Seven days for a worried heart",
      description:
        "A week of passages for anxious seasons — honest laments, steady promises, and the invitation to hand over what you cannot carry.",
      category: "topical",
      emoji: "🌊",
    },
    [
      { title: "Do not be anxious", refs: refs("Philippians 4") },
      { title: "He restores my soul", refs: refs("Psalms 23") },
      { title: "God is our refuge", refs: refs("Psalms 46") },
      { title: "Come to me, all who are weary", refs: refs("Matthew 11") },
      { title: "Consider the birds", refs: refs("Matthew 6") },
      { title: "Cast your cares", refs: refs("1 Peter 5") },
      { title: "Peace I leave with you", refs: refs("John 14") },
    ],
  ),

  curatedPlan(
    {
      slug: "hope-in-grief-10",
      title: "Hope in Grief",
      subtitle: "Ten days of lament and comfort",
      description:
        "Scripture does not rush grief. These ten readings sit with loss honestly — and then point steadily toward resurrection hope.",
      category: "topical",
      emoji: "🌥️",
    },
    [
      { title: "How long, O Lord?", refs: refs("Psalms 13") },
      { title: "Out of the depths", refs: refs("Psalms 130") },
      { title: "Great is your faithfulness", refs: refs("Lamentations 3") },
      { title: "A time for everything", refs: refs("Ecclesiastes 3") },
      { title: "Blessed are those who mourn", refs: refs("Matthew 5") },
      { title: "Jesus wept", refs: refs("John 11") },
      { title: "The God of all comfort", refs: refs("2 Corinthians 1") },
      { title: "We do not grieve without hope", refs: refs("1 Thessalonians 4") },
      { title: "Death is swallowed up", refs: refs("1 Corinthians 15") },
      { title: "No more tears", refs: refs("Revelation 21") },
    ],
  ),

  curatedPlan(
    {
      slug: "advent-of-hope-12",
      title: "Prophecy and Promise",
      subtitle: "Twelve days from prophecy to fulfilment",
      description:
        "Trace the promise of a coming King from the prophets who foretold him to the Gospels that announce his arrival.",
      category: "topical",
      emoji: "⭐",
    },
    [
      { title: "A shoot from the stump of Jesse", refs: refs("Isaiah 11") },
      { title: "Unto us a child is born", refs: refs("Isaiah 9") },
      { title: "Bethlehem", refs: refs("Micah 5") },
      { title: "Comfort my people", refs: refs("Isaiah 40") },
      { title: "The suffering servant", refs: refs("Isaiah 53") },
      { title: "A new covenant", refs: refs("Jeremiah 31") },
      { title: "Gabriel's announcement", refs: refs("Luke 1") },
      { title: "The birth of Jesus", refs: refs("Luke 2") },
      { title: "Wise men from the east", refs: refs("Matthew 2") },
      { title: "The Word made flesh", refs: refs("John 1") },
      { title: "The Lamb of God", refs: refs("John 1") },
      { title: "He is coming again", refs: refs("Revelation 22") },
    ],
  ),
];

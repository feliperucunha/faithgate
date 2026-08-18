/* eslint-disable no-console */
// ---------------------------------------------------------------------------
// Seed script — run with `npm run db:seed`.
//
// It does three things, each idempotent so it is safe to re-run:
//   1. Loads the public-domain KJV text (66 books, 31,100 verses).
//   2. Materialises the reading plans defined in src/lib/plans.ts.
//   3. Creates a small demo community so the app isn't empty on first launch.
//
// The scripture text is downloaded once to ./data/kjv.json and reused after
// that, so seeding works offline on every subsequent run.
// ---------------------------------------------------------------------------

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

import { cleanVerseText } from "../src/lib/bible-text";
import { BOOKS, TOTAL_CHAPTERS } from "../src/lib/books";
import { PLAN_DEFINITIONS } from "../src/lib/plans";

const prisma = new PrismaClient();

const DATA_DIR = path.join(process.cwd(), "data");
const KJV_PATH = path.join(DATA_DIR, "kjv.json");
const SOURCE_URL =
  process.env.BIBLE_SOURCE_URL ??
  "https://raw.githubusercontent.com/thiagobodruk/bible/master/json/en_kjv.json";

/** Shape of the upstream KJV file: one entry per book, chapters of verse strings. */
type RawBook = { abbrev: string; name: string; chapters: string[][] };

async function loadBibleSource(): Promise<RawBook[]> {
  if (!existsSync(KJV_PATH)) {
    console.log(`  ↓ downloading KJV text from ${SOURCE_URL}`);
    const res = await fetch(SOURCE_URL);
    if (!res.ok) {
      throw new Error(
        `Failed to download the Bible text (HTTP ${res.status}). ` +
          `Check your connection, or download it manually to ${KJV_PATH}.`,
      );
    }
    mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(KJV_PATH, await res.text(), "utf8");
    console.log("  ✓ cached to data/kjv.json");
  }

  let raw = readFileSync(KJV_PATH, "utf8");
  if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1); // strip BOM
  return JSON.parse(raw) as RawBook[];
}

async function seedScripture() {
  const expectedVerses = await prisma.verse.count();
  const expectedBooks = await prisma.book.count();

  // RESEED=1 forces a rebuild of the verse table (e.g. after changing how the
  // source text is normalised).
  if (!process.env.RESEED && expectedBooks === BOOKS.length && expectedVerses > 31_000) {
    console.log(`  · scripture already seeded (${expectedVerses.toLocaleString()} verses) — skipping`);
    return;
  }

  const source = await loadBibleSource();
  if (source.length !== BOOKS.length) {
    throw new Error(`Expected ${BOOKS.length} books in the source file, found ${source.length}.`);
  }

  // Books first (verses reference them).
  for (const meta of BOOKS) {
    await prisma.book.upsert({
      where: { id: meta.id },
      create: {
        id: meta.id,
        name: meta.name,
        slug: meta.slug,
        abbrev: meta.abbrev,
        testament: meta.testament,
        chapterCount: meta.chapterCount,
      },
      update: {
        name: meta.name,
        slug: meta.slug,
        abbrev: meta.abbrev,
        testament: meta.testament,
        chapterCount: meta.chapterCount,
      },
    });
  }

  // Replace the verse table wholesale — simpler and faster than diffing, and
  // the text is immutable so there is nothing to preserve.
  await prisma.verse.deleteMany();

  const rows: { bookId: number; chapter: number; number: number; text: string }[] = [];
  source.forEach((rawBook, index) => {
    const bookId = index + 1; // source file is already in canonical order
    rawBook.chapters.forEach((verses, chapterIndex) => {
      verses.forEach((text, verseIndex) => {
        rows.push({
          bookId,
          chapter: chapterIndex + 1,
          number: verseIndex + 1,
          text: cleanVerseText(text),
        });
      });
    });
  });

  // Chunked inserts keep the SQLite parameter count (and Postgres statement
  // size) well within limits.
  const CHUNK = 2_000;
  for (let i = 0; i < rows.length; i += CHUNK) {
    await prisma.verse.createMany({ data: rows.slice(i, i + CHUNK) });
    process.stdout.write(`\r  · inserting verses ${Math.min(i + CHUNK, rows.length)}/${rows.length}`);
  }
  process.stdout.write("\n");
  console.log(`  ✓ ${rows.length.toLocaleString()} verses across ${TOTAL_CHAPTERS} chapters`);
}

async function seedPlans() {
  for (const def of PLAN_DEFINITIONS) {
    const plan = await prisma.plan.upsert({
      where: { slug: def.slug },
      create: {
        slug: def.slug,
        title: def.title,
        subtitle: def.subtitle,
        description: def.description,
        category: def.category,
        emoji: def.emoji,
        dayCount: def.days.length,
      },
      update: {
        title: def.title,
        subtitle: def.subtitle,
        description: def.description,
        category: def.category,
        emoji: def.emoji,
        dayCount: def.days.length,
      },
    });

    // Days are regenerated from the definition each run so tweaking a plan in
    // code and re-seeding is all it takes to update it.
    const existing = await prisma.planDay.count({ where: { planId: plan.id } });
    if (existing !== def.days.length) {
      await prisma.planDay.deleteMany({ where: { planId: plan.id } });
      await prisma.planDay.createMany({
        data: def.days.map((d) => ({
          planId: plan.id,
          day: d.day,
          title: d.title,
          refs: JSON.stringify(d.refs),
        })),
      });
    }
  }
  console.log(`  ✓ ${PLAN_DEFINITIONS.length} reading plans`);
}

/**
 * A handful of demo accounts with community posts, so a freshly seeded app has
 * something warm to show instead of an empty feed. All share the password
 * "password123" and are safe to delete.
 */
async function seedDemoCommunity() {
  const existingPosts = await prisma.post.count();
  if (existingPosts > 0) {
    console.log("  · demo community already present — skipping");
    return;
  }

  const passwordHash = await bcrypt.hash("password123", 10);
  const people = [
    { email: "maria@example.com", name: "Maria Delgado", avatarEmoji: "🌻", bio: "Mom of three, learning to start the day in the Psalms." },
    { email: "james@example.com", name: "James Okoro", avatarEmoji: "📚", bio: "Small group leader. Currently walking through Romans." },
    { email: "grace@example.com", name: "Grace Kim", avatarEmoji: "☕", bio: "Early riser, slow reader, big underliner." },
  ];

  const users = [];
  for (const person of people) {
    users.push(
      await prisma.user.upsert({
        where: { email: person.email },
        create: { ...person, passwordHash, timezone: "America/New_York" },
        update: {},
      }),
    );
  }

  const posts = [
    {
      user: users[0],
      kind: "reflection",
      body: "Started the Psalms in 60 Days plan this morning. Psalm 3 hit differently as a mom of three — 'I laid me down and slept; I awaked; for the LORD sustained me.' Some days that verse IS the whole testimony.",
      bookId: 19, chapter: 3, verseStart: 5, verseEnd: 5,
    },
    {
      user: users[1],
      kind: "insight",
      body: "Noticed something in Romans 8 today: Paul lists everything that could separate us from God's love — and then includes 'things present' and 'things to come.' He isn't just talking about the dramatic stuff. He means the ordinary Tuesday too.",
      bookId: 45, chapter: 8, verseStart: 38, verseEnd: 39,
    },
    {
      user: users[2],
      kind: "prayer",
      body: "Asking for prayer as I start a new job next week. Grateful for the provision, nervous about the change. Holding on to Joshua 1:9 this month.",
      bookId: 6, chapter: 1, verseStart: 9, verseEnd: 9,
    },
    {
      user: users[0],
      kind: "reflection",
      body: "Day 14 of my streak today 🔥 Still only ten minutes each morning, but it's the most consistent I've ever been. Small and steady really does beat big and sporadic.",
      bookId: null, chapter: null, verseStart: null, verseEnd: null,
    },
  ];

  for (const post of posts) {
    const created = await prisma.post.create({
      data: {
        userId: post.user.id,
        kind: post.kind,
        body: post.body,
        bookId: post.bookId,
        chapter: post.chapter,
        verseStart: post.verseStart,
        verseEnd: post.verseEnd,
      },
    });

    // A little interaction so the feed feels alive.
    await prisma.reaction.create({
      data: { postId: created.id, userId: users[1].id, kind: post.kind === "prayer" ? "pray" : "amen" },
    });
    if (post.kind === "prayer") {
      await prisma.comment.create({
        data: {
          postId: created.id,
          userId: users[0].id,
          body: "Praying for you this week, Grace. He goes before you.",
        },
      });
    }
  }

  console.log(`  ✓ ${users.length} demo users and ${posts.length} community posts`);
}

async function main() {
  console.log("\n🌱 Seeding FaithGate\n");
  console.log("Scripture");
  await seedScripture();
  console.log("Reading plans");
  await seedPlans();
  console.log("Demo community");
  await seedDemoCommunity();
  console.log("\n✨ Done. Sign in with maria@example.com / password123, or create your own account.\n");
}

main()
  .catch((error) => {
    console.error("\n✖ Seed failed:\n", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

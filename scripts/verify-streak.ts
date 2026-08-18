/* eslint-disable no-console */
// ---------------------------------------------------------------------------
// Streak verification harness — run with `npx tsx scripts/verify-streak.ts`.
//
// The streak rules are the subtlest logic in the app (calendar days, timezones,
// grace freezes), and they are hard to exercise by hand because they need days
// to pass. This script drives `recordReading` against a scratch user with the
// clock stubbed, asserts the resulting state, then deletes the user.
//
// It is a self-checking script rather than a test-runner suite so the project
// stays dependency-light; exit code 1 means something regressed.
// ---------------------------------------------------------------------------

import { PrismaClient } from "@prisma/client";

import { localDateString } from "../src/lib/dates";
import { getStreak, recordReading } from "../src/lib/streak";

const prisma = new PrismaClient();

let failures = 0;

function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`  ${ok ? "✓" : "✗"} ${label}${ok ? "" : ` — expected ${expected}, got ${actual}`}`);
  if (!ok) failures++;
}

/** Run `fn` as though "now" were `iso`. */
async function at<T>(iso: string, fn: () => Promise<T>): Promise<T> {
  const RealDate = global.Date;
  const fixed = new RealDate(iso).getTime();

  // Minimal Date stub: `new Date()` and Date.now() move, everything else defers.
  class StubDate extends RealDate {
    constructor(...args: ConstructorParameters<typeof RealDate>) {
      // @ts-expect-error — forwarding a variadic constructor
      super(...(args.length ? args : [fixed]));
    }
    static now() {
      return fixed;
    }
  }
  // @ts-expect-error — deliberate global stub for the duration of the call
  global.Date = StubDate;
  try {
    return await fn();
  } finally {
    global.Date = RealDate;
  }
}

async function main() {
  const email = `streak-harness-${Date.now()}@example.test`;
  const user = await prisma.user.create({
    data: {
      email,
      name: "Streak Harness",
      passwordHash: "not-a-real-hash",
      timezone: "America/New_York",
      streak: { create: {} },
    },
  });
  const tz = user.timezone;

  try {
    console.log("\nConsecutive days build a streak");
    let s = await at("2026-03-01T15:00:00Z", () => recordReading(user.id, tz, 1));
    check("day 1 → streak 1", s.currentStreak, 1);
    s = await at("2026-03-02T15:00:00Z", () => recordReading(user.id, tz, 1));
    check("day 2 → streak 2", s.currentStreak, 2);
    s = await at("2026-03-03T15:00:00Z", () => recordReading(user.id, tz, 1));
    check("day 3 → streak 3", s.currentStreak, 3);

    console.log("\nA second read on the same day doesn't double-count");
    s = await at("2026-03-03T22:00:00Z", () => recordReading(user.id, tz, 1));
    check("same day → streak unchanged", s.currentStreak, 3);
    check("same day → not advanced", s.advanced, false);
    const day = await prisma.readingDay.findUnique({
      where: { userId_date: { userId: user.id, date: "2026-03-03" } },
    });
    check("but chapters accumulate", day?.chapterCount, 2);

    console.log("\nA gap of more than one day breaks the streak");
    s = await at("2026-03-08T15:00:00Z", () => recordReading(user.id, tz, 1));
    check("5-day gap → restart at 1", s.currentStreak, 1);
    check("longest is preserved", s.longestStreak, 3);

    console.log("\nSeven consecutive days earn a freeze");
    for (let d = 9; d <= 14; d++) {
      s = await at(`2026-03-${String(d).padStart(2, "0")}T15:00:00Z`, () =>
        recordReading(user.id, tz, 1),
      );
    }
    check("streak reaches 7", s.currentStreak, 7);
    check("one freeze banked", s.freezesRemaining, 1);

    console.log("\nA banked freeze absorbs exactly one missed day");
    // Skips 2026-03-15 entirely.
    s = await at("2026-03-16T15:00:00Z", () => recordReading(user.id, tz, 1));
    check("streak continues to 8", s.currentStreak, 8);
    check("freeze was spent", s.usedFreeze, true);
    check("no freezes left", s.freezesRemaining, 0);

    console.log("\nWithout a freeze, a missed day resets");
    s = await at("2026-03-18T15:00:00Z", () => recordReading(user.id, tz, 1));
    check("missed 03-17, no freeze → reset to 1", s.currentStreak, 1);

    console.log("\nDisplay streak expires lazily without writing");
    // 03-19 is "tomorrow" relative to the last read: streak still live.
    let view = await at("2026-03-19T15:00:00Z", () => getStreak(user.id, tz));
    check("day after → still shows 1", view.currentStreak, 1);
    check("readToday is false", view.readToday, false);
    // 03-21 is two clear days later with no freeze: shows 0.
    view = await at("2026-03-21T15:00:00Z", () => getStreak(user.id, tz));
    check("two days later → shows 0", view.currentStreak, 0);
    const stored = await prisma.streak.findUnique({ where: { userId: user.id } });
    check("stored row untouched by the read", stored?.currentStreak, 1);

    console.log("\nTimezones: the local calendar day is what counts");
    // 2026-03-22T02:00Z is still 03-21 in New York, but already 03-22 in Tokyo.
    check(
      "02:00 UTC → 03-21 in New York",
      localDateString("America/New_York", new Date("2026-03-22T02:00:00Z")),
      "2026-03-21",
    );
    check(
      "02:00 UTC → 03-22 in Tokyo",
      localDateString("Asia/Tokyo", new Date("2026-03-22T02:00:00Z")),
      "2026-03-22",
    );
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }

  console.log(
    failures === 0 ? "\n✅ All streak checks passed\n" : `\n❌ ${failures} check(s) failed\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

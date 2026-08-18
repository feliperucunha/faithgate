import type { Metadata } from "next";
import Link from "next/link";

import { Card, LinkButton, ProgressBar, SectionHeading } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { NEW_TESTAMENT, OLD_TESTAMENT, TOTAL_CHAPTERS, type BookMeta } from "@/lib/books";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Read",
  description: "Browse all 66 books of the Bible and pick up where you left off.",
};

export default async function ReadIndexPage() {
  const user = await getCurrentUser();

  // One grouped query gives every book's completion count in a single trip.
  const readCounts = user
    ? await prisma.chapterRead.groupBy({
        by: ["bookId"],
        where: { userId: user.id },
        _count: { _all: true },
      })
    : [];
  const progress = new Map(readCounts.map((r) => [r.bookId, r._count._all]));
  const totalRead = readCounts.reduce((sum, r) => sum + r._count._all, 0);

  // "Continue reading" points at the most recent chapter, one past it.
  const lastRead = user
    ? await prisma.chapterRead.findFirst({
        where: { userId: user.id },
        orderBy: { readAt: "desc" },
        include: { book: { select: { name: true, slug: true, chapterCount: true } } },
      })
    : null;

  const continueAt = lastRead
    ? lastRead.chapter < lastRead.book.chapterCount
      ? { name: lastRead.book.name, slug: lastRead.book.slug, chapter: lastRead.chapter + 1 }
      : { name: lastRead.book.name, slug: lastRead.book.slug, chapter: lastRead.chapter }
    : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          The Bible
        </h1>
        <p className="mt-2 text-sm text-muted">
          King James Version · 66 books · {TOTAL_CHAPTERS.toLocaleString()} chapters
        </p>
      </div>

      {user ? (
        <Card className="mb-10 overflow-hidden">
          <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-deep">
                Your progress
              </p>
              <p className="mt-1 font-serif text-2xl font-semibold text-ink">
                {totalRead.toLocaleString()}{" "}
                <span className="text-base font-normal text-muted">
                  of {TOTAL_CHAPTERS.toLocaleString()} chapters
                </span>
              </p>
              <ProgressBar value={totalRead} total={TOTAL_CHAPTERS} className="mt-3 max-w-md" />
            </div>

            {continueAt ? (
              <LinkButton href={`/read/${continueAt.slug}/${continueAt.chapter}`} size="lg">
                Continue · {continueAt.name} {continueAt.chapter}
              </LinkButton>
            ) : (
              <LinkButton href="/read/john/1" size="lg">
                Start with John 1
              </LinkButton>
            )}
          </div>
        </Card>
      ) : null}

      <section className="mb-10">
        <SectionHeading title="Old Testament" subtitle="39 books · Genesis to Malachi" />
        <BookGrid books={OLD_TESTAMENT} progress={progress} showProgress={Boolean(user)} />
      </section>

      <section>
        <SectionHeading title="New Testament" subtitle="27 books · Matthew to Revelation" />
        <BookGrid books={NEW_TESTAMENT} progress={progress} showProgress={Boolean(user)} />
      </section>
    </div>
  );
}

function BookGrid({
  books,
  progress,
  showProgress,
}: {
  books: BookMeta[];
  progress: Map<number, number>;
  showProgress: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
      {books.map((book) => {
        const read = progress.get(book.id) ?? 0;
        const complete = read >= book.chapterCount;

        return (
          <Link
            key={book.slug}
            href={`/read/${book.slug}/1`}
            className="group rounded-2xl border border-line bg-surface p-4 transition-all hover:-translate-y-0.5 hover:border-amber-glow hover:shadow-md"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="font-serif text-base font-semibold leading-tight text-ink group-hover:text-amber-deep">
                {book.name}
              </span>
              {complete ? (
                <span className="text-sm text-olive" title="Finished" aria-label="Finished">
                  ✓
                </span>
              ) : null}
            </div>

            <p className="mt-1 text-xs text-muted">
              {showProgress && read > 0
                ? `${read} of ${book.chapterCount} chapters`
                : `${book.chapterCount} chapters`}
            </p>

            {showProgress && read > 0 ? (
              <ProgressBar
                value={read}
                total={book.chapterCount}
                tone={complete ? "olive" : "amber"}
                className="mt-2.5 h-1.5"
              />
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ChapterReader } from "@/components/reader/chapter-reader";
import { ReaderChrome } from "@/components/reader/reader-chrome";
import { getCurrentUser } from "@/lib/auth";
import { bookBySlug, nextChapter, prevChapter } from "@/lib/books";
import { prisma } from "@/lib/db";
import { getChapter } from "@/lib/scripture";

type Params = { book: string; chapter: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { book: bookSlug, chapter } = await params;
  const book = bookBySlug(bookSlug);
  if (!book) return { title: "Not found" };
  return {
    title: `${book.name} ${chapter}`,
    description: `Read ${book.name} chapter ${chapter} (King James Version) on FaithGate.`,
  };
}

export default async function ChapterPage({ params }: { params: Promise<Params> }) {
  const { book: bookSlug, chapter: chapterParam } = await params;

  const book = bookBySlug(bookSlug);
  const chapter = Number(chapterParam);
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapterCount) {
    notFound();
  }

  const user = await getCurrentUser();

  // Scripture always loads; the personal layer only when signed in.
  const [verses, highlights, bookmarks, notes, readRow] = await Promise.all([
    getChapter(book.id, chapter),
    user
      ? prisma.highlight.findMany({
          where: { userId: user.id, bookId: book.id, chapter },
          select: { verse: true, color: true },
        })
      : [],
    user
      ? prisma.bookmark.findMany({
          where: { userId: user.id, bookId: book.id, chapter },
          select: { verse: true },
        })
      : [],
    user
      ? prisma.note.findMany({
          where: { userId: user.id, bookId: book.id, chapter },
          select: { id: true, title: true, body: true, verseStart: true, verseEnd: true },
          orderBy: { verseStart: "asc" },
        })
      : [],
    user
      ? prisma.chapterRead.findUnique({
          where: { userId_bookId_chapter: { userId: user.id, bookId: book.id, chapter } },
          select: { id: true },
        })
      : null,
  ]);

  if (verses.length === 0) notFound();

  const prev = prevChapter(book.id, chapter);
  const next = nextChapter(book.id, chapter);

  return (
    <div className="min-h-[calc(100dvh-4rem)]">
      <ReaderChrome
        bookSlug={book.slug}
        bookName={book.name}
        chapter={chapter}
        prevHref={prev ? `/read/${prev.book.slug}/${prev.chapter}` : null}
        nextHref={next ? `/read/${next.book.slug}/${next.chapter}` : null}
      />

      <article className="pt-8">
        <header className="mx-auto mb-8 max-w-3xl px-5 text-center sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
            {book.testament === "OT" ? "Old Testament" : "New Testament"} · King James Version
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {book.name} {chapter}
          </h1>
        </header>

        <ChapterReader
          bookId={book.id}
          bookName={book.name}
          bookSlug={book.slug}
          chapter={chapter}
          verses={verses}
          highlights={Object.fromEntries(highlights.map((h) => [h.verse, h.color]))}
          bookmarks={bookmarks.map((b) => b.verse)}
          notedVerses={notes.flatMap((n) => (n.verseStart ? [n.verseStart] : []))}
          alreadyRead={Boolean(readRow)}
          signedIn={Boolean(user)}
        />
      </article>

      {/* Notes the user has already written on this chapter, for study context. */}
      {notes.length > 0 ? (
        <section className="mx-auto max-w-3xl px-5 pb-16 sm:px-6">
          <h2 className="mb-3 font-serif text-lg font-semibold text-ink">
            Your notes on {book.name} {chapter}
          </h2>
          <div className="space-y-2.5">
            {notes.map((note) => (
              <div key={note.id} className="rounded-2xl border border-line bg-surface p-4">
                {note.verseStart ? (
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-deep">
                    Verse {note.verseStart}
                    {note.verseEnd && note.verseEnd !== note.verseStart ? `–${note.verseEnd}` : ""}
                  </p>
                ) : null}
                {note.title ? (
                  <p className="font-serif text-base font-semibold text-ink">{note.title}</p>
                ) : null}
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">
                  {note.body}
                </p>
              </div>
            ))}
          </div>
          <Link
            href="/library"
            className="mt-4 inline-block text-sm font-medium text-amber-deep hover:underline"
          >
            All notes in your library →
          </Link>
        </section>
      ) : null}

      <nav className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 pb-16 sm:px-6">
        {prev ? (
          <Link
            href={`/read/${prev.book.slug}/${prev.chapter}`}
            className="flex-1 rounded-2xl border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-amber-glow"
          >
            <span className="block text-xs text-muted">Previous</span>
            <span className="font-serif text-sm font-semibold text-ink">
              {prev.book.name} {prev.chapter}
            </span>
          </Link>
        ) : (
          <div className="flex-1" />
        )}
        {next ? (
          <Link
            href={`/read/${next.book.slug}/${next.chapter}`}
            className="flex-1 rounded-2xl border border-line bg-surface px-4 py-3 text-right transition-colors hover:border-amber-glow"
          >
            <span className="block text-xs text-muted">Next</span>
            <span className="font-serif text-sm font-semibold text-ink">
              {next.book.name} {next.chapter}
            </span>
          </Link>
        ) : (
          <div className="flex-1" />
        )}
      </nav>
    </div>
  );
}

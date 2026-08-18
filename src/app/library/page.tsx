import type { Metadata } from "next";
import Link from "next/link";

import { NewNoteButton, NoteCard, type NoteCardData } from "@/components/library/note-card";
import { Badge, Card, EmptyState, LinkButton, cn } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { bookById } from "@/lib/books";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { formatReference } from "@/lib/scripture";

export const metadata: Metadata = {
  title: "My library",
  description: "Your notes, highlights and bookmarks in one place.",
};

type Tab = "notes" | "highlights" | "bookmarks";
const TABS: { key: Tab; label: string }[] = [
  { key: "notes", label: "Notes" },
  { key: "highlights", label: "Highlights" },
  { key: "bookmarks", label: "Bookmarks" },
];

const HIGHLIGHT_BG: Record<string, string> = {
  amber: "bg-hl-amber",
  rose: "bg-hl-rose",
  sky: "bg-hl-sky",
  emerald: "bg-hl-emerald",
  violet: "bg-hl-violet",
};

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string; tag?: string }>;
}) {
  const user = await requireUser("/library");
  const { tab: tabParam, q = "", tag } = await searchParams;
  const tab: Tab = TABS.some((t) => t.key === tabParam) ? (tabParam as Tab) : "notes";

  const [noteCount, highlightCount, bookmarkCount, tags] = await Promise.all([
    prisma.note.count({ where: { userId: user.id } }),
    prisma.highlight.count({ where: { userId: user.id } }),
    prisma.bookmark.count({ where: { userId: user.id } }),
    prisma.tag.findMany({
      where: { userId: user.id },
      orderBy: { name: "asc" },
      include: { _count: { select: { notes: true } } },
    }),
  ]);

  const counts: Record<Tab, number> = {
    notes: noteCount,
    highlights: highlightCount,
    bookmarks: bookmarkCount,
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            My library
          </h1>
          <p className="mt-2 text-sm text-muted">
            Everything you&apos;ve marked and written, kept private unless you share it.
          </p>
        </div>
        <NewNoteButton />
      </header>

      <div className="mb-6 flex gap-1 overflow-x-auto rounded-full bg-parchment-deep p-1 no-scrollbar">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/library?tab=${t.key}`}
            className={cn(
              "whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors",
              tab === t.key ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            {t.label}
            <span className="ml-1.5 text-xs text-muted">{counts[t.key]}</span>
          </Link>
        ))}
      </div>

      {tab === "notes" ? <NotesTab userId={user.id} query={q} tag={tag} tags={tags} /> : null}
      {tab === "highlights" ? <HighlightsTab userId={user.id} /> : null}
      {tab === "bookmarks" ? <BookmarksTab userId={user.id} /> : null}
    </div>
  );
}

// --- Notes ------------------------------------------------------------------

async function NotesTab({
  userId,
  query,
  tag,
  tags,
}: {
  userId: string;
  query: string;
  tag?: string;
  tags: { id: string; name: string; _count: { notes: number } }[];
}) {
  const notes = await prisma.note.findMany({
    where: {
      userId,
      // Free-text filter across title and body.
      ...(query
        ? { OR: [{ title: { contains: query } }, { body: { contains: query } }] }
        : {}),
      ...(tag ? { tags: { some: { tag: { name: tag } } } } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { tags: { include: { tag: { select: { name: true } } } } },
  });

  const cards: NoteCardData[] = notes.map((note) => {
    const book = note.bookId ? bookById(note.bookId) : undefined;
    return {
      id: note.id,
      bookId: note.bookId,
      chapter: note.chapter,
      verseStart: note.verseStart,
      verseEnd: note.verseEnd,
      title: note.title,
      body: note.body,
      isPublic: note.isPublic,
      updatedAt: formatDate(note.updatedAt),
      referenceLabel: formatReference(note.bookId, note.chapter, note.verseStart, note.verseEnd),
      readerHref: book && note.chapter ? `/read/${book.slug}/${note.chapter}` : null,
      tagNames: note.tags.map((t) => t.tag.name),
    };
  });

  return (
    <>
      <form className="mb-5 flex flex-wrap gap-2" action="/library">
        <input type="hidden" name="tab" value="notes" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Search your notes…"
          className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-amber-glow focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink-soft hover:border-amber-glow hover:text-amber-deep"
        >
          Search
        </button>
      </form>

      {tags.length > 0 ? (
        <div className="mb-5 flex flex-wrap items-center gap-1.5">
          <Link href="/library?tab=notes">
            <Badge tone={tag ? "neutral" : "amber"}>All</Badge>
          </Link>
          {tags.map((t) => (
            <Link key={t.id} href={`/library?tab=notes&tag=${encodeURIComponent(t.name)}`}>
              <Badge tone={tag === t.name ? "amber" : "neutral"}>
                #{t.name} <span className="opacity-60">{t._count.notes}</span>
              </Badge>
            </Link>
          ))}
        </div>
      ) : null}

      {cards.length === 0 ? (
        <EmptyState
          emoji="✍️"
          title={query || tag ? "Nothing matched" : "No notes yet"}
          description={
            query || tag
              ? "Try a different search or clear the tag filter."
              : "Tap a verse while reading to write your first note, or start a free-form journal entry."
          }
          action={<LinkButton href="/read/john/1">Open the reader</LinkButton>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {cards.map((note) => (
            <NoteCard key={note.id} note={note} />
          ))}
        </div>
      )}
    </>
  );
}

// --- Highlights -------------------------------------------------------------

async function HighlightsTab({ userId }: { userId: string }) {
  const highlights = await prisma.highlight.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  if (highlights.length === 0) {
    return (
      <EmptyState
        emoji="🖍️"
        title="No highlights yet"
        description="Tap a verse in the reader and pick a colour to mark what stands out to you."
        action={<LinkButton href="/read/psalms/23">Read Psalm 23</LinkButton>}
      />
    );
  }

  // One query fetches the text for every highlighted verse.
  const verses = await prisma.verse.findMany({
    where: {
      OR: highlights.map((h) => ({ bookId: h.bookId, chapter: h.chapter, number: h.verse })),
    },
    select: { bookId: true, chapter: true, number: true, text: true },
  });
  const textByKey = new Map(verses.map((v) => [`${v.bookId}:${v.chapter}:${v.number}`, v.text]));

  return (
    <div className="space-y-3">
      {highlights.map((h) => {
        const book = bookById(h.bookId);
        const text = textByKey.get(`${h.bookId}:${h.chapter}:${h.verse}`);
        return (
          <Card key={h.id} className="p-5">
            <Link
              href={book ? `/read/${book.slug}/${h.chapter}#v${h.verse}` : "#"}
              className="text-xs font-semibold uppercase tracking-wide text-amber-deep hover:underline"
            >
              {formatReference(h.bookId, h.chapter, h.verse)}
            </Link>
            <p className="scripture mt-2 text-[1rem] leading-relaxed text-ink">
              <span className={cn("rounded-[3px] px-0.5", HIGHLIGHT_BG[h.color])}>{text}</span>
            </p>
            <p className="mt-2 text-xs text-muted">{formatDate(h.createdAt)}</p>
          </Card>
        );
      })}
    </div>
  );
}

// --- Bookmarks --------------------------------------------------------------

async function BookmarksTab({ userId }: { userId: string }) {
  const bookmarks = await prisma.bookmark.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  if (bookmarks.length === 0) {
    return (
      <EmptyState
        emoji="🔖"
        title="No bookmarks yet"
        description="Bookmark a verse to come back to it — useful for passages you're memorising or want to pray through."
        action={<LinkButton href="/read">Browse the Bible</LinkButton>}
      />
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {bookmarks.map((b) => {
        const book = bookById(b.bookId);
        if (!book) return null;
        return (
          <Link
            key={b.id}
            href={`/read/${book.slug}/${b.chapter}${b.verse ? `#v${b.verse}` : ""}`}
            className="rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-amber-glow"
          >
            <p className="font-serif text-base font-semibold text-ink">
              {formatReference(b.bookId, b.chapter, b.verse || undefined)}
            </p>
            <p className="mt-0.5 text-xs text-muted">{formatDate(b.createdAt)}</p>
          </Link>
        );
      })}
    </div>
  );
}

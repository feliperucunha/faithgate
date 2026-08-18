import type { PostCardData } from "@/components/community/post-card";

import { bookById } from "./books";
import { prisma } from "./db";
import { timeAgo } from "./dates";
import { formatReference } from "./scripture";

// ---------------------------------------------------------------------------
// Shaping community data for the client components.
// ---------------------------------------------------------------------------

/** The shape `toPostCard` needs — matches the include below. */
type PostWithRelations = {
  id: string;
  kind: string;
  body: string;
  createdAt: Date;
  userId: string;
  bookId: number | null;
  chapter: number | null;
  verseStart: number | null;
  verseEnd: number | null;
  user: { name: string; avatarEmoji: string };
  reactions: { kind: string; userId: string }[];
  comments: {
    id: string;
    body: string;
    createdAt: Date;
    userId: string;
    user: { name: string; avatarEmoji: string };
  }[];
};

export const POST_INCLUDE = {
  user: { select: { name: true, avatarEmoji: true } },
  reactions: { select: { kind: true, userId: true } },
  comments: {
    orderBy: { createdAt: "asc" },
    include: { user: { select: { name: true, avatarEmoji: true } } },
  },
} as const;

/**
 * Convert a post row into the plain, serialisable object the client card
 * expects — including the quoted scripture, fetched in one batched query by
 * `attachQuotes` below.
 */
export function toPostCard(
  post: PostWithRelations,
  viewerId: string | null,
  quote: string | null,
): PostCardData {
  const book = post.bookId ? bookById(post.bookId) : undefined;

  return {
    id: post.id,
    kind: post.kind,
    body: post.body,
    createdAtLabel: timeAgo(post.createdAt),
    author: { name: post.user.name, avatarEmoji: post.user.avatarEmoji },
    isMine: viewerId === post.userId,
    referenceLabel: formatReference(post.bookId, post.chapter, post.verseStart, post.verseEnd),
    readerHref: book && post.chapter ? `/read/${book.slug}/${post.chapter}` : null,
    quote,
    amenCount: post.reactions.filter((r) => r.kind === "amen").length,
    prayCount: post.reactions.filter((r) => r.kind === "pray").length,
    myAmen: post.reactions.some((r) => r.kind === "amen" && r.userId === viewerId),
    myPray: post.reactions.some((r) => r.kind === "pray" && r.userId === viewerId),
    commentCount: post.comments.length,
    comments: post.comments.map((c) => ({
      id: c.id,
      body: c.body,
      createdAtLabel: timeAgo(c.createdAt),
      isMine: viewerId === c.userId,
      author: { name: c.user.name, avatarEmoji: c.user.avatarEmoji },
    })),
  };
}

/**
 * Fetch the quoted verse text for a page of posts in a single query rather
 * than one per card.
 */
export async function attachQuotes(
  posts: PostWithRelations[],
  viewerId: string | null,
): Promise<PostCardData[]> {
  const anchored = posts.filter((p) => p.bookId && p.chapter && p.verseStart);

  const verses = anchored.length
    ? await prisma.verse.findMany({
        where: {
          OR: anchored.map((p) => ({
            bookId: p.bookId!,
            chapter: p.chapter!,
            number: { gte: p.verseStart!, lte: p.verseEnd ?? p.verseStart! },
          })),
        },
        orderBy: [{ bookId: "asc" }, { chapter: "asc" }, { number: "asc" }],
        select: { bookId: true, chapter: true, number: true, text: true },
      })
    : [];

  return posts.map((post) => {
    let quote: string | null = null;
    if (post.bookId && post.chapter && post.verseStart) {
      const end = post.verseEnd ?? post.verseStart;
      const text = verses
        .filter(
          (v) =>
            v.bookId === post.bookId &&
            v.chapter === post.chapter &&
            v.number >= post.verseStart! &&
            v.number <= end,
        )
        .map((v) => v.text)
        .join(" ");
      quote = text || null;
    }
    return toPostCard(post, viewerId, quote);
  });
}

// --- Ambient community activity ---------------------------------------------

export type CommunityActivity = {
  reading: { name: string; emoji: string; reference: string; href: string; when: string }[];
  highlighted: { reference: string; href: string; text: string; count: number }[];
};

/**
 * "What others are reading and highlighting."
 *
 * Only includes people who left `shareActivity` on — the setting is opt-out,
 * and it is honoured here rather than filtered in the UI.
 */
export async function getCommunityActivity(): Promise<CommunityActivity> {
  const recentReads = await prisma.chapterRead.findMany({
    where: { user: { shareActivity: true } },
    orderBy: { readAt: "desc" },
    take: 8,
    include: {
      user: { select: { name: true, avatarEmoji: true } },
      book: { select: { name: true, slug: true } },
    },
  });

  const recentHighlights = await prisma.highlight.findMany({
    where: { user: { shareActivity: true } },
    orderBy: { createdAt: "desc" },
    take: 60,
    select: { bookId: true, chapter: true, verse: true },
  });

  // Tally the most-highlighted verses across those recent highlights.
  const tally = new Map<string, { bookId: number; chapter: number; verse: number; count: number }>();
  for (const h of recentHighlights) {
    const key = `${h.bookId}:${h.chapter}:${h.verse}`;
    const entry = tally.get(key);
    if (entry) entry.count++;
    else tally.set(key, { bookId: h.bookId, chapter: h.chapter, verse: h.verse, count: 1 });
  }

  const top = Array.from(tally.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const verses = top.length
    ? await prisma.verse.findMany({
        where: {
          OR: top.map((t) => ({ bookId: t.bookId, chapter: t.chapter, number: t.verse })),
        },
        select: { bookId: true, chapter: true, number: true, text: true },
      })
    : [];

  return {
    reading: recentReads.map((r) => ({
      name: r.user.name,
      emoji: r.user.avatarEmoji,
      reference: `${r.book.name} ${r.chapter}`,
      href: `/read/${r.book.slug}/${r.chapter}`,
      when: timeAgo(r.readAt),
    })),
    highlighted: top.flatMap((t) => {
      const book = bookById(t.bookId);
      const verse = verses.find(
        (v) => v.bookId === t.bookId && v.chapter === t.chapter && v.number === t.verse,
      );
      if (!book || !verse) return [];
      return [
        {
          reference: `${book.name} ${t.chapter}:${t.verse}`,
          href: `/read/${book.slug}/${t.chapter}#v${t.verse}`,
          text: verse.text,
          count: t.count,
        },
      ];
    }),
  };
}

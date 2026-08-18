"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "../auth";
import { bookById } from "../books";
import { prisma } from "../db";
import { syncAchievements } from "../achievements";
import { HIGHLIGHT_COLORS, type HighlightColor } from "../constants";

// ---------------------------------------------------------------------------
// Highlights, bookmarks and notes — the personal study layer.
// ---------------------------------------------------------------------------

/**
 * Apply, recolour, or clear a highlight on a single verse.
 * Passing the colour it already has clears it, which is what makes tapping the
 * same swatch twice feel like a toggle.
 */
export async function setHighlight(
  bookId: number,
  chapter: number,
  verse: number,
  color: HighlightColor | null,
) {
  const user = await requireUser();
  const key = { userId_bookId_chapter_verse: { userId: user.id, bookId, chapter, verse } };

  if (color === null) {
    await prisma.highlight.deleteMany({ where: { userId: user.id, bookId, chapter, verse } });
  } else {
    if (!HIGHLIGHT_COLORS.includes(color)) throw new Error(`Unknown highlight colour: ${color}`);
    const existing = await prisma.highlight.findUnique({ where: key, select: { color: true } });
    if (existing?.color === color) {
      await prisma.highlight.delete({ where: key });
    } else {
      await prisma.highlight.upsert({
        where: key,
        create: { userId: user.id, bookId, chapter, verse, color },
        update: { color },
      });
    }
  }

  await syncAchievements(user.id);

  const book = bookById(bookId);
  if (book) revalidatePath(`/read/${book.slug}/${chapter}`);
  revalidatePath("/library");
  return { ok: true as const };
}

/** Bookmark a verse (verse 0 means the whole chapter). Toggles. */
export async function toggleBookmark(bookId: number, chapter: number, verse = 0, label = "") {
  const user = await requireUser();
  const key = { userId_bookId_chapter_verse: { userId: user.id, bookId, chapter, verse } };

  const existing = await prisma.bookmark.findUnique({ where: key, select: { id: true } });
  if (existing) {
    await prisma.bookmark.delete({ where: key });
  } else {
    await prisma.bookmark.create({ data: { userId: user.id, bookId, chapter, verse, label } });
  }

  const book = bookById(bookId);
  if (book) revalidatePath(`/read/${book.slug}/${chapter}`);
  revalidatePath("/library");
  return { ok: true as const, bookmarked: !existing };
}

// --- Notes ------------------------------------------------------------------

const noteSchema = z.object({
  id: z.string().optional(),
  bookId: z.coerce.number().int().min(1).max(66).nullable().optional(),
  chapter: z.coerce.number().int().min(1).nullable().optional(),
  verseStart: z.coerce.number().int().min(1).nullable().optional(),
  verseEnd: z.coerce.number().int().min(1).nullable().optional(),
  title: z.string().trim().max(120).default(""),
  body: z.string().trim().min(1, "A note needs some words.").max(10_000),
  isPublic: z.boolean().default(false),
  /** Comma-separated tag names, created on demand. */
  tags: z.string().default(""),
});

export type NoteFormState = { error?: string; ok?: boolean; noteId?: string };

/** Create or update a note, syncing its tags. */
export async function saveNote(_prev: NoteFormState, formData: FormData): Promise<NoteFormState> {
  const user = await requireUser();

  const optionalNumber = (key: string) => {
    const raw = formData.get(key);
    return raw === null || raw === "" ? null : raw;
  };

  const parsed = noteSchema.safeParse({
    id: formData.get("id") || undefined,
    bookId: optionalNumber("bookId"),
    chapter: optionalNumber("chapter"),
    verseStart: optionalNumber("verseStart"),
    verseEnd: optionalNumber("verseEnd"),
    title: formData.get("title") ?? "",
    body: formData.get("body") ?? "",
    isPublic: formData.get("isPublic") === "on",
    tags: formData.get("tags") ?? "",
  });

  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { id, tags, ...data } = parsed.data;

  const note = id
    ? // updateMany scopes the write to the owner, so a forged id can't edit
      // someone else's note.
      await prisma.note
        .updateMany({ where: { id, userId: user.id }, data })
        .then(async ({ count }) =>
          count > 0 ? prisma.note.findUnique({ where: { id } }) : null,
        )
    : await prisma.note.create({ data: { ...data, userId: user.id } });

  if (!note) return { error: "That note could not be found." };

  await syncNoteTags(user.id, note.id, tags);
  await syncAchievements(user.id);

  revalidatePath("/library");
  if (data.bookId && data.chapter) {
    const book = bookById(data.bookId);
    if (book) revalidatePath(`/read/${book.slug}/${data.chapter}`);
  }

  return { ok: true, noteId: note.id };
}

/** Replace a note's tags with the given comma-separated list, creating as needed. */
async function syncNoteTags(userId: string, noteId: string, raw: string) {
  const names = Array.from(
    new Set(
      raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => t.slice(0, 30)),
    ),
  );

  await prisma.noteTag.deleteMany({ where: { noteId } });
  if (names.length === 0) return;

  const tagIds: string[] = [];
  for (const name of names) {
    const tag = await prisma.tag.upsert({
      where: { userId_name: { userId, name } },
      create: { userId, name },
      update: {},
    });
    tagIds.push(tag.id);
  }

  await prisma.noteTag.createMany({ data: tagIds.map((tagId) => ({ noteId, tagId })) });
}

export async function deleteNote(noteId: string) {
  const user = await requireUser();
  await prisma.note.deleteMany({ where: { id: noteId, userId: user.id } });
  revalidatePath("/library");
  return { ok: true as const };
}

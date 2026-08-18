"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { syncAchievements } from "../achievements";
import { requireUser } from "../auth";
import { POST_KINDS, type ReactionKind } from "../constants";
import { prisma } from "../db";

// ---------------------------------------------------------------------------
// Community: posts, comments and reactions.
// ---------------------------------------------------------------------------

const postSchema = z.object({
  kind: z.enum(POST_KINDS).default("reflection"),
  body: z.string().trim().min(4, "Add a few more words before sharing.").max(4_000),
  bookId: z.coerce.number().int().min(1).max(66).nullable().optional(),
  chapter: z.coerce.number().int().min(1).nullable().optional(),
  verseStart: z.coerce.number().int().min(1).nullable().optional(),
  verseEnd: z.coerce.number().int().min(1).nullable().optional(),
  noteId: z.string().optional(),
});

export type PostFormState = { error?: string; ok?: boolean };

export async function createPost(_prev: PostFormState, formData: FormData): Promise<PostFormState> {
  const user = await requireUser();

  const optional = (key: string) => {
    const raw = formData.get(key);
    return raw === null || raw === "" ? null : raw;
  };

  const parsed = postSchema.safeParse({
    kind: formData.get("kind") ?? "reflection",
    body: formData.get("body") ?? "",
    bookId: optional("bookId"),
    chapter: optional("chapter"),
    verseStart: optional("verseStart"),
    verseEnd: optional("verseEnd"),
    noteId: formData.get("noteId") || undefined,
  });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  // Only allow anchoring to a note the user actually owns.
  let noteId: string | null = null;
  if (parsed.data.noteId) {
    const note = await prisma.note.findFirst({
      where: { id: parsed.data.noteId, userId: user.id },
      select: { id: true },
    });
    noteId = note?.id ?? null;
  }

  await prisma.post.create({
    data: {
      userId: user.id,
      kind: parsed.data.kind,
      body: parsed.data.body,
      bookId: parsed.data.bookId ?? null,
      chapter: parsed.data.chapter ?? null,
      verseStart: parsed.data.verseStart ?? null,
      verseEnd: parsed.data.verseEnd ?? null,
      noteId,
    },
  });

  await syncAchievements(user.id);
  revalidatePath("/community");
  return { ok: true };
}

/**
 * Publish an existing note to the community feed.
 *
 * Sharing also flips the note's `isPublic` flag, so the library shows at a
 * glance which of your notes are visible to others.
 */
export async function shareNote(noteId: string) {
  const user = await requireUser();

  const note = await prisma.note.findFirst({
    where: { id: noteId, userId: user.id },
  });
  if (!note) return { ok: false as const, error: "Note not found." };

  const existing = await prisma.post.findFirst({
    where: { noteId: note.id, userId: user.id },
    select: { id: true },
  });
  if (existing) return { ok: false as const, error: "You've already shared this note." };

  await prisma.$transaction([
    prisma.post.create({
      data: {
        userId: user.id,
        kind: "reflection",
        body: note.title ? `${note.title}\n\n${note.body}` : note.body,
        bookId: note.bookId,
        chapter: note.chapter,
        verseStart: note.verseStart,
        verseEnd: note.verseEnd,
        noteId: note.id,
      },
    }),
    prisma.note.update({ where: { id: note.id }, data: { isPublic: true } }),
  ]);

  await syncAchievements(user.id);
  revalidatePath("/community");
  revalidatePath("/library");
  return { ok: true as const };
}

export async function deletePost(postId: string) {
  const user = await requireUser();
  await prisma.post.deleteMany({ where: { id: postId, userId: user.id } });
  revalidatePath("/community");
  return { ok: true as const };
}

const commentSchema = z.string().trim().min(1, "Write something first.").max(2_000);

export async function addComment(postId: string, body: string) {
  const user = await requireUser();

  const parsed = commentSchema.safeParse(body);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0].message };

  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true } });
  if (!post) return { ok: false as const, error: "That post is no longer available." };

  await prisma.comment.create({ data: { postId, userId: user.id, body: parsed.data } });

  revalidatePath("/community");
  revalidatePath(`/community/${postId}`);
  return { ok: true as const };
}

export async function deleteComment(commentId: string) {
  const user = await requireUser();
  await prisma.comment.deleteMany({ where: { id: commentId, userId: user.id } });
  revalidatePath("/community");
  return { ok: true as const };
}

/** Toggle an "amen" or an "I prayed for this" on a post. */
export async function toggleReaction(postId: string, kind: ReactionKind) {
  const user = await requireUser();
  const key = { postId_userId_kind: { postId, userId: user.id, kind } };

  const existing = await prisma.reaction.findUnique({ where: key, select: { id: true } });
  if (existing) {
    await prisma.reaction.delete({ where: key });
  } else {
    await prisma.reaction.create({ data: { postId, userId: user.id, kind } });
  }

  revalidatePath("/community");
  revalidatePath(`/community/${postId}`);
  return { ok: true as const, active: !existing };
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { shareNote } from "@/lib/actions/community";
import { deleteNote } from "@/lib/actions/study";
import { NoteComposer, type NoteDraft } from "@/components/note-composer";
import { useToast } from "@/components/toast";
import { Badge, Card } from "@/components/ui";

export type NoteCardData = NoteDraft & {
  id: string;
  body: string;
  title: string;
  isPublic: boolean;
  updatedAt: string;
  referenceLabel: string;
  readerHref: string | null;
  tagNames: string[];
};

export function NoteCard({ note }: { note: NoteCardData }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleDelete() {
    if (!confirm("Delete this note? This can't be undone.")) return;
    startTransition(async () => {
      await deleteNote(note.id);
      toast({ title: "Note deleted" });
      router.refresh();
    });
  }

  function handleShare() {
    startTransition(async () => {
      const result = await shareNote(note.id);
      toast(
        result.ok
          ? { title: "Shared with the community", emoji: "🤝" }
          : { title: result.error ?? "Couldn't share that note" },
      );
      router.refresh();
    });
  }

  return (
    <>
      <Card className="flex flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {note.referenceLabel ? (
              note.readerHref ? (
                <Link
                  href={note.readerHref}
                  className="text-xs font-semibold uppercase tracking-wide text-amber-deep hover:underline"
                >
                  {note.referenceLabel}
                </Link>
              ) : (
                <span className="text-xs font-semibold uppercase tracking-wide text-amber-deep">
                  {note.referenceLabel}
                </span>
              )
            ) : (
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                Journal entry
              </span>
            )}
            {note.title ? (
              <h3 className="mt-1 font-serif text-lg font-semibold leading-snug text-ink">
                {note.title}
              </h3>
            ) : null}
          </div>
          {note.isPublic ? <Badge tone="olive">Shared</Badge> : null}
        </div>

        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">{note.body}</p>

        {note.tagNames.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {note.tagNames.map((tag) => (
              <Badge key={tag} tone="plum">
                #{tag}
              </Badge>
            ))}
          </div>
        ) : null}

        <div className="mt-4 flex items-center gap-3 border-t border-line pt-3 text-xs">
          <span className="text-muted">{note.updatedAt}</span>
          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="font-medium text-ink-soft hover:text-amber-deep"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={handleShare}
              disabled={pending}
              className="font-medium text-ink-soft hover:text-amber-deep disabled:opacity-50"
            >
              Share
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={pending}
              className="font-medium text-muted hover:text-clay disabled:opacity-50"
            >
              Delete
            </button>
          </div>
        </div>
      </Card>

      {editing ? (
        <NoteComposer
          draft={{
            id: note.id,
            bookId: note.bookId,
            chapter: note.chapter,
            verseStart: note.verseStart,
            verseEnd: note.verseEnd,
            title: note.title,
            body: note.body,
            isPublic: note.isPublic,
            tags: note.tagNames.join(", "),
          }}
          referenceLabel={note.referenceLabel || undefined}
          onClose={() => {
            setEditing(false);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

/** Floating "new note" entry point for the library. */
export function NewNoteButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-full bg-amber-glow px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-amber-deep dark:text-[#241a0e]"
      >
        <span aria-hidden>✍️</span> New note
      </button>

      {open ? (
        <NoteComposer
          draft={{}}
          onClose={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

"use client";

import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";

import { saveNote, type NoteFormState } from "@/lib/actions/study";
import { useToast } from "./toast";
import { Button, ScriptureQuote } from "./ui";

// ---------------------------------------------------------------------------
// The note editor, shown as a modal sheet. Shared by the reader (where it is
// anchored to the selected verses) and the library (where it edits an
// existing note or starts a free-form one).
// ---------------------------------------------------------------------------

export type NoteDraft = {
  id?: string;
  bookId?: number | null;
  chapter?: number | null;
  verseStart?: number | null;
  verseEnd?: number | null;
  title?: string;
  body?: string;
  isPublic?: boolean;
  tags?: string;
};

const FIELD =
  "w-full rounded-xl border border-line bg-parchment px-4 py-3 text-[0.95rem] text-ink placeholder:text-muted/70 focus:border-amber-glow focus:outline-none";

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Saving…" : "Save note"}
    </Button>
  );
}

export function NoteComposer({
  draft,
  referenceLabel,
  quote,
  onClose,
}: {
  draft: NoteDraft;
  /** e.g. "John 3:16–18" — shown as the note's anchor. */
  referenceLabel?: string;
  /** The verse text itself, quoted above the editor for context while writing. */
  quote?: string;
  onClose: () => void;
}) {
  const [state, formAction] = useActionState<NoteFormState, FormData>(saveNote, {});
  const toast = useToast();

  useEffect(() => {
    if (state.ok) {
      toast({ title: "Note saved", emoji: "✍️" });
      onClose();
    }
    // `onClose` and `toast` are stable; re-running on state is what we want.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ok]);

  // Escape closes the sheet.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
      <div
        className="absolute inset-0 bg-ink/35 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={draft.id ? "Edit note" : "New note"}
        className="animate-rise relative flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[var(--radius-xl2)] border border-line bg-surface shadow-2xl sm:rounded-[var(--radius-xl2)]"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-serif text-lg font-semibold text-ink">
            {draft.id ? "Edit note" : "New note"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-muted transition-colors hover:bg-parchment-deep hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <form action={formAction} className="flex min-h-0 flex-1 flex-col">
          {/* Hidden anchor fields — an unanchored note is simply a journal entry. */}
          {draft.id ? <input type="hidden" name="id" value={draft.id} /> : null}
          <input type="hidden" name="bookId" value={draft.bookId ?? ""} />
          <input type="hidden" name="chapter" value={draft.chapter ?? ""} />
          <input type="hidden" name="verseStart" value={draft.verseStart ?? ""} />
          <input type="hidden" name="verseEnd" value={draft.verseEnd ?? ""} />

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
            {referenceLabel ? (
              <ScriptureQuote reference={referenceLabel}>{quote}</ScriptureQuote>
            ) : null}

            <input
              name="title"
              defaultValue={draft.title ?? ""}
              placeholder="Title (optional)"
              maxLength={120}
              className={FIELD}
            />

            <textarea
              name="body"
              required
              defaultValue={draft.body ?? ""}
              rows={8}
              autoFocus
              placeholder="What is God showing you here? Questions, cross-references, things to pray about…"
              className={`${FIELD} resize-y leading-relaxed`}
            />

            <div>
              <label htmlFor="note-tags" className="mb-1.5 block text-sm font-medium text-ink-soft">
                Tags
              </label>
              <input
                id="note-tags"
                name="tags"
                defaultValue={draft.tags ?? ""}
                placeholder="prayer, sermon prep, grace"
                className={FIELD}
              />
              <p className="mt-1.5 text-xs text-muted">Separate with commas to group notes later.</p>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-parchment-deep px-4 py-3">
              <input
                type="checkbox"
                name="isPublic"
                defaultChecked={draft.isPublic ?? false}
                className="mt-0.5 h-4 w-4 accent-[var(--color-amber-glow)]"
              />
              <span className="text-sm text-ink-soft">
                Allow sharing to the community
                <span className="mt-0.5 block text-xs text-muted">
                  Off by default. Your notes stay private until you choose to share them.
                </span>
              </span>
            </label>

            {state.error ? (
              <p role="alert" className="rounded-xl bg-clay/10 px-4 py-3 text-sm text-clay">
                {state.error}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-4">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <SaveButton />
          </div>
        </form>
      </div>
    </div>
  );
}

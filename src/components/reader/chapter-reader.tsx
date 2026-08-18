"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";

import { markChapterRead } from "@/lib/actions/reading";
import { setHighlight, toggleBookmark } from "@/lib/actions/study";
import { HIGHLIGHT_COLORS, type HighlightColor } from "@/lib/constants";
import { NoteComposer } from "@/components/note-composer";
import { useToast } from "@/components/toast";
import { Button, cn } from "@/components/ui";

// ---------------------------------------------------------------------------
// The reading surface.
//
// Verses render as inline spans inside a single flowing paragraph block, the
// way a printed Bible reads, rather than as a list of rows — that is what makes
// long-form reading comfortable. Tapping a verse selects it; a floating
// toolbar then offers highlight / note / bookmark / copy / share for the
// selection.
// ---------------------------------------------------------------------------

export type ReaderVerse = { number: number; text: string };

type Props = {
  bookId: number;
  bookName: string;
  bookSlug: string;
  chapter: number;
  verses: ReaderVerse[];
  /** verse number -> colour, for verses this user has highlighted. */
  highlights: Record<number, string>;
  /** Verse numbers with a bookmark (0 = whole chapter). */
  bookmarks: number[];
  /** Verse numbers that have at least one note attached. */
  notedVerses: number[];
  alreadyRead: boolean;
  signedIn: boolean;
};

const HIGHLIGHT_BG: Record<string, string> = {
  amber: "bg-hl-amber",
  rose: "bg-hl-rose",
  sky: "bg-hl-sky",
  emerald: "bg-hl-emerald",
  violet: "bg-hl-violet",
};

const SWATCH: Record<HighlightColor, string> = {
  amber: "bg-hl-amber",
  rose: "bg-hl-rose",
  sky: "bg-hl-sky",
  emerald: "bg-hl-emerald",
  violet: "bg-hl-violet",
};

export function ChapterReader({
  bookId,
  bookName,
  bookSlug,
  chapter,
  verses,
  highlights,
  bookmarks,
  notedVerses,
  alreadyRead,
  signedIn,
}: Props) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  const [selected, setSelected] = useState<number[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [read, setRead] = useState(alreadyRead);

  // Server state can change under us (e.g. after revalidation); keep in sync.
  useEffect(() => setRead(alreadyRead), [alreadyRead, bookId, chapter]);
  // Moving to another chapter clears any lingering selection.
  useEffect(() => setSelected([]), [bookId, chapter]);

  const noteSet = useMemo(() => new Set(notedVerses), [notedVerses]);
  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);

  const sortedSelection = useMemo(() => [...selected].sort((a, b) => a - b), [selected]);

  const selectionLabel = useMemo(() => {
    if (sortedSelection.length === 0) return "";
    const first = sortedSelection[0];
    const last = sortedSelection[sortedSelection.length - 1];
    // Contiguous runs read as a range; scattered picks are listed.
    const contiguous = sortedSelection.every((v, i) => v === first + i);
    if (sortedSelection.length === 1) return `${bookName} ${chapter}:${first}`;
    if (contiguous) return `${bookName} ${chapter}:${first}–${last}`;
    return `${bookName} ${chapter}:${sortedSelection.join(",")}`;
  }, [sortedSelection, bookName, chapter]);

  const selectionText = useMemo(
    () =>
      verses
        .filter((v) => selected.includes(v.number))
        .map((v) => v.text)
        .join(" "),
    [verses, selected],
  );

  function requireAuth(): boolean {
    if (signedIn) return true;
    toast({
      title: "Sign in to save this",
      description: "Highlights, notes and streaks are kept with your account.",
      emoji: "🕊️",
    });
    return false;
  }

  const toggleVerse = useCallback((number: number) => {
    setSelected((current) =>
      current.includes(number) ? current.filter((n) => n !== number) : [...current, number],
    );
  }, []);

  function applyHighlight(color: HighlightColor) {
    if (!requireAuth()) return;
    const targets = sortedSelection;
    startTransition(async () => {
      for (const verse of targets) {
        await setHighlight(bookId, chapter, verse, color);
      }
      setSelected([]);
      router.refresh();
    });
  }

  function clearHighlight() {
    if (!requireAuth()) return;
    const targets = sortedSelection;
    startTransition(async () => {
      for (const verse of targets) {
        await setHighlight(bookId, chapter, verse, null);
      }
      setSelected([]);
      router.refresh();
    });
  }

  function bookmarkSelection() {
    if (!requireAuth()) return;
    const verse = sortedSelection[0] ?? 0;
    startTransition(async () => {
      const result = await toggleBookmark(bookId, chapter, verse, selectionLabel);
      toast({
        title: result.bookmarked ? "Bookmarked" : "Bookmark removed",
        emoji: result.bookmarked ? "🔖" : "↩️",
      });
      setSelected([]);
      router.refresh();
    });
  }

  async function copySelection() {
    const payload = `"${selectionText}"\n— ${selectionLabel} (KJV)`;
    try {
      await navigator.clipboard.writeText(payload);
      toast({ title: "Copied to clipboard", emoji: "📋" });
    } catch {
      toast({ title: "Couldn't copy", description: "Your browser blocked clipboard access." });
    }
  }

  async function shareSelection() {
    const payload = `"${selectionText}"\n— ${selectionLabel} (KJV)`;
    // The Web Share API is the native path on mobile; clipboard is the fallback.
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: selectionLabel, text: payload });
        return;
      } catch {
        // User dismissed the share sheet — nothing to report.
        return;
      }
    }
    await copySelection();
  }

  function handleMarkRead() {
    if (!requireAuth()) return;
    startTransition(async () => {
      const result = await markChapterRead(bookId, chapter);
      setRead(true);

      if (result.streak.advanced) {
        toast({
          title: `${result.streak.current}-day streak!`,
          description: result.streak.usedFreeze
            ? "A streak freeze covered your missed day."
            : "Same time tomorrow?",
          emoji: "🔥",
          celebrate: true,
        });
      } else if (!result.alreadyRead) {
        toast({ title: `${bookName} ${chapter} complete`, emoji: "✓" });
      }

      for (const badge of result.unlocked) {
        toast({
          title: `Achievement: ${badge.name}`,
          description: badge.description,
          emoji: badge.emoji,
          celebrate: true,
        });
      }

      router.refresh();
    });
  }

  return (
    <>
      <div
        className={cn(
          "scripture measure-comfortable mx-auto px-5 pb-40 text-ink sm:px-6",
          // Leave room for the floating toolbar so it never covers the last verse.
          selected.length > 0 && "pb-56",
        )}
      >
        <p className="text-pretty">
          {verses.map((verse) => {
            const isSelected = selected.includes(verse.number);
            const highlight = highlights[verse.number];

            return (
              <span key={verse.number} id={`v${verse.number}`}>
                <span
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`Verse ${verse.number}`}
                  onClick={() => toggleVerse(verse.number)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleVerse(verse.number);
                    }
                  }}
                  className={cn(
                    "cursor-pointer rounded-[3px] transition-colors duration-150",
                    highlight && HIGHLIGHT_BG[highlight],
                    isSelected &&
                      "bg-amber-glow/25 shadow-[0_0_0_2px_color-mix(in_srgb,var(--color-amber-glow)_45%,transparent)]",
                  )}
                >
                  <sup className="mr-0.5 select-none align-super font-sans text-[0.62em] font-semibold text-amber-deep/80">
                    {verse.number}
                  </sup>
                  {verse.text}
                  {noteSet.has(verse.number) ? (
                    <span className="ml-0.5 select-none align-super text-[0.6em]" title="You have a note here" aria-label="has note">
                      ✍️
                    </span>
                  ) : null}
                  {bookmarkSet.has(verse.number) ? (
                    <span className="ml-0.5 select-none align-super text-[0.6em]" title="Bookmarked" aria-label="bookmarked">
                      🔖
                    </span>
                  ) : null}
                </span>{" "}
              </span>
            );
          })}
        </p>

        {/* End-of-chapter completion control. */}
        <div className="mt-12 flex flex-col items-center gap-3 border-t border-line pt-8">
          {read ? (
            <p className="flex items-center gap-2 text-sm font-medium text-olive">
              <span aria-hidden>✓</span> You&apos;ve read this chapter
            </p>
          ) : (
            <Button size="lg" onClick={handleMarkRead} disabled={pending}>
              {pending ? "Saving…" : "Mark chapter as read"}
            </Button>
          )}
          <p className="text-xs text-muted">Tap any verse to highlight, note, or share it.</p>
        </div>
      </div>

      {/* Floating selection toolbar */}
      {selected.length > 0 ? (
        <div className="animate-rise fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-lg rounded-2xl border border-line bg-surface/97 p-3 shadow-2xl backdrop-blur">
            <div className="mb-2.5 flex items-center justify-between px-1">
              <span className="text-sm font-semibold text-ink">{selectionLabel}</span>
              <button
                type="button"
                onClick={() => setSelected([])}
                className="text-xs font-medium text-muted hover:text-ink"
              >
                Clear
              </button>
            </div>

            <div className="mb-2.5 flex items-center gap-2">
              {HIGHLIGHT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => applyHighlight(color)}
                  aria-label={`Highlight ${color}`}
                  className={cn(
                    "h-8 flex-1 rounded-lg border border-line transition-transform hover:scale-105",
                    SWATCH[color],
                  )}
                />
              ))}
              <button
                type="button"
                onClick={clearHighlight}
                aria-label="Remove highlight"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:text-clay"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <ToolbarAction label="Note" emoji="✍️" onClick={() => (requireAuth() ? setComposerOpen(true) : null)} />
              <ToolbarAction label="Bookmark" emoji="🔖" onClick={bookmarkSelection} />
              <ToolbarAction label="Copy" emoji="📋" onClick={copySelection} />
              <ToolbarAction label="Share" emoji="🔗" onClick={shareSelection} />
            </div>
          </div>
        </div>
      ) : null}

      {composerOpen ? (
        <NoteComposer
          draft={{
            bookId,
            chapter,
            verseStart: sortedSelection[0],
            verseEnd: sortedSelection[sortedSelection.length - 1],
          }}
          referenceLabel={selectionLabel}
          quote={selectionText}
          onClose={() => {
            setComposerOpen(false);
            setSelected([]);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

function ToolbarAction({
  label,
  emoji,
  onClick,
}: {
  label: string;
  emoji: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[0.7rem] font-medium text-ink-soft transition-colors hover:bg-parchment-deep hover:text-ink"
    >
      <span className="text-base" aria-hidden>
        {emoji}
      </span>
      {label}
    </button>
  );
}

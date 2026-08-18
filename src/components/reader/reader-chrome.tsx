"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { BOOKS, NEW_TESTAMENT, OLD_TESTAMENT } from "@/lib/books";
import { cn } from "@/components/ui";

// ---------------------------------------------------------------------------
// Reader chrome: the passage picker, type controls, and chapter paging.
// Deliberately quiet — it recedes so the text can lead.
// ---------------------------------------------------------------------------

type Props = {
  bookSlug: string;
  bookName: string;
  chapter: number;
  prevHref: string | null;
  nextHref: string | null;
};

export function ReaderChrome({ bookSlug, bookName, chapter, prevHref, nextHref }: Props) {
  const router = useRouter();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // ← / → page between chapters, as long as the user isn't typing.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft" && prevHref) router.push(prevHref);
      if (e.key === "ArrowRight" && nextHref) router.push(nextHref);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [prevHref, nextHref, router]);

  return (
    <>
      <div className="sticky top-16 z-30 border-b border-line/70 bg-parchment/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 font-serif text-lg font-semibold text-ink transition-colors hover:bg-parchment-deep"
            aria-haspopup="dialog"
          >
            {bookName} {chapter}
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-muted" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          <div className="ml-auto flex items-center gap-1">
            <TypeControls open={settingsOpen} onOpenChange={setSettingsOpen} />

            <PagerLink href={prevHref} label="Previous chapter" direction="left" />
            <PagerLink href={nextHref} label="Next chapter" direction="right" />
          </div>
        </div>
      </div>

      {pickerOpen ? (
        <PassagePicker
          activeBookSlug={bookSlug}
          activeChapter={chapter}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}
    </>
  );
}

function PagerLink({
  href,
  label,
  direction,
}: {
  href: string | null;
  label: string;
  direction: "left" | "right";
}) {
  const icon = (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={direction === "left" ? "m14 6-6 6 6 6" : "m10 6 6 6-6 6"} />
    </svg>
  );

  if (!href) {
    return (
      <span className="rounded-full p-2 text-muted/35" aria-hidden>
        {icon}
      </span>
    );
  }

  return (
    <Link
      href={href}
      aria-label={label}
      className="rounded-full p-2 text-ink-soft transition-colors hover:bg-parchment-deep hover:text-ink"
    >
      {icon}
    </Link>
  );
}

// --- Type size / width ------------------------------------------------------

const SIZES = ["1rem", "1.0625rem", "1.1875rem", "1.3125rem", "1.5rem", "1.75rem"];

function TypeControls({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [index, setIndex] = useState(2);
  const ref = useRef<HTMLDivElement>(null);

  // Restore the saved size (the inline script in layout.tsx already applied it
  // to avoid a flash; this just syncs the control's position).
  useEffect(() => {
    const saved = localStorage.getItem("faithgate-reader-size");
    const found = saved ? SIZES.indexOf(saved) : -1;
    if (found >= 0) setIndex(found);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onOpenChange(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, onOpenChange]);

  function apply(next: number) {
    const clamped = Math.max(0, Math.min(SIZES.length - 1, next));
    setIndex(clamped);
    document.documentElement.style.setProperty("--reader-font-size", SIZES[clamped]);
    localStorage.setItem("faithgate-reader-size", SIZES[clamped]);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label="Text size"
        aria-expanded={open}
        className="rounded-full px-2.5 py-2 text-ink-soft transition-colors hover:bg-parchment-deep hover:text-ink"
      >
        <span className="font-serif text-base leading-none">A</span>
        <span className="font-serif text-xs leading-none">A</span>
      </button>

      {open ? (
        <div className="animate-rise absolute right-0 top-11 z-40 w-56 rounded-2xl border border-line bg-surface p-3 shadow-xl">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Text size</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => apply(index - 1)}
              disabled={index === 0}
              className="h-9 flex-1 rounded-lg border border-line font-serif text-sm text-ink disabled:opacity-40"
              aria-label="Smaller text"
            >
              A−
            </button>
            <button
              type="button"
              onClick={() => apply(index + 1)}
              disabled={index === SIZES.length - 1}
              className="h-9 flex-1 rounded-lg border border-line font-serif text-lg text-ink disabled:opacity-40"
              aria-label="Larger text"
            >
              A+
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// --- Book / chapter picker --------------------------------------------------

function PassagePicker({
  activeBookSlug,
  activeChapter,
  onClose,
}: {
  activeBookSlug: string;
  activeChapter: number;
  onClose: () => void;
}) {
  const [testament, setTestament] = useState<"OT" | "NT">(
    BOOKS.find((b) => b.slug === activeBookSlug)?.testament ?? "OT",
  );
  // Two-step: choose a book, then a chapter — far fewer taps on a phone than
  // one giant list of 1,189 chapters.
  const [bookSlug, setBookSlug] = useState<string | null>(activeBookSlug);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const book = BOOKS.find((b) => b.slug === bookSlug);
  const list = testament === "OT" ? OLD_TESTAMENT : NEW_TESTAMENT;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-ink/35 backdrop-blur-sm" onClick={onClose} aria-hidden />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose a passage"
        className="animate-rise relative flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[var(--radius-xl2)] border border-line bg-surface shadow-2xl sm:rounded-[var(--radius-xl2)]"
      >
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          {book ? (
            <button
              type="button"
              onClick={() => setBookSlug(null)}
              className="rounded-full px-2 py-1 text-sm font-medium text-amber-deep hover:bg-amber-wash"
            >
              ← Books
            </button>
          ) : (
            <div className="flex rounded-full bg-parchment-deep p-1">
              {(["OT", "NT"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTestament(t)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                    testament === t ? "bg-surface text-ink shadow-sm" : "text-muted",
                  )}
                >
                  {t === "OT" ? "Old Testament" : "New Testament"}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ml-auto rounded-full p-1.5 text-muted hover:bg-parchment-deep hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {book ? (
            <>
              <h3 className="mb-3 font-serif text-lg font-semibold text-ink">{book.name}</h3>
              <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
                {Array.from({ length: book.chapterCount }, (_, i) => i + 1).map((c) => (
                  <Link
                    key={c}
                    href={`/read/${book.slug}/${c}`}
                    onClick={onClose}
                    className={cn(
                      "flex h-11 items-center justify-center rounded-xl border text-sm font-medium transition-colors",
                      book.slug === activeBookSlug && c === activeChapter
                        ? "border-amber-glow bg-amber-wash text-amber-deep"
                        : "border-line text-ink-soft hover:border-amber-glow hover:text-amber-deep",
                    )}
                  >
                    {c}
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {list.map((b) => (
                <button
                  key={b.slug}
                  type="button"
                  onClick={() => setBookSlug(b.slug)}
                  className={cn(
                    "rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
                    b.slug === activeBookSlug
                      ? "bg-amber-wash text-amber-deep"
                      : "text-ink-soft hover:bg-parchment-deep hover:text-ink",
                  )}
                >
                  {b.name}
                  <span className="ml-1.5 text-xs text-muted">{b.chapterCount}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

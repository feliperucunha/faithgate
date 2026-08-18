import type { Metadata } from "next";
import Link from "next/link";

import { Card, EmptyState, cn } from "@/components/ui";
import { searchScripture } from "@/lib/scripture";

export const metadata: Metadata = {
  title: "Search",
  description: "Search the full text of the King James Version, or jump straight to a reference.",
};

const PAGE_SIZE = 25;

const SUGGESTIONS = [
  "love one another",
  "fear not",
  "John 3:16",
  "Psalm 121",
  "living water",
  "the fruit of the Spirit",
];

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; testament?: string; page?: string }>;
}) {
  const { q = "", testament, page: pageParam } = await searchParams;
  const query = q.trim();
  const page = Math.max(1, Number(pageParam) || 1);
  const scope = testament === "OT" || testament === "NT" ? testament : undefined;

  const result = query
    ? await searchScripture(query, {
        testament: scope,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      })
    : null;

  const totalPages = result ? Math.ceil(result.total / PAGE_SIZE) : 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        Search
      </h1>
      <p className="mt-2 text-sm text-muted">
        Search all 31,100 verses, or type a reference like “Romans 8” to jump straight there.
      </p>

      <form action="/search" className="mt-6">
        <div className="flex gap-2">
          <input
            type="search"
            name="q"
            defaultValue={query}
            autoFocus={!query}
            placeholder="Words, phrases, or a reference…"
            className="min-w-0 flex-1 rounded-full border border-line bg-surface px-5 py-3 text-[0.95rem] text-ink placeholder:text-muted/70 focus:border-amber-glow focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-full bg-amber-glow px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-amber-deep dark:text-[#241a0e]"
          >
            Search
          </button>
        </div>

        <div className="mt-3 flex gap-1 rounded-full bg-parchment-deep p-1 text-sm">
          {[
            { value: "", label: "Whole Bible" },
            { value: "OT", label: "Old Testament" },
            { value: "NT", label: "New Testament" },
          ].map((option) => (
            <label
              key={option.value}
              className={cn(
                "flex-1 cursor-pointer rounded-full px-3 py-1.5 text-center font-medium transition-colors",
                (scope ?? "") === option.value
                  ? "bg-surface text-ink shadow-sm"
                  : "text-muted hover:text-ink",
              )}
            >
              <input
                type="radio"
                name="testament"
                value={option.value}
                defaultChecked={(scope ?? "") === option.value}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
      </form>

      {!query ? (
        <div className="mt-8">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Try</p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <Link
                key={s}
                href={`/search?q=${encodeURIComponent(s)}`}
                className="rounded-full border border-line bg-surface px-4 py-2 text-sm text-ink-soft transition-colors hover:border-amber-glow hover:text-amber-deep"
              >
                {s}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {/* A reference match jumps the user straight to the passage. */}
      {result?.reference ? (
        <Card className="mt-7 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-deep">
            Go to passage
          </p>
          <Link
            href={`/read/${result.reference.book.slug}/${result.reference.chapter}${
              result.reference.verse ? `#v${result.reference.verse}` : ""
            }`}
            className="mt-1 block font-serif text-xl font-semibold text-ink hover:text-amber-deep"
          >
            {result.reference.book.name} {result.reference.chapter}
            {result.reference.verse ? `:${result.reference.verse}` : ""} →
          </Link>
        </Card>
      ) : null}

      {result ? (
        <section className="mt-7">
          <p className="mb-4 text-sm text-muted">
            {result.total === 0
              ? "No verses matched."
              : `${result.total.toLocaleString()} ${result.total === 1 ? "verse" : "verses"} matched “${query}”`}
          </p>

          {result.hits.length === 0 && !result.reference ? (
            <EmptyState
              emoji="🔍"
              title="Nothing found"
              description="Try fewer words, or a different phrase. Search matches the King James wording exactly."
            />
          ) : (
            <div className="space-y-3">
              {result.hits.map((hit) => (
                <Link
                  key={`${hit.book.id}-${hit.chapter}-${hit.number}`}
                  href={`/read/${hit.book.slug}/${hit.chapter}#v${hit.number}`}
                  className="block rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-amber-glow"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-deep">
                    {hit.book.name} {hit.chapter}:{hit.number}
                  </p>
                  <p className="scripture mt-1.5 text-[1rem] leading-relaxed text-ink">
                    <Highlighted text={hit.text} term={query} />
                  </p>
                </Link>
              ))}
            </div>
          )}

          {totalPages > 1 ? (
            <nav className="mt-7 flex items-center justify-between" aria-label="Search pagination">
              {page > 1 ? (
                <Link
                  href={`/search?q=${encodeURIComponent(query)}${scope ? `&testament=${scope}` : ""}&page=${page - 1}`}
                  className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink-soft hover:border-amber-glow"
                >
                  ← Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm text-muted">
                Page {page} of {totalPages.toLocaleString()}
              </span>
              {page < totalPages ? (
                <Link
                  href={`/search?q=${encodeURIComponent(query)}${scope ? `&testament=${scope}` : ""}&page=${page + 1}`}
                  className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink-soft hover:border-amber-glow"
                >
                  Next →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

/** Emphasise the matched term inside a verse without using dangerouslySetInnerHTML. */
function Highlighted({ text, term }: { text: string; term: string }) {
  const index = text.toLowerCase().indexOf(term.toLowerCase());
  if (index === -1) return <>{text}</>;

  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-[3px] bg-hl-amber px-0.5 text-ink">
        {text.slice(index, index + term.length)}
      </mark>
      {text.slice(index + term.length)}
    </>
  );
}

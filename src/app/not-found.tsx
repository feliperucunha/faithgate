import { LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-lg flex-col items-center justify-center px-5 text-center">
      <span className="text-5xl" aria-hidden>
        🕊️
      </span>
      <h1 className="mt-5 font-serif text-3xl font-semibold tracking-tight text-ink">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        The link may be broken, or the passage reference may not exist — Obadiah only has one
        chapter, after all.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <LinkButton href="/read">Browse the Bible</LinkButton>
        <LinkButton href="/" variant="secondary">
          Back to Today
        </LinkButton>
      </div>
    </div>
  );
}

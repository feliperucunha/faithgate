"use client";

import { useEffect } from "react";

import { Button, LinkButton } from "@/components/ui";

/**
 * Route-level error boundary. Next.js renders this in place of the page when a
 * server or client render throws, so a single failure never blanks the app.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // In a real deployment this is where an error reporter would be called.
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-lg flex-col items-center justify-center px-5 text-center">
      <span className="text-5xl" aria-hidden>
        🌥️
      </span>
      <h1 className="mt-5 font-serif text-3xl font-semibold tracking-tight text-ink">
        Something went wrong
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        That&apos;s on us, not on you. Try again — your reading, notes and streak are safe.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <LinkButton href="/" variant="secondary">
          Back to Today
        </LinkButton>
      </div>
    </div>
  );
}

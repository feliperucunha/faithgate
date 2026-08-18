import Link from "next/link";

import { getCurrentUser } from "@/lib/auth";
import { getStreak } from "@/lib/streak";
import { DesktopNav } from "./nav";
import { LinkButton } from "./ui";
import { UserMenu } from "./user-menu";

/** Sticky top bar. Shows the live streak so it's always one glance away. */
export async function Header() {
  const user = await getCurrentUser();
  const streak = user ? await getStreak(user.id, user.timezone) : null;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-parchment/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label="FaithGate — home">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-glow text-lg shadow-sm"
            aria-hidden
          >
            🕊️
          </span>
          <span className="font-serif text-xl font-semibold tracking-tight text-ink">FaithGate</span>
        </Link>

        {user ? <div className="ml-4"><DesktopNav /></div> : null}

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <Link
                href="/search"
                aria-label="Search scripture"
                className="hidden rounded-full p-2 text-ink-soft transition-colors hover:bg-parchment-deep hover:text-ink sm:block"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                  <circle cx="11" cy="11" r="6.5" />
                  <path d="m16 16 4.5 4.5" />
                </svg>
              </Link>

              {streak ? (
                <Link
                  href="/profile"
                  title={`${streak.currentStreak}-day streak`}
                  className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-amber-glow"
                >
                  <span className={streak.readToday ? "" : "opacity-45 grayscale"} aria-hidden>
                    🔥
                  </span>
                  <span>{streak.currentStreak}</span>
                  <span className="sr-only">day reading streak</span>
                </Link>
              ) : null}

              <UserMenu name={user.name} emoji={user.avatarEmoji} />
            </>
          ) : (
            <>
              <LinkButton href="/sign-in" variant="ghost" size="sm">
                Sign in
              </LinkButton>
              <LinkButton href="/sign-up" size="sm">
                Get started
              </LinkButton>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

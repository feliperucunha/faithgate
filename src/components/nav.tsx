"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "./ui";

// ---------------------------------------------------------------------------
// Navigation. One source of truth for the destinations, rendered twice:
// a horizontal bar on desktop and a thumb-reachable tab bar on mobile.
// ---------------------------------------------------------------------------

const LINKS = [
  { href: "/", label: "Today", icon: HomeIcon },
  { href: "/read", label: "Read", icon: BookIcon },
  { href: "/plans", label: "Plans", icon: RouteIcon },
  { href: "/library", label: "Library", icon: NotesIcon },
  { href: "/community", label: "Community", icon: PeopleIcon },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DesktopNav() {
  const pathname = usePathname();
  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
      {LINKS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(pathname, href) ? "page" : undefined}
          className={cn(
            "rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
            isActive(pathname, href)
              ? "bg-amber-wash text-amber-deep"
              : "text-ink-soft hover:bg-parchment-deep hover:text-ink",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function MobileNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();

  // The reader is a full-screen, distraction-free surface — the tab bar would
  // compete with the text, so it hides while reading a chapter.
  const inReader = /^\/read\/[^/]+\/\d+/.test(pathname);
  if (inReader || !signedIn) return null;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      aria-label="Primary"
    >
      <div className="mx-auto flex max-w-lg items-stretch justify-between px-2">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 px-1 py-2.5 text-[0.68rem] font-medium transition-colors",
                active ? "text-amber-deep" : "text-muted",
              )}
            >
              <Icon active={active} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// --- Icons (inline SVG keeps the bundle free of an icon dependency) ---------

type IconProps = { active?: boolean };
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function HomeIcon({ active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke} aria-hidden>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.12 : 0} />
    </svg>
  );
}

function BookIcon({ active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke} aria-hidden>
      <path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H11v18H5.5A1.5 1.5 0 0 1 4 19.5Z" fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.12 : 0} />
      <path d="M20 4.5A1.5 1.5 0 0 0 18.5 3H13v18h5.5a1.5 1.5 0 0 0 1.5-1.5Z" />
    </svg>
  );
}

function RouteIcon({ active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke} aria-hidden>
      <circle cx="6" cy="6" r="2.5" fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.15 : 0} />
      <circle cx="18" cy="18" r="2.5" fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.15 : 0} />
      <path d="M8.5 6H14a3.5 3.5 0 0 1 0 7h-4a3.5 3.5 0 0 0 0 7h5.5" />
    </svg>
  );
}

function NotesIcon({ active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke} aria-hidden>
      <rect x="4" y="3" width="16" height="18" rx="2" fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.12 : 0} />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  );
}

function PeopleIcon({ active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke} aria-hidden>
      <circle cx="9" cy="8" r="3.2" fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.15 : 0} />
      <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
      <path d="M16 5.5a3.2 3.2 0 0 1 0 6.4M17 20a5.6 5.6 0 0 0-1.6-4" />
    </svg>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { signOut } from "@/lib/actions/auth";
import { Avatar, cn } from "./ui";

/** Header dropdown: profile, appearance toggle, sign out. */
export function UserMenu({ name, emoji }: { name: string; emoji: string }) {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("faithgate-theme", next ? "dark" : "light");
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="rounded-full transition-transform hover:scale-105"
      >
        <Avatar emoji={emoji} name={name} size="sm" />
      </button>

      {open ? (
        <div
          role="menu"
          className="animate-rise absolute right-0 top-11 z-50 w-56 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-xl"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold text-ink">{name}</p>
          </div>
          <div className="my-1 h-px bg-line" />

          <MenuLink href="/profile" onClick={() => setOpen(false)}>
            Profile &amp; stats
          </MenuLink>
          <MenuLink href="/library" onClick={() => setOpen(false)}>
            My library
          </MenuLink>
          <MenuLink href="/search" onClick={() => setOpen(false)}>
            Search scripture
          </MenuLink>

          <button
            type="button"
            role="menuitem"
            onClick={toggleTheme}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-parchment-deep hover:text-ink"
          >
            <span>{dark ? "Light mode" : "Dark mode"}</span>
            <span aria-hidden>{dark ? "☀️" : "🌙"}</span>
          </button>

          <div className="my-1 h-px bg-line" />
          <form action={signOut}>
            <button
              type="submit"
              role="menuitem"
              className="w-full rounded-xl px-3 py-2 text-left text-sm text-clay transition-colors hover:bg-clay/10"
            >
              Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  children,
  onClick,
  className,
}: {
  href: string;
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClick}
      className={cn(
        "block rounded-xl px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-parchment-deep hover:text-ink",
        className,
      )}
    >
      {children}
    </Link>
  );
}

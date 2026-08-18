// ---------------------------------------------------------------------------
// Calendar helpers.
//
// Streaks are a *calendar* concept, not an instant-in-time one: "did I read
// yesterday?" must be answered in the reader's own timezone, or someone in
// Sydney loses a streak at 11am. Every helper here therefore takes an IANA
// timezone and works on YYYY-MM-DD strings, which sort and compare correctly
// as plain text and carry no hidden offset.
// ---------------------------------------------------------------------------

/** Today's local calendar date in `timeZone`, as YYYY-MM-DD. */
export function localDateString(timeZone: string, at: Date = new Date()): string {
  try {
    // "en-CA" formats as YYYY-MM-DD, which is exactly the shape we store.
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(at);
  } catch {
    // Unknown/invalid timezone strings fall back to UTC rather than throwing.
    return at.toISOString().slice(0, 10);
  }
}

/** Parse YYYY-MM-DD into a UTC-anchored Date, safe for day arithmetic. */
export function parseDateString(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Shift a YYYY-MM-DD string by whole days (negative shifts backwards). */
export function addDays(date: string, days: number): string {
  const d = parseDateString(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days between two YYYY-MM-DD strings (`to - from`). */
export function daysBetween(from: string, to: string): number {
  const ms = parseDateString(to).getTime() - parseDateString(from).getTime();
  return Math.round(ms / 86_400_000);
}

/** "Jan 5, 2026" */
export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? parseDateString(date) : date;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/** Compact relative time for feeds: "just now", "4h ago", "3d ago". */
export function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return formatDate(date);
}

/** A short list of common IANA zones for the settings picker. */
export const COMMON_TIMEZONES = [
  "UTC",
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Kyiv",
  "Africa/Lagos",
  "Africa/Nairobi",
  "Africa/Johannesburg",
  "Asia/Jerusalem",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Manila",
  "Asia/Singapore",
  "Asia/Seoul",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
];

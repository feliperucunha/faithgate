"use client";

import { useCallback, useEffect, useState } from "react";

import { Button, Card } from "./ui";

// ---------------------------------------------------------------------------
// Daily reading reminder.
//
// This is a *local* notification, not a push subscription: no service worker
// and no server infrastructure. When FaithGate is open (or reopened) at or after
// the chosen hour, and today's reading isn't done, it fires a browser
// notification — once per day, tracked in localStorage.
//
// The copy below is deliberately honest about that limitation rather than
// promising a push notification the app can't send.
// ---------------------------------------------------------------------------

const LAST_NOTIFIED_KEY = "faithgate-last-reminder";

export function DailyReminder({
  reminderHour,
  readToday,
  todayDate,
  nextReference,
}: {
  reminderHour: number | null;
  readToday: boolean;
  /** The user's local YYYY-MM-DD, computed on the server against their timezone. */
  todayDate: string;
  nextReference: { label: string; href: string } | null;
}) {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    setPermission(Notification.permission);
  }, []);

  const maybeNotify = useCallback(() => {
    if (permission !== "granted" || reminderHour === null || readToday) return;
    if (new Date().getHours() < reminderHour) return;
    // Only one nudge per local day.
    if (localStorage.getItem(LAST_NOTIFIED_KEY) === todayDate) return;

    localStorage.setItem(LAST_NOTIFIED_KEY, todayDate);
    new Notification("Time to read", {
      body: nextReference
        ? `Today's reading: ${nextReference.label}`
        : "A few minutes in the Word — your streak is waiting.",
      icon: "/icon.svg",
      tag: "faithgate-daily",
    });
  }, [permission, reminderHour, readToday, todayDate, nextReference]);

  useEffect(() => {
    maybeNotify();
    // Re-check hourly for sessions left open across the reminder time.
    const timer = setInterval(maybeNotify, 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, [maybeNotify]);

  if (permission === "unsupported" || reminderHour === null) return null;

  return (
    <Card className="p-5">
      <h2 className="font-serif text-base font-semibold text-ink">Daily reminder</h2>
      {permission === "granted" ? (
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Reminders are on. FaithGate will nudge you at or after{" "}
          <span className="font-medium text-ink-soft">{formatHour(reminderHour)}</span> whenever
          it&apos;s open and you haven&apos;t read yet.
        </p>
      ) : permission === "denied" ? (
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Notifications are blocked for this site. You can re-enable them in your browser&apos;s
          site settings.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Let FaithGate nudge you at {formatHour(reminderHour)} when you haven&apos;t read yet.
          </p>
          <Button
            size="sm"
            className="mt-3"
            onClick={async () => setPermission(await Notification.requestPermission())}
          >
            Enable notifications
          </Button>
        </>
      )}
    </Card>
  );
}

function formatHour(hour: number) {
  const suffix = hour < 12 ? "am" : "pm";
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:00 ${suffix}`;
}

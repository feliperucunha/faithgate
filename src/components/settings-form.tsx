"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

import { updateProfile, type FormState } from "@/lib/actions/auth";
import { COMMON_TIMEZONES } from "@/lib/dates";
import { useToast } from "./toast";
import { Button, cn } from "./ui";

const FIELD =
  "w-full rounded-xl border border-line bg-parchment px-4 py-3 text-[0.95rem] text-ink placeholder:text-muted/70 focus:border-amber-glow focus:outline-none";

/** A small palette of avatar emoji — friendlier than an upload flow. */
const AVATARS = ["🕊️", "🌻", "📖", "☕", "🌱", "🍞", "🐑", "⛰️", "🌊", "⭐", "🔥", "🌿"];

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Saving…" : "Save changes"}
    </Button>
  );
}

export function SettingsForm({
  name,
  bio,
  avatarEmoji,
  timezone,
  shareActivity,
  dailyReminderHour,
}: {
  name: string;
  bio: string;
  avatarEmoji: string;
  timezone: string;
  shareActivity: boolean;
  dailyReminderHour: number | null;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(updateProfile, {});
  const [avatar, setAvatar] = useState(avatarEmoji);
  const toast = useToast();

  useEffect(() => {
    if (state.ok) toast({ title: "Profile updated", emoji: "✓" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ok]);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="avatarEmoji" value={avatar} />

      <div>
        <span className="mb-2 block text-sm font-medium text-ink-soft">Avatar</span>
        <div className="flex flex-wrap gap-1.5">
          {AVATARS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setAvatar(emoji)}
              aria-pressed={avatar === emoji}
              aria-label={`Choose ${emoji}`}
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-xl border text-xl transition-colors",
                avatar === emoji
                  ? "border-amber-glow bg-amber-wash"
                  : "border-line bg-surface hover:border-amber-glow",
              )}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-ink-soft">
          Name
        </label>
        <input id="name" name="name" defaultValue={name} required className={FIELD} />
      </div>

      <div>
        <label htmlFor="bio" className="mb-1.5 block text-sm font-medium text-ink-soft">
          About you
        </label>
        <textarea
          id="bio"
          name="bio"
          defaultValue={bio}
          rows={3}
          maxLength={280}
          placeholder="A sentence others will see next to your posts."
          className={`${FIELD} resize-y`}
        />
      </div>

      <div>
        <label htmlFor="timezone" className="mb-1.5 block text-sm font-medium text-ink-soft">
          Timezone
        </label>
        <select id="timezone" name="timezone" defaultValue={timezone} className={FIELD}>
          {COMMON_TIMEZONES.map((tz) => (
            <option key={tz} value={tz}>
              {tz.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-xs text-muted">
          Your streak day starts and ends at midnight here.
        </p>
      </div>

      <div>
        <label htmlFor="dailyReminderHour" className="mb-1.5 block text-sm font-medium text-ink-soft">
          Daily reading reminder
        </label>
        <select
          id="dailyReminderHour"
          name="dailyReminderHour"
          defaultValue={dailyReminderHour === null ? "off" : String(dailyReminderHour)}
          className={FIELD}
        >
          <option value="off">No reminder</option>
          {Array.from({ length: 24 }, (_, hour) => (
            <option key={hour} value={hour}>
              {formatHour(hour)}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-xs text-muted">
          Saved with your account. Browser notifications can be enabled from the reminder card
          above.
        </p>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-parchment-deep px-4 py-3">
        <input
          type="checkbox"
          name="shareActivity"
          defaultChecked={shareActivity}
          className="mt-0.5 h-4 w-4 accent-[var(--color-amber-glow)]"
        />
        <span className="text-sm text-ink-soft">
          Show my reading and highlights in the community
          <span className="mt-0.5 block text-xs text-muted">
            Only which chapters and verses — never your notes.
          </span>
        </span>
      </label>

      {state.error ? (
        <p role="alert" className="rounded-xl bg-clay/10 px-4 py-3 text-sm text-clay">
          {state.error}
        </p>
      ) : null}

      <SaveButton />
    </form>
  );
}

function formatHour(hour: number) {
  const suffix = hour < 12 ? "am" : "pm";
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:00 ${suffix}`;
}

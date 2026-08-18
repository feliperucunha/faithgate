"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

import { signIn, signUp, type FormState } from "@/lib/actions/auth";
import { COMMON_TIMEZONES } from "@/lib/dates";
import { Button, Card } from "./ui";

const INPUT_CLASS =
  "w-full rounded-xl border border-line bg-parchment px-4 py-3 text-[0.95rem] text-ink placeholder:text-muted/70 transition-colors focus:border-amber-glow focus:outline-none";

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "One moment…" : label}
    </Button>
  );
}

export function AuthForm({ mode, next }: { mode: "sign-in" | "sign-up"; next?: string }) {
  const isSignUp = mode === "sign-up";
  const [state, formAction] = useActionState<FormState, FormData>(
    isSignUp ? signUp : signIn,
    {},
  );

  // Pre-select the visitor's own timezone so streaks roll over at *their*
  // midnight without them having to think about it.
  const [timezone, setTimezone] = useState("UTC");
  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected && COMMON_TIMEZONES.includes(detected)) setTimezone(detected);
  }, []);

  return (
    <Card className="w-full max-w-md p-7 sm:p-9">
      <div className="mb-7 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-wash text-3xl" aria-hidden>
          🕊️
        </div>
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
          {isSignUp ? "Begin your journey" : "Welcome back"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {isSignUp
            ? "Create an account to keep your streak, notes and highlights in one place."
            : "Pick up right where you left off."}
        </p>
      </div>

      <form action={formAction} className="space-y-4">
        <input type="hidden" name="next" value={next ?? "/"} />

        {isSignUp ? (
          <div>
            <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-ink-soft">
              Name
            </label>
            <input id="name" name="name" required autoComplete="name" placeholder="Mary Adeyemi" className={INPUT_CLASS} />
          </div>
        ) : null}

        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink-soft">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink-soft">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={isSignUp ? 8 : undefined}
            autoComplete={isSignUp ? "new-password" : "current-password"}
            placeholder={isSignUp ? "At least 8 characters" : "••••••••"}
            className={INPUT_CLASS}
          />
        </div>

        {isSignUp ? (
          <div>
            <label htmlFor="timezone" className="mb-1.5 block text-sm font-medium text-ink-soft">
              Timezone
            </label>
            <select
              id="timezone"
              name="timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className={INPUT_CLASS}
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace(/_/g, " ")}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-muted">
              Your streak rolls over at midnight here. You can change it later.
            </p>
          </div>
        ) : null}

        {state.error ? (
          <p role="alert" className="rounded-xl bg-clay/10 px-4 py-3 text-sm text-clay">
            {state.error}
          </p>
        ) : null}

        <SubmitButton label={isSignUp ? "Create account" : "Sign in"} />
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {isSignUp ? "Already have an account? " : "New here? "}
        <Link
          href={isSignUp ? "/sign-in" : "/sign-up"}
          className="font-medium text-amber-deep hover:underline"
        >
          {isSignUp ? "Sign in" : "Create one"}
        </Link>
      </p>

      {!isSignUp ? (
        <p className="mt-4 rounded-xl bg-parchment-deep px-4 py-3 text-center text-xs leading-relaxed text-muted">
          Exploring the demo? Sign in as{" "}
          <span className="font-medium text-ink-soft">maria@example.com</span> with the password{" "}
          <span className="font-medium text-ink-soft">password123</span>.
        </p>
      ) : null}
    </Card>
  );
}

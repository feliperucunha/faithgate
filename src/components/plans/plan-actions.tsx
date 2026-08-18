"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { leavePlan, startPlan, togglePlanDay } from "@/lib/actions/plans";
import { useToast } from "@/components/toast";
import { Button, cn } from "@/components/ui";

export function StartPlanButton({
  slug,
  size = "md",
  label = "Start this plan",
}: {
  slug: string;
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      size={size}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await startPlan(slug);
          if (result.ok) {
            toast({ title: "Plan started", description: "Day 1 is ready when you are.", emoji: "🌱" });
            router.refresh();
          } else {
            toast({ title: result.error ?? "Could not start that plan" });
          }
        })
      }
    >
      {pending ? "Starting…" : label}
    </Button>
  );
}

export function LeavePlanButton({ slug }: { slug: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="danger"
      size="sm"
      disabled={pending}
      onClick={() => {
        // Progress is deleted, so make sure it was intentional.
        if (!confirm("Leave this plan? Your progress on it will be removed.")) return;
        startTransition(async () => {
          await leavePlan(slug);
          toast({ title: "You've left the plan" });
          router.refresh();
        });
      }}
    >
      {pending ? "Leaving…" : "Leave plan"}
    </Button>
  );
}

export function PlanDayRow({
  slug,
  day,
  title,
  completed,
  enrolled,
  links,
  isNext,
}: {
  slug: string;
  day: number;
  title: string;
  completed: boolean;
  enrolled: boolean;
  links: { label: string; href: string }[];
  isNext: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  function toggle() {
    if (!enrolled) {
      toast({ title: "Start the plan first", emoji: "🌱" });
      return;
    }

    startTransition(async () => {
      const result = await togglePlanDay(slug, day);
      if (!result.ok) {
        toast({ title: result.error ?? "Something went wrong" });
        return;
      }

      if (result.completed) {
        if (result.planFinished) {
          toast({
            title: "Plan complete!",
            description: "You finished every day. That's worth celebrating.",
            emoji: "🎉",
            celebrate: true,
          });
        } else if (result.streak?.advanced) {
          toast({
            title: `${result.streak.current}-day streak!`,
            description: `Day ${day} done.`,
            emoji: "🔥",
            celebrate: true,
          });
        } else {
          toast({ title: `Day ${day} complete`, emoji: "✓" });
        }

        for (const badge of result.unlocked) {
          toast({
            title: `Achievement: ${badge.name}`,
            description: badge.description,
            emoji: badge.emoji,
            celebrate: true,
          });
        }
      }

      router.refresh();
    });
  }

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border px-4 py-3.5 transition-colors",
        completed
          ? "border-olive/35 bg-olive-wash/50"
          : isNext
            ? "border-amber-glow bg-amber-wash/40"
            : "border-line bg-surface",
      )}
    >
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={completed}
        aria-label={completed ? `Mark day ${day} as not read` : `Mark day ${day} as read`}
        className={cn(
          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
          completed
            ? "border-olive bg-olive text-white"
            : "border-line text-transparent hover:border-amber-glow",
        )}
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m5 12 5 5L20 7" />
        </svg>
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">
            Day {day}
          </span>
          {isNext && !completed ? (
            <span className="text-xs font-semibold text-amber-deep">Up next</span>
          ) : null}
        </div>
        <p className="mt-0.5 font-serif text-[0.95rem] font-medium text-ink">{title}</p>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-soft transition-colors hover:border-amber-glow hover:text-amber-deep"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

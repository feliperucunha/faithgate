import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Tiny className joiner — avoids pulling in clsx for this app's needs. */
export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

// --- Card -------------------------------------------------------------------

export function Card({
  className,
  children,
  ...rest
}: { className?: string; children: ReactNode } & ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-xl2)] border border-line bg-surface shadow-[0_1px_2px_rgba(43,35,32,0.04),0_8px_24px_-12px_rgba(43,35,32,0.12)]",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function SectionHeading({
  title,
  action,
  subtitle,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="font-serif text-xl font-semibold tracking-tight text-ink sm:text-2xl">
          {title}
        </h2>
        {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

// --- Buttons ----------------------------------------------------------------

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-55 active:scale-[0.98]";

const BUTTON_VARIANTS = {
  primary:
    "bg-amber-glow text-white hover:bg-amber-deep shadow-[0_2px_10px_-2px_color-mix(in_srgb,var(--color-amber-glow)_55%,transparent)] dark:text-[#241a0e]",
  secondary: "border border-line bg-surface text-ink hover:border-amber-glow hover:text-amber-deep",
  ghost: "text-ink-soft hover:bg-parchment-deep hover:text-ink",
  danger: "border border-clay/40 text-clay hover:bg-clay/10",
} as const;

const BUTTON_SIZES = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2.5 text-sm",
  lg: "px-6 py-3 text-base",
} as const;

type ButtonStyleProps = {
  variant?: keyof typeof BUTTON_VARIANTS;
  size?: keyof typeof BUTTON_SIZES;
  className?: string;
};

export function buttonClass({ variant = "primary", size = "md", className }: ButtonStyleProps = {}) {
  return cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className);
}

export function Button({
  variant,
  size,
  className,
  ...rest
}: ButtonStyleProps & ComponentProps<"button">) {
  return <button className={buttonClass({ variant, size, className })} {...rest} />;
}

export function LinkButton({
  variant,
  size,
  className,
  ...rest
}: ButtonStyleProps & ComponentProps<typeof Link>) {
  return <Link className={buttonClass({ variant, size, className })} {...rest} />;
}

// --- Small pieces -----------------------------------------------------------

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "amber" | "olive" | "clay" | "plum";
  className?: string;
}) {
  const tones = {
    neutral: "bg-parchment-deep text-ink-soft",
    amber: "bg-amber-wash text-amber-deep",
    olive: "bg-olive-wash text-olive",
    clay: "bg-clay/12 text-clay",
    plum: "bg-plum/12 text-plum",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  total,
  className,
  tone = "amber",
}: {
  value: number;
  total: number;
  className?: string;
  tone?: "amber" | "olive";
}) {
  const percent = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-parchment-deep", className)}
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-500",
          tone === "amber" ? "bg-amber-glow" : "bg-olive",
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function EmptyState({
  emoji,
  title,
  description,
  action,
}: {
  emoji: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-xl2)] border border-dashed border-line px-6 py-14 text-center">
      <div className="mb-3 text-4xl" aria-hidden>
        {emoji}
      </div>
      <h3 className="font-serif text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** A blockquote of scripture, used on note cards and community posts. */
export function ScriptureQuote({
  reference,
  children,
  className,
}: {
  reference: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border-l-[3px] border-amber-glow bg-amber-wash/60 px-4 py-3",
        className,
      )}
    >
      {children ? (
        <p className="scripture text-[0.95rem] leading-relaxed text-ink-soft">{children}</p>
      ) : null}
      <p className="mt-1.5 text-xs font-semibold uppercase tracking-wide text-amber-deep">
        {reference}
      </p>
    </div>
  );
}

export function Avatar({
  emoji,
  name,
  size = "md",
}: {
  emoji: string;
  name: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = {
    sm: "h-8 w-8 text-base",
    md: "h-10 w-10 text-lg",
    lg: "h-16 w-16 text-3xl",
  } as const;
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border border-line bg-parchment-deep",
        sizes[size],
      )}
      title={name}
      aria-hidden
    >
      {emoji}
    </span>
  );
}

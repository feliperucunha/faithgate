import Link from "next/link";

import { StreakRing } from "@/components/streak-ring";
import { Avatar, Badge, Card, LinkButton, ProgressBar, SectionHeading } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { localDateString, timeAgo } from "@/lib/dates";
import { getPlanProgress, refLinks } from "@/lib/plan-progress";
import { formatReference, getVerseOfTheDay } from "@/lib/scripture";
import { getStreak } from "@/lib/streak";

export default async function HomePage() {
  const user = await getCurrentUser();
  return user ? <Dashboard /> : <Landing />;
}

// ===========================================================================
// Signed-in: "Today"
// ===========================================================================

async function Dashboard() {
  // requireUser isn't needed — HomePage only renders this when signed in.
  const user = (await getCurrentUser())!;
  const today = localDateString(user.timezone);

  const [streak, verse, plans, lastRead, recentPosts, chaptersRead] = await Promise.all([
    getStreak(user.id, user.timezone),
    getVerseOfTheDay(today),
    getPlanProgress(user.id),
    prisma.chapterRead.findFirst({
      where: { userId: user.id },
      orderBy: { readAt: "desc" },
      include: { book: { select: { name: true, slug: true, chapterCount: true } } },
    }),
    prisma.post.findMany({
      take: 3,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { name: true, avatarEmoji: true } },
        _count: { select: { comments: true, reactions: true } },
      },
    }),
    prisma.chapterRead.count({ where: { userId: user.id } }),
  ]);

  const activePlans = plans.filter((p) => !p.completedAt);
  const greeting = getGreeting();

  const continueAt = lastRead
    ? lastRead.chapter < lastRead.book.chapterCount
      ? { ...lastRead.book, chapter: lastRead.chapter + 1 }
      : { ...lastRead.book, chapter: lastRead.chapter }
    : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-8">
        <p className="text-sm text-muted">{greeting},</p>
        <h1 className="mt-0.5 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          {user.name.split(" ")[0]}
        </h1>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* --- Streak ------------------------------------------------------ */}
        <Card className="flex items-center gap-5 p-6">
          <StreakRing
            current={streak.currentStreak}
            readToday={streak.readToday}
            longest={streak.longestStreak}
          />
          <div className="min-w-0">
            <p className="font-serif text-lg font-semibold text-ink">
              {streak.currentStreak === 0
                ? "Start a streak today"
                : `${streak.currentStreak}-day streak`}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              {streak.readToday
                ? "You've read today. Well done."
                : streak.currentStreak > 0
                  ? "Read a chapter to keep it alive."
                  : "One chapter is all it takes."}
            </p>
            {streak.freezesRemaining > 0 ? (
              <Badge tone="olive" className="mt-2">
                ❄️ {streak.freezesRemaining} streak {streak.freezesRemaining === 1 ? "freeze" : "freezes"}
              </Badge>
            ) : null}
          </div>
        </Card>

        {/* --- Verse of the day -------------------------------------------- */}
        <Card className="p-6 lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-amber-deep">
            Verse of the day
          </p>
          {verse ? (
            <>
              <blockquote className="scripture mt-3 text-[1.05rem] leading-relaxed text-ink">
                “{verse.text}”
              </blockquote>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Link
                  href={`/read/${verse.book.slug}/${verse.chapter}#v${verse.verse}`}
                  className="font-serif text-sm font-semibold text-amber-deep hover:underline"
                >
                  {verse.reference} →
                </Link>
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted">Seed the scripture text to see today&apos;s verse.</p>
          )}
        </Card>
      </div>

      {/* --- Today's readings --------------------------------------------- */}
      <section className="mt-10">
        <SectionHeading
          title="Today's reading"
          action={
            <Link href="/plans" className="text-sm font-medium text-amber-deep hover:underline">
              All plans
            </Link>
          }
        />

        {activePlans.length === 0 ? (
          <Card className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-serif text-lg font-semibold text-ink">No active plan yet</p>
              <p className="mt-1 text-sm text-muted">
                A plan turns “I should read more” into a next step you can actually take.
              </p>
            </div>
            <LinkButton href="/plans">Browse plans</LinkButton>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {activePlans.slice(0, 4).map((plan) => (
              <Card key={plan.userPlanId} className="flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <span className="text-2xl" aria-hidden>
                    {plan.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/plans/${plan.slug}`}
                      className="font-serif text-base font-semibold text-ink hover:text-amber-deep"
                    >
                      {plan.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">
                      Day {plan.nextDay?.day ?? plan.dayCount} of {plan.dayCount}
                    </p>
                  </div>
                </div>

                <ProgressBar
                  value={plan.completedCount}
                  total={plan.dayCount}
                  className="mt-3 h-1.5"
                />

                {plan.nextDay ? (
                  <>
                    <p className="mt-3 font-serif text-sm text-ink-soft">{plan.nextDay.title}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {refLinks(plan.nextDay.refs)
                        .slice(0, 4)
                        .map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-amber-glow hover:text-amber-deep"
                          >
                            {link.label}
                          </Link>
                        ))}
                    </div>
                  </>
                ) : null}
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* --- Continue + stats ---------------------------------------------- */}
      <section className="mt-10 grid gap-5 sm:grid-cols-2">
        <Card className="flex flex-col justify-between p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted">
              Keep reading
            </p>
            <p className="mt-2 font-serif text-xl font-semibold text-ink">
              {continueAt ? `${continueAt.name} ${continueAt.chapter}` : "John 1"}
            </p>
            <p className="mt-1 text-sm text-muted">
              {chaptersRead > 0
                ? `${chaptersRead.toLocaleString()} chapters read so far`
                : "Your first chapter is waiting"}
            </p>
          </div>
          <LinkButton
            href={continueAt ? `/read/${continueAt.slug}/${continueAt.chapter}` : "/read/john/1"}
            className="mt-4 self-start"
          >
            Open reader
          </LinkButton>
        </Card>

        <Card className="p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted">
            From the community
          </p>
          {recentPosts.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Be the first to share a reflection.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {recentPosts.map((post) => (
                <li key={post.id}>
                  <Link href={`/community/${post.id}`} className="flex gap-3 group">
                    <Avatar emoji={post.user.avatarEmoji} name={post.user.name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink group-hover:text-amber-deep">
                        {post.user.name}
                        {post.bookId ? (
                          <span className="ml-1.5 text-xs font-normal text-muted">
                            on {formatReference(post.bookId, post.chapter, post.verseStart, post.verseEnd)}
                          </span>
                        ) : null}
                      </p>
                      <p className="line-clamp-2 text-xs leading-relaxed text-muted">{post.body}</p>
                      <p className="mt-0.5 text-[0.68rem] text-muted/80">
                        {timeAgo(post.createdAt)} · {plural(post._count.reactions, "reaction")} ·{" "}
                        {plural(post._count.comments, "comment")}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/community"
            className="mt-4 inline-block text-sm font-medium text-amber-deep hover:underline"
          >
            Open community →
          </Link>
        </Card>
      </section>
    </div>
  );
}

/** "1 comment" / "3 comments" — English pluralisation for the counts we show. */
function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

// ===========================================================================
// Signed-out: landing
// ===========================================================================

const FEATURES = [
  {
    emoji: "📖",
    title: "A reader that gets out of the way",
    body: "The full King James text, set in a warm serif with the size and spacing you choose. Tap any verse to highlight it, note it, or share it.",
  },
  {
    emoji: "🧭",
    title: "Plans that fit real life",
    body: "Ten structured plans — the whole Bible in a year, the Gospels in a month, seven days for an anxious heart. Self-paced, so a missed day never puts you permanently behind.",
  },
  {
    emoji: "🔥",
    title: "Streaks that encourage, not shame",
    body: "Daily streaks tracked in your own timezone, with earned grace days that absorb a missed day so one busy Tuesday doesn't undo three months.",
  },
  {
    emoji: "✍️",
    title: "Notes you'll actually find again",
    body: "Anchor notes to verses, tag them, and search your whole library. Everything private by default.",
  },
  {
    emoji: "🤝",
    title: "A community, not a comment section",
    body: "Share reflections and prayer requests, say amen, and let people know you prayed. Small, warm, and free of noise.",
  },
  {
    emoji: "🏆",
    title: "Milestones worth marking",
    body: "Fifteen achievements for the things that matter — your first chapter, your first finished book, a hundred faithful days.",
  },
];

function Landing() {
  return (
    <div>
      <section className="mx-auto max-w-3xl px-5 pb-14 pt-16 text-center sm:pt-24">
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-medium text-ink-soft">
          🕊️ Free · King James Version · No ads
        </span>

        <h1 className="mt-6 text-balance font-serif text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-6xl">
          A quiet place to be in the Word every day
        </h1>

        <p className="mx-auto mt-5 max-w-xl text-pretty text-base leading-relaxed text-ink-soft sm:text-lg">
          FaithGate brings your reading, your plan, your notes and your people into one calm space —
          so showing up tomorrow is easier than it was today.
        </p>

        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <LinkButton href="/sign-up" size="lg">
            Create your free account
          </LinkButton>
          <LinkButton href="/read/john/1" variant="secondary" size="lg">
            Read John 1 first
          </LinkButton>
        </div>

        <p className="mt-4 text-xs text-muted">No card, no trial. Your notes stay private.</p>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <Card key={feature.title} className="p-6">
              <div className="text-2xl" aria-hidden>
                {feature.emoji}
              </div>
              <h2 className="mt-3 font-serif text-lg font-semibold text-ink">{feature.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{feature.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 pb-24 text-center">
        <blockquote className="scripture text-xl leading-relaxed text-ink sm:text-2xl">
          “Abide in me, and I in you. As the branch cannot bear fruit of itself, except it abide in
          the vine; no more can ye, except ye abide in me.”
        </blockquote>
        <p className="mt-4 font-serif text-sm font-semibold text-amber-deep">John 15:4</p>
      </section>
    </div>
  );
}

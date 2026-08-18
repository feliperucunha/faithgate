import type { Metadata } from "next";

import { DailyReminder } from "@/components/daily-reminder";
import { Heatmap } from "@/components/heatmap";
import { SettingsForm } from "@/components/settings-form";
import { StreakRing } from "@/components/streak-ring";
import { Avatar, Badge, Card, ProgressBar, SectionHeading, cn } from "@/components/ui";
import { ACHIEVEMENTS, getAchievementStats } from "@/lib/achievements";
import { requireUser } from "@/lib/auth";
import { TOTAL_CHAPTERS } from "@/lib/books";
import { prisma } from "@/lib/db";
import { formatDate, localDateString } from "@/lib/dates";
import { getPlanProgress, refLinks } from "@/lib/plan-progress";
import { getHeatmap, getStreak } from "@/lib/streak";

export const metadata: Metadata = {
  title: "Profile",
  description: "Your streak, reading stats, achievements and settings.",
};

export default async function ProfilePage() {
  const user = await requireUser("/profile");
  const today = localDateString(user.timezone);

  const [streak, heatmap, stats, unlocked, plans, chaptersRead] = await Promise.all([
    getStreak(user.id, user.timezone),
    getHeatmap(user.id, user.timezone),
    getAchievementStats(user.id),
    prisma.achievement.findMany({ where: { userId: user.id }, select: { key: true, unlockedAt: true } }),
    getPlanProgress(user.id),
    prisma.chapterRead.count({ where: { userId: user.id } }),
  ]);

  const unlockedMap = new Map(unlocked.map((a) => [a.key, a.unlockedAt]));

  // The next reading to suggest in the reminder notification.
  const activePlan = plans.find((p) => !p.completedAt && p.nextDay);
  const nextLink = activePlan?.nextDay ? refLinks(activePlan.nextDay.refs)[0] : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      {/* --- Identity ------------------------------------------------------ */}
      <header className="mb-8 flex flex-wrap items-center gap-4">
        <Avatar emoji={user.avatarEmoji} name={user.name} size="lg" />
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {user.name}
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Reading since {formatDate(user.createdAt)}
          </p>
          {user.bio ? <p className="mt-2 max-w-lg text-sm text-ink-soft">{user.bio}</p> : null}
        </div>
      </header>

      {/* --- Streak + stats ------------------------------------------------ */}
      <div className="grid gap-5 sm:grid-cols-2">
        <Card className="flex items-center gap-5 p-6">
          <StreakRing
            current={streak.currentStreak}
            readToday={streak.readToday}
            longest={streak.longestStreak}
          />
          <div>
            <p className="font-serif text-lg font-semibold text-ink">
              {streak.currentStreak}-day streak
            </p>
            <p className="mt-1 text-sm text-muted">
              Longest: {streak.longestStreak} {streak.longestStreak === 1 ? "day" : "days"}
            </p>
            <p className="text-sm text-muted">Days read: {streak.totalDaysRead}</p>
            {streak.freezesRemaining > 0 ? (
              <Badge tone="olive" className="mt-2">
                ❄️ {streak.freezesRemaining} streak{" "}
                {streak.freezesRemaining === 1 ? "freeze" : "freezes"}
              </Badge>
            ) : null}
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <StatTile label="Chapters read" value={chaptersRead.toLocaleString()} />
          <StatTile label="Books finished" value={String(stats.booksFinished)} />
          <StatTile label="Notes written" value={String(stats.notesWritten)} />
          <StatTile label="Verses highlighted" value={String(stats.highlightsMade)} />
        </div>
      </div>

      <Card className="mt-5 p-6">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">Whole-Bible progress</h2>
            <p className="mt-0.5 text-sm text-muted">
              {chaptersRead.toLocaleString()} of {TOTAL_CHAPTERS.toLocaleString()} chapters
            </p>
          </div>
          <span className="font-serif text-2xl font-semibold text-amber-deep">
            {Math.round((chaptersRead / TOTAL_CHAPTERS) * 100)}%
          </span>
        </div>
        <ProgressBar value={chaptersRead} total={TOTAL_CHAPTERS} />
      </Card>

      {/* --- Activity ------------------------------------------------------ */}
      <section className="mt-10">
        <SectionHeading title="Your last 17 weeks" subtitle="Each square is a day of reading." />
        <Card className="p-6">
          <Heatmap days={heatmap} />
        </Card>
      </section>

      {/* --- Achievements -------------------------------------------------- */}
      <section className="mt-10">
        <SectionHeading
          title="Achievements"
          subtitle={`${unlocked.length} of ${ACHIEVEMENTS.length} unlocked`}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENTS.map((badge) => {
            const earnedAt = unlockedMap.get(badge.key);
            const { value, target } = badge.progress(stats);

            return (
              <div
                key={badge.key}
                className={cn(
                  "rounded-2xl border p-4 transition-colors",
                  earnedAt
                    ? "border-amber-glow/40 bg-amber-wash/50"
                    : "border-line bg-surface",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn("text-2xl", earnedAt ? "" : "opacity-30 grayscale")}
                    aria-hidden
                  >
                    {badge.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-sm font-semibold text-ink">{badge.name}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">
                      {badge.description}
                    </p>

                    {earnedAt ? (
                      <p className="mt-2 text-[0.68rem] font-medium text-amber-deep">
                        Unlocked {formatDate(earnedAt)}
                      </p>
                    ) : (
                      <>
                        <ProgressBar
                          value={Math.min(value, target)}
                          total={target}
                          className="mt-2 h-1"
                        />
                        <p className="mt-1 text-[0.68rem] text-muted">
                          {Math.min(value, target)} / {target}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* --- Settings ------------------------------------------------------ */}
      <section className="mt-10 grid gap-5 lg:grid-cols-[1fr_18rem]">
        <div>
          <SectionHeading title="Settings" />
          <Card className="p-6">
            <SettingsForm
              name={user.name}
              bio={user.bio}
              avatarEmoji={user.avatarEmoji}
              timezone={user.timezone}
              shareActivity={user.shareActivity}
              dailyReminderHour={user.dailyReminderHour}
            />
          </Card>
        </div>

        <div className="space-y-5 lg:pt-[3.25rem]">
          <DailyReminder
            reminderHour={user.dailyReminderHour}
            readToday={streak.readToday}
            todayDate={today}
            nextReference={nextLink ? { label: nextLink.label, href: nextLink.href } : null}
          />

          <Card className="p-5">
            <h2 className="font-serif text-base font-semibold text-ink">Your account</h2>
            <p className="mt-2 break-all text-sm text-muted">{user.email}</p>
          </Card>
        </div>
      </section>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col justify-center rounded-2xl border border-line bg-surface p-4">
      <span className="font-serif text-2xl font-semibold text-ink">{value}</span>
      <span className="mt-0.5 text-xs text-muted">{label}</span>
    </div>
  );
}

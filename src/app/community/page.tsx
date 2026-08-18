import type { Metadata } from "next";
import Link from "next/link";

import { PostCard } from "@/components/community/post-card";
import { PostComposer } from "@/components/community/post-composer";
import { Card, EmptyState, LinkButton, cn } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { attachQuotes, getCommunityActivity, POST_INCLUDE } from "@/lib/community";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Community",
  description: "Reflections, insights and prayer requests from other readers.",
};

const FILTERS = [
  { key: "all", label: "Everything" },
  { key: "reflection", label: "💭 Reflections" },
  { key: "prayer", label: "🙏 Prayer" },
  { key: "insight", label: "💡 Insights" },
];

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const user = await getCurrentUser();
  const { filter = "all" } = await searchParams;
  const kind = FILTERS.some((f) => f.key === filter) && filter !== "all" ? filter : null;

  const [posts, activity] = await Promise.all([
    prisma.post.findMany({
      where: kind ? { kind } : {},
      orderBy: { createdAt: "desc" },
      take: 30,
      include: POST_INCLUDE,
    }),
    getCommunityActivity(),
  ]);

  const cards = await attachQuotes(posts, user?.id ?? null);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-7">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Community
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          A place to share what you&apos;re seeing in the Word, ask for prayer, and encourage
          someone else&apos;s week.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div>
          {user ? (
            <div className="mb-6">
              <PostComposer userName={user.name} />
            </div>
          ) : (
            <Card className="mb-6 flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-ink-soft">
                Sign in to share a reflection or pray for someone.
              </p>
              <LinkButton href="/sign-in?next=/community" size="sm">
                Sign in
              </LinkButton>
            </Card>
          )}

          <div className="mb-5 flex gap-1 overflow-x-auto rounded-full bg-parchment-deep p-1 no-scrollbar">
            {FILTERS.map((f) => (
              <Link
                key={f.key}
                href={f.key === "all" ? "/community" : `/community?filter=${f.key}`}
                className={cn(
                  "whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors",
                  (kind ?? "all") === f.key
                    ? "bg-surface text-ink shadow-sm"
                    : "text-muted hover:text-ink",
                )}
              >
                {f.label}
              </Link>
            ))}
          </div>

          {cards.length === 0 ? (
            <EmptyState
              emoji="🤝"
              title="Nothing here yet"
              description="Be the first to share what you're reading — even a sentence encourages someone."
            />
          ) : (
            <div className="space-y-4">
              {cards.map((post) => (
                <PostCard key={post.id} post={post} signedIn={Boolean(user)} />
              ))}
            </div>
          )}
        </div>

        {/* --- Ambient activity sidebar ----------------------------------- */}
        <aside className="space-y-5">
          <Card className="p-5">
            <h2 className="font-serif text-base font-semibold text-ink">Being read now</h2>
            {activity.reading.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Quiet for the moment.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {activity.reading.map((item, i) => (
                  <li key={`${item.href}-${i}`} className="flex items-center gap-2.5 text-sm">
                    <span aria-hidden>{item.emoji}</span>
                    <Link href={item.href} className="min-w-0 flex-1 truncate hover:text-amber-deep">
                      <span className="text-ink-soft">{item.name.split(" ")[0]}</span>{" "}
                      <span className="text-muted">· {item.reference}</span>
                    </Link>
                    <span className="shrink-0 text-[0.68rem] text-muted">{item.when}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="font-serif text-base font-semibold text-ink">Most highlighted</h2>
            {activity.highlighted.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No highlights shared yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {activity.highlighted.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="group block">
                      <p className="scripture line-clamp-2 text-sm leading-relaxed text-ink-soft group-hover:text-ink">
                        “{item.text}”
                      </p>
                      <p className="mt-1 text-xs font-semibold text-amber-deep">
                        {item.reference}
                        {item.count > 1 ? (
                          <span className="ml-1.5 font-normal text-muted">
                            · {item.count} highlights
                          </span>
                        ) : null}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="bg-amber-wash/60 p-5">
            <h2 className="font-serif text-base font-semibold text-ink">A gentle rule</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Share to encourage, not to debate. Assume the best of the person you&apos;re reading.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}

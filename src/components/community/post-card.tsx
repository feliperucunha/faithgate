"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { addComment, deleteComment, deletePost, toggleReaction } from "@/lib/actions/community";
import { useToast } from "@/components/toast";
import { Avatar, Badge, Card, ScriptureQuote, cn } from "@/components/ui";

// ---------------------------------------------------------------------------
// A community post. Used both in the feed (collapsed comments) and on the
// post's own page (`expanded`), so the interaction logic lives in one place.
// ---------------------------------------------------------------------------

export type PostCardData = {
  id: string;
  kind: string;
  body: string;
  createdAtLabel: string;
  author: { name: string; avatarEmoji: string };
  isMine: boolean;
  referenceLabel: string;
  readerHref: string | null;
  quote: string | null;
  amenCount: number;
  prayCount: number;
  myAmen: boolean;
  myPray: boolean;
  commentCount: number;
  comments: {
    id: string;
    body: string;
    createdAtLabel: string;
    isMine: boolean;
    author: { name: string; avatarEmoji: string };
  }[];
};

const KIND_BADGE: Record<string, { label: string; emoji: string; tone: "amber" | "plum" | "olive" }> = {
  reflection: { label: "Reflection", emoji: "💭", tone: "amber" },
  prayer: { label: "Prayer request", emoji: "🙏", tone: "plum" },
  insight: { label: "Insight", emoji: "💡", tone: "olive" },
};

export function PostCard({
  post,
  expanded = false,
  signedIn,
}: {
  post: PostCardData;
  expanded?: boolean;
  signedIn: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [showComments, setShowComments] = useState(expanded);
  const [draft, setDraft] = useState("");

  // Optimistic reaction state — a like should feel instant, and the server
  // action reconciles it on refresh.
  const [amen, setAmen] = useState({ active: post.myAmen, count: post.amenCount });
  const [pray, setPray] = useState({ active: post.myPray, count: post.prayCount });

  const kind = KIND_BADGE[post.kind] ?? KIND_BADGE.reflection;

  function requireAuth() {
    if (signedIn) return true;
    toast({ title: "Sign in to join the conversation", emoji: "🕊️" });
    return false;
  }

  function react(kindKey: "amen" | "pray") {
    if (!requireAuth()) return;

    const [state, setState] = kindKey === "amen" ? [amen, setAmen] : [pray, setPray];
    const next = { active: !state.active, count: state.count + (state.active ? -1 : 1) };
    setState(next);

    startTransition(async () => {
      const result = await toggleReaction(post.id, kindKey);
      // Trust the server if it disagrees (e.g. the row was already there).
      if (result.active !== next.active) {
        setState({ active: result.active, count: state.count });
      }
      router.refresh();
    });
  }

  function submitComment() {
    if (!requireAuth()) return;
    const body = draft.trim();
    if (!body) return;

    startTransition(async () => {
      const result = await addComment(post.id, body);
      if (result.ok) {
        setDraft("");
        router.refresh();
      } else {
        toast({ title: result.error ?? "Couldn't post that comment" });
      }
    });
  }

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <Avatar emoji={post.author.avatarEmoji} name={post.author.name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-ink">{post.author.name}</span>
            <span className="text-xs text-muted">{post.createdAtLabel}</span>
            <Badge tone={kind.tone} className="ml-auto">
              {kind.emoji} {kind.label}
            </Badge>
          </div>

          <p className="mt-2 whitespace-pre-wrap text-[0.95rem] leading-relaxed text-ink-soft">
            {post.body}
          </p>

          {post.referenceLabel ? (
            <div className="mt-3">
              {post.readerHref ? (
                <Link href={post.readerHref} className="block transition-opacity hover:opacity-85">
                  <ScriptureQuote reference={post.referenceLabel}>{post.quote}</ScriptureQuote>
                </Link>
              ) : (
                <ScriptureQuote reference={post.referenceLabel}>{post.quote}</ScriptureQuote>
              )}
            </div>
          ) : null}

          <div className="mt-3.5 flex flex-wrap items-center gap-1">
            <ReactionButton
              active={amen.active}
              count={amen.count}
              emoji="🙌"
              label="Amen"
              onClick={() => react("amen")}
              disabled={pending}
            />
            {post.kind === "prayer" ? (
              <ReactionButton
                active={pray.active}
                count={pray.count}
                emoji="🙏"
                label="I prayed"
                onClick={() => react("pray")}
                disabled={pending}
              />
            ) : null}

            <button
              type="button"
              onClick={() => setShowComments((v) => !v)}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-parchment-deep hover:text-ink"
            >
              💬 {post.commentCount}
            </button>

            {!expanded ? (
              <Link
                href={`/community/${post.id}`}
                className="rounded-full px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-parchment-deep hover:text-ink"
              >
                Open
              </Link>
            ) : null}

            {post.isMine ? (
              <button
                type="button"
                onClick={() => {
                  if (!confirm("Delete this post?")) return;
                  startTransition(async () => {
                    await deletePost(post.id);
                    toast({ title: "Post deleted" });
                    if (expanded) router.push("/community");
                    else router.refresh();
                  });
                }}
                className="ml-auto rounded-full px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:text-clay"
              >
                Delete
              </button>
            ) : null}
          </div>

          {showComments ? (
            <div className="mt-4 border-t border-line pt-4">
              {post.comments.length > 0 ? (
                <ul className="mb-4 space-y-3">
                  {post.comments.map((comment) => (
                    <li key={comment.id} className="flex gap-2.5">
                      <Avatar
                        emoji={comment.author.avatarEmoji}
                        name={comment.author.name}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1 rounded-2xl bg-parchment-deep px-3.5 py-2.5">
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm font-medium text-ink">
                            {comment.author.name}
                          </span>
                          <span className="text-[0.68rem] text-muted">
                            {comment.createdAtLabel}
                          </span>
                          {comment.isMine ? (
                            <button
                              type="button"
                              onClick={() =>
                                startTransition(async () => {
                                  await deleteComment(comment.id);
                                  router.refresh();
                                })
                              }
                              className="ml-auto text-[0.68rem] text-muted hover:text-clay"
                            >
                              Delete
                            </button>
                          ) : null}
                        </div>
                        <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">
                          {comment.body}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mb-3 text-sm text-muted">No comments yet.</p>
              )}

              <div className="flex gap-2">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      submitComment();
                    }
                  }}
                  placeholder="Write an encouragement…"
                  maxLength={2000}
                  className="min-w-0 flex-1 rounded-full border border-line bg-parchment px-4 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-amber-glow focus:outline-none"
                />
                <button
                  type="button"
                  onClick={submitComment}
                  disabled={pending || draft.trim().length === 0}
                  className="rounded-full bg-amber-glow px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-amber-deep disabled:opacity-50 dark:text-[#241a0e]"
                >
                  Post
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

function ReactionButton({
  active,
  count,
  emoji,
  label,
  onClick,
  disabled,
}: {
  active: boolean;
  count: number;
  emoji: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "rounded-full px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-60",
        active
          ? "bg-amber-wash text-amber-deep"
          : "text-muted hover:bg-parchment-deep hover:text-ink",
      )}
    >
      <span aria-hidden>{emoji}</span> {label}
      {count > 0 ? <span className="ml-1">{count}</span> : null}
    </button>
  );
}

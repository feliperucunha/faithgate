"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { createPost, type PostFormState } from "@/lib/actions/community";
import { POST_KINDS } from "@/lib/constants";
import { BOOKS } from "@/lib/books";
import { useToast } from "@/components/toast";
import { Button, Card, cn } from "@/components/ui";

const KIND_META: Record<string, { label: string; emoji: string; placeholder: string }> = {
  reflection: {
    label: "Reflection",
    emoji: "💭",
    placeholder: "What did today's reading stir in you?",
  },
  prayer: {
    label: "Prayer request",
    emoji: "🙏",
    placeholder: "What can this community pray with you about?",
  },
  insight: {
    label: "Insight",
    emoji: "💡",
    placeholder: "Something you noticed in the text that others might miss…",
  },
};

function PostButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Sharing…" : "Share"}
    </Button>
  );
}

export function PostComposer({ userName }: { userName: string }) {
  const [state, formAction] = useActionState<PostFormState, FormData>(createPost, {});
  const [kind, setKind] = useState<string>("reflection");
  const [attachRef, setAttachRef] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setAttachRef(false);
      toast({ title: "Shared with the community", emoji: "🤝" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ok]);

  const meta = KIND_META[kind];

  return (
    <Card className="p-5">
      <form ref={formRef} action={formAction}>
        <input type="hidden" name="kind" value={kind} />

        <div className="mb-3 flex flex-wrap gap-1.5">
          {POST_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                kind === k
                  ? "bg-amber-wash text-amber-deep"
                  : "text-muted hover:bg-parchment-deep hover:text-ink",
              )}
            >
              {KIND_META[k].emoji} {KIND_META[k].label}
            </button>
          ))}
        </div>

        <textarea
          name="body"
          required
          rows={3}
          maxLength={4000}
          placeholder={`${userName.split(" ")[0]} — ${meta.placeholder}`}
          className="w-full resize-y rounded-xl border border-line bg-parchment px-4 py-3 text-[0.95rem] leading-relaxed text-ink placeholder:text-muted/70 focus:border-amber-glow focus:outline-none"
        />

        {attachRef ? (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <select
              name="bookId"
              defaultValue=""
              className="rounded-xl border border-line bg-parchment px-3 py-2.5 text-sm text-ink focus:border-amber-glow focus:outline-none"
            >
              <option value="">Book…</option>
              {BOOKS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              name="chapter"
              type="number"
              min={1}
              placeholder="Chapter"
              className="rounded-xl border border-line bg-parchment px-3 py-2.5 text-sm text-ink focus:border-amber-glow focus:outline-none"
            />
            <input
              name="verseStart"
              type="number"
              min={1}
              placeholder="From v."
              className="rounded-xl border border-line bg-parchment px-3 py-2.5 text-sm text-ink focus:border-amber-glow focus:outline-none"
            />
            <input
              name="verseEnd"
              type="number"
              min={1}
              placeholder="To v."
              className="rounded-xl border border-line bg-parchment px-3 py-2.5 text-sm text-ink focus:border-amber-glow focus:outline-none"
            />
          </div>
        ) : null}

        {state.error ? (
          <p role="alert" className="mt-3 rounded-xl bg-clay/10 px-4 py-2.5 text-sm text-clay">
            {state.error}
          </p>
        ) : null}

        <div className="mt-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setAttachRef((v) => !v)}
            className="text-sm font-medium text-ink-soft hover:text-amber-deep"
          >
            {attachRef ? "Remove passage" : "📖 Add a passage"}
          </button>
          <PostButton />
        </div>
      </form>
    </Card>
  );
}

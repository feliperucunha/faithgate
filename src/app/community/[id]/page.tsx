import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PostCard } from "@/components/community/post-card";
import { getCurrentUser } from "@/lib/auth";
import { attachQuotes, POST_INCLUDE } from "@/lib/community";
import { prisma } from "@/lib/db";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post = await prisma.post.findUnique({
    where: { id },
    select: { body: true, user: { select: { name: true } } },
  });
  if (!post) return { title: "Post not found" };
  return {
    title: `${post.user.name} in community`,
    description: post.body.slice(0, 155),
  };
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const post = await prisma.post.findUnique({ where: { id }, include: POST_INCLUDE });
  if (!post) notFound();

  const user = await getCurrentUser();
  const [card] = await attachQuotes([post], user?.id ?? null);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/community" className="text-sm font-medium text-muted hover:text-ink">
        ← Community
      </Link>
      <div className="mt-5">
        <PostCard post={card} expanded signedIn={Boolean(user)} />
      </div>
    </div>
  );
}

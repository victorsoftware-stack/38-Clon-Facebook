import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canModifyContent } from "@/lib/privacy";
import {
  getAcceptedFriendIds,
  getBlockedUserIds,
  getUserGroupIds,
  hydratePosts,
} from "@/lib/queries";
import { updatePostSchema } from "@/lib/validation";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  const [post] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  if (!post) {
    return NextResponse.json({ error: "Publicación no encontrada" }, { status: 404 });
  }

  const [blockedIds, friendIds, memberGroupIds] = await Promise.all([
    getBlockedUserIds(user?.id ?? null),
    getAcceptedFriendIds(user?.id ?? null),
    getUserGroupIds(user?.id ?? null),
  ]);

  const [hydrated] = await hydratePosts({
    rawPosts: [post],
    viewerId: user?.id ?? null,
    viewerRole: user?.role ?? null,
    blockedIds,
    friendIds,
    memberGroupIds,
  });

  if (!hydrated) {
    return NextResponse.json({ error: "No autorizado para ver esta publicación" }, { status: 403 });
  }

  return NextResponse.json({ post: hydrated });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const [existing] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Publicación no encontrada" }, { status: 404 });
  }

  if (
    !canModifyContent({
      viewerId: user.id,
      viewerRole: user.role,
      ownerId: existing.authorId,
    })
  ) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const parsed = updatePostSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const [updated] = await db
    .update(posts)
    .set({
      content: parsed.data.content,
      audience: parsed.data.audience ?? existing.audience,
      updatedAt: new Date(),
    })
    .where(eq(posts.id, id))
    .returning();

  return NextResponse.json({ post: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const [existing] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Publicación no encontrada" }, { status: 404 });
  }

  if (
    !canModifyContent({
      viewerId: user.id,
      viewerRole: user.role,
      ownerId: existing.authorId,
    })
  ) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  await db.delete(posts).where(eq(posts.id, id));
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { comments, posts, reactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { REACTION_META } from "@/lib/constants";
import {
  areFriends,
  createNotification,
  isBlockedBetween,
} from "@/lib/queries";
import { canViewPost } from "@/lib/privacy";
import { reactionSchema } from "@/lib/validation";
import type { ReactionCounts } from "@/types/social";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const parsed = reactionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const { targetType, targetId, type } = parsed.data;
  let recipientId: string | null = null;
  let postIdForNotif = targetId;

  if (targetType === "post") {
    const [post] = await db.select().from(posts).where(eq(posts.id, targetId)).limit(1);
    if (!post) return NextResponse.json({ error: "Publicación no encontrada" }, { status: 404 });
    const [friend, blocked] = await Promise.all([
      areFriends(user.id, post.authorId),
      isBlockedBetween(user.id, post.authorId),
    ]);
    if (
      !canViewPost({
        viewerId: user.id,
        viewerRole: user.role,
        authorId: post.authorId,
        audience: post.audience,
        isFriend: friend,
        isBlocked: blocked,
        isHidden: post.isHidden,
      })
    ) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }
    recipientId = post.authorId;
  } else {
    const [comment] = await db
      .select()
      .from(comments)
      .where(eq(comments.id, targetId))
      .limit(1);
    if (!comment) return NextResponse.json({ error: "Comentario no encontrado" }, { status: 404 });
    recipientId = comment.authorId;
    postIdForNotif = comment.postId;
  }

  const [existing] = await db
    .select()
    .from(reactions)
    .where(
      and(
        eq(reactions.userId, user.id),
        eq(reactions.targetType, targetType),
        eq(reactions.targetId, targetId)
      )
    )
    .limit(1);

  let viewerReaction: string | null = type;

  if (existing) {
    if (existing.type === type) {
      await db.delete(reactions).where(eq(reactions.id, existing.id));
      viewerReaction = null;
    } else {
      await db
        .update(reactions)
        .set({ type, updatedAt: new Date() })
        .where(eq(reactions.id, existing.id));
    }
  } else {
    await db.insert(reactions).values({
      userId: user.id,
      targetType,
      targetId,
      type,
    });
    if (recipientId) {
      await createNotification({
        recipientId,
        actorId: user.id,
        type: "reaction",
        entityType: "post",
        entityId: postIdForNotif,
        message: `${user.displayName} reaccionó ${REACTION_META[type].emoji} a tu ${targetType === "post" ? "publicación" : "comentario"}`,
      });
    }
  }

  const allReactions = await db
    .select({ type: reactions.type })
    .from(reactions)
    .where(
      and(eq(reactions.targetType, targetType), eq(reactions.targetId, targetId))
    );

  const counts: ReactionCounts = {};
  for (const r of allReactions) {
    counts[r.type] = (counts[r.type] ?? 0) + 1;
  }

  return NextResponse.json({
    viewerReaction,
    reactionCounts: counts,
    totalReactions: allReactions.length,
  });
}

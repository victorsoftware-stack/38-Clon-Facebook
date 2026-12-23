import { NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { comments, posts, reactions, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canViewPost } from "@/lib/privacy";
import {
  areFriends,
  createNotification,
  getBlockedUserIds,
  isBlockedBetween,
  notifyMentions,
} from "@/lib/queries";
import { checkRateLimit } from "@/lib/rate-limit";
import { createCommentSchema } from "@/lib/validation";
import type { CommentDTO, ReactionCounts } from "@/types/social";
import type { ReactionType } from "@/lib/constants";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  const { searchParams } = new URL(req.url);
  const postId = searchParams.get("postId");
  if (!postId) {
    return NextResponse.json({ error: "postId requerido" }, { status: 400 });
  }

  const [post] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
  if (!post) return NextResponse.json({ error: "Publicación no encontrada" }, { status: 404 });

  const [friend, blocked, blockedIds] = await Promise.all([
    areFriends(user?.id ?? null, post.authorId),
    isBlockedBetween(user?.id ?? null, post.authorId),
    getBlockedUserIds(user?.id ?? null),
  ]);

  if (
    !canViewPost({
      viewerId: user?.id ?? null,
      viewerRole: user?.role ?? null,
      authorId: post.authorId,
      audience: post.audience,
      isFriend: friend,
      isBlocked: blocked,
      isHidden: post.isHidden,
    })
  ) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const rows = await db
    .select()
    .from(comments)
    .where(and(eq(comments.postId, postId), eq(comments.isHidden, false)))
    .orderBy(asc(comments.createdAt));

  const visibleRows = rows.filter((r) => !blockedIds.has(r.authorId));
  if (visibleRows.length === 0) return NextResponse.json({ comments: [] });

  const authorIds = Array.from(new Set(visibleRows.map((c) => c.authorId)));
  const commentIds = visibleRows.map((c) => c.id);

  const [authorRows, reactionRows] = await Promise.all([
    db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(inArray(users.id, authorIds)),
    db
      .select({
        targetId: reactions.targetId,
        userId: reactions.userId,
        type: reactions.type,
      })
      .from(reactions)
      .where(
        and(eq(reactions.targetType, "comment"), inArray(reactions.targetId, commentIds))
      ),
  ]);

  const authorMap = new Map(authorRows.map((u) => [u.id, u]));
  const countsMap = new Map<string, ReactionCounts>();
  const totalsMap = new Map<string, number>();
  const viewerMap = new Map<string, ReactionType>();

  for (const r of reactionRows) {
    const c = countsMap.get(r.targetId) ?? {};
    c[r.type] = (c[r.type] ?? 0) + 1;
    countsMap.set(r.targetId, c);
    totalsMap.set(r.targetId, (totalsMap.get(r.targetId) ?? 0) + 1);
    if (user && r.userId === user.id) viewerMap.set(r.targetId, r.type);
  }

  const dtoMap = new Map<string, CommentDTO>();
  for (const c of visibleRows) {
    const author = authorMap.get(c.authorId);
    if (!author) continue;
    dtoMap.set(c.id, {
      id: c.id,
      postId: c.postId,
      parentId: c.parentId,
      author,
      content: c.content,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      reactionCounts: countsMap.get(c.id) ?? {},
      totalReactions: totalsMap.get(c.id) ?? 0,
      viewerReaction: viewerMap.get(c.id) ?? null,
      replies: [],
    });
  }

  const topLevel: CommentDTO[] = [];
  for (const dto of dtoMap.values()) {
    if (dto.parentId && dtoMap.has(dto.parentId)) {
      dtoMap.get(dto.parentId)!.replies.push(dto);
    } else {
      topLevel.push(dto);
    }
  }

  return NextResponse.json({ comments: topLevel });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const rl = checkRateLimit({ key: `comment:${user.id}`, limit: 30, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Demasiados comentarios en poco tiempo." }, { status: 429 });
  }

  const parsed = createCommentSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Comentario inválido" }, { status: 400 });
  }

  const { postId, parentId, content } = parsed.data;
  const [post] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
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

  let normalizedParentId: string | null = null;
  let replyRecipientId: string | null = null;
  if (parentId) {
    const [parent] = await db
      .select()
      .from(comments)
      .where(and(eq(comments.id, parentId), eq(comments.postId, postId)))
      .limit(1);
    if (!parent) {
      return NextResponse.json({ error: "Comentario padre no encontrado" }, { status: 404 });
    }
    // 1-level Facebook-style threading
    normalizedParentId = parent.parentId ?? parent.id;
    replyRecipientId = parent.authorId;
  }

  const [created] = await db
    .insert(comments)
    .values({
      postId,
      authorId: user.id,
      parentId: normalizedParentId,
      content,
    })
    .returning();

  if (replyRecipientId && replyRecipientId !== user.id) {
    await createNotification({
      recipientId: replyRecipientId,
      actorId: user.id,
      type: "reply",
      entityType: "post",
      entityId: postId,
      message: `${user.displayName} respondió a tu comentario`,
    });
  } else {
    await createNotification({
      recipientId: post.authorId,
      actorId: user.id,
      type: "comment",
      entityType: "post",
      entityId: postId,
      message: `${user.displayName} comentó tu publicación`,
    });
  }

  await notifyMentions({
    text: content,
    actorId: user.id,
    actorName: user.displayName,
    entityType: "comment",
    entityId: postId,
    excludeIds: [post.authorId, ...(replyRecipientId ? [replyRecipientId] : [])],
  });

  return NextResponse.json(
    {
      comment: {
        id: created.id,
        postId: created.postId,
        parentId: created.parentId,
        author: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
        },
        content: created.content,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
        reactionCounts: {},
        totalReactions: 0,
        viewerReaction: null,
        replies: [],
      },
    },
    { status: 201 }
  );
}

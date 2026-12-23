import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { groupMemberships, groups, postMedia, posts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canSharePost, isValidSafeUrl } from "@/lib/privacy";
import {
  createNotification,
  getAcceptedFriendIds,
  getBlockedUserIds,
  getFeedPosts,
  getUserGroupIds,
  hydratePosts,
  isBlockedBetween,
  notifyMentions,
} from "@/lib/queries";
import { checkRateLimit } from "@/lib/rate-limit";
import { createPostSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  const { searchParams } = new URL(req.url);
  const rawTab = searchParams.get("tab");
  const tab =
    rawTab === "friends" || rawTab === "groups" ? rawTab : "all";
  const cursor = searchParams.get("cursor");
  const authorId = searchParams.get("authorId") || undefined;
  const groupId = searchParams.get("groupId") || undefined;
  const savedOnly = searchParams.get("saved") === "1";

  const data = await getFeedPosts({
    viewerId: user?.id ?? null,
    viewerRole: user?.role ?? null,
    tab,
    cursor,
    authorId,
    groupId,
    savedOnly,
  });

  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const rl = checkRateLimit({ key: `post:${user.id}`, limit: 20, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Has publicado muy rápido. Espera un momento." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const parsed = createPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Publicación inválida", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { content, audience, groupId, sharedPostId, media } = parsed.data;
  if (!content && media.length === 0 && !sharedPostId) {
    return NextResponse.json(
      { error: "La publicación debe incluir texto, imagen o un contenido compartido." },
      { status: 400 }
    );
  }

  for (const m of media) {
    if (!isValidSafeUrl(m.url)) {
      return NextResponse.json({ error: "URL de imagen no válida" }, { status: 400 });
    }
  }

  // Validate group membership if posting into a group
  if (groupId) {
    const [grp] = await db
      .select()
      .from(groups)
      .where(eq(groups.id, groupId))
      .limit(1);
    if (!grp) {
      return NextResponse.json({ error: "Grupo no encontrado" }, { status: 404 });
    }
    const [membership] = await db
      .select({ id: groupMemberships.id })
      .from(groupMemberships)
      .where(
        and(
          eq(groupMemberships.groupId, groupId),
          eq(groupMemberships.userId, user.id)
        )
      )
      .limit(1);
    if (!membership) {
      return NextResponse.json(
        { error: "Debes unirte al grupo para publicar." },
        { status: 403 }
      );
    }
  }

  // Prevent sharing/exposing non-public or blocked posts
  let sharedTargetAuthorId: string | null = null;
  if (sharedPostId) {
    const [orig] = await db
      .select()
      .from(posts)
      .where(eq(posts.id, sharedPostId))
      .limit(1);
    if (!orig) {
      return NextResponse.json({ error: "Publicación original no encontrada" }, { status: 404 });
    }
    const blocked = await isBlockedBetween(user.id, orig.authorId);
    let grpVisibility: "public" | "private" | null = null;
    if (orig.groupId) {
      const [g] = await db
        .select({ visibility: groups.visibility })
        .from(groups)
        .where(eq(groups.id, orig.groupId))
        .limit(1);
      grpVisibility = g?.visibility ?? null;
    }
    if (
      !canSharePost({
        audience: orig.audience,
        isBlocked: blocked,
        isHidden: orig.isHidden,
        groupVisibility: grpVisibility,
      })
    ) {
      return NextResponse.json(
        { error: "Solo se pueden compartir publicaciones públicas." },
        { status: 403 }
      );
    }
    sharedTargetAuthorId = orig.authorId;
  }

  const [created] = await db
    .insert(posts)
    .values({
      authorId: user.id,
      content,
      audience,
      groupId: groupId ?? null,
      sharedPostId: sharedPostId ?? null,
    })
    .returning();

  if (media.length > 0) {
    await db.insert(postMedia).values(
      media.map((m, idx) => ({
        postId: created.id,
        url: m.url,
        alt: m.alt,
        mimeType: m.mimeType,
        sizeBytes: m.sizeBytes,
        width: m.width ?? null,
        height: m.height ?? null,
        sortOrder: idx,
      }))
    );
  }

  if (sharedTargetAuthorId) {
    await createNotification({
      recipientId: sharedTargetAuthorId,
      actorId: user.id,
      type: "share",
      entityType: "post",
      entityId: created.id,
      message: `${user.displayName} compartió tu publicación`,
    });
  }

  if (content) {
    await notifyMentions({
      text: content,
      actorId: user.id,
      actorName: user.displayName,
      entityType: "post",
      entityId: created.id,
    });
  }

  const [blockedIds, friendIds, memberGroupIds] = await Promise.all([
    getBlockedUserIds(user.id),
    getAcceptedFriendIds(user.id),
    getUserGroupIds(user.id),
  ]);

  const [hydrated] = await hydratePosts({
    rawPosts: [created],
    viewerId: user.id,
    viewerRole: user.role,
    blockedIds,
    friendIds,
    memberGroupIds,
  });

  return NextResponse.json({ post: hydrated }, { status: 201 });
}

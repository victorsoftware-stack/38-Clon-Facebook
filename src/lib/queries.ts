import { eq, and, or, inArray, desc, lt, sql, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  blocks,
  comments,
  friendships,
  groupMemberships,
  groups,
  notifications,
  postMedia,
  posts,
  reactions,
  savedPosts,
  users,
} from "@/db/schema";
import { FEED_PAGE_SIZE, type PostAudience, type ReactionType } from "./constants";
import { canViewPost, canonicalUserPair, extractMentions } from "./privacy";
import type { PostDTO, ReactionCounts, SharedPostDTO, UserSummary } from "@/types/social";

export async function getBlockedUserIds(viewerId: string | null): Promise<Set<string>> {
  const result = new Set<string>();
  if (!viewerId) return result;
  const rows = await db
    .select({
      blockerId: blocks.blockerId,
      blockedId: blocks.blockedId,
    })
    .from(blocks)
    .where(or(eq(blocks.blockerId, viewerId), eq(blocks.blockedId, viewerId)));

  for (const r of rows) {
    if (r.blockerId !== viewerId) result.add(r.blockerId);
    if (r.blockedId !== viewerId) result.add(r.blockedId);
  }
  return result;
}

export async function isBlockedBetween(a: string | null, b: string | null): Promise<boolean> {
  if (!a || !b || a === b) return false;
  const rows = await db
    .select({ id: blocks.id })
    .from(blocks)
    .where(
      or(
        and(eq(blocks.blockerId, a), eq(blocks.blockedId, b)),
        and(eq(blocks.blockerId, b), eq(blocks.blockedId, a))
      )
    )
    .limit(1);
  return rows.length > 0;
}

export async function getAcceptedFriendIds(userId: string | null): Promise<Set<string>> {
  const result = new Set<string>();
  if (!userId) return result;
  const rows = await db
    .select({
      low: friendships.userLowId,
      high: friendships.userHighId,
    })
    .from(friendships)
    .where(
      and(
        eq(friendships.status, "accepted"),
        or(eq(friendships.userLowId, userId), eq(friendships.userHighId, userId))
      )
    );
  for (const r of rows) {
    result.add(r.low === userId ? r.high : r.low);
  }
  return result;
}

export async function areFriends(a: string | null, b: string | null): Promise<boolean> {
  if (!a || !b || a === b) return false;
  const [low, high] = canonicalUserPair(a, b);
  const rows = await db
    .select({ id: friendships.id })
    .from(friendships)
    .where(
      and(
        eq(friendships.userLowId, low),
        eq(friendships.userHighId, high),
        eq(friendships.status, "accepted")
      )
    )
    .limit(1);
  return rows.length > 0;
}

export async function getUserGroupIds(userId: string | null): Promise<Set<string>> {
  const result = new Set<string>();
  if (!userId) return result;
  const rows = await db
    .select({ groupId: groupMemberships.groupId })
    .from(groupMemberships)
    .where(eq(groupMemberships.userId, userId));
  for (const r of rows) result.add(r.groupId);
  return result;
}

export async function countMutualFriends(a: string, b: string): Promise<number> {
  if (a === b) return 0;
  const [friendsA, friendsB] = await Promise.all([
    getAcceptedFriendIds(a),
    getAcceptedFriendIds(b),
  ]);
  let count = 0;
  for (const id of friendsA) {
    if (friendsB.has(id)) count += 1;
  }
  return count;
}

export function encodeCursor(createdAt: Date, id: string): string {
  return Buffer.from(`${createdAt.toISOString()}|${id}`, "utf8").toString("base64url");
}

export function decodeCursor(cursor: string | null): { createdAt: Date; id: string } | null {
  if (!cursor) return null;
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const [iso, id] = raw.split("|");
    if (!iso || !id) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return { createdAt: d, id };
  } catch {
    return null;
  }
}

export async function hydratePosts(params: {
  rawPosts: Array<{
    id: string;
    authorId: string;
    content: string;
    audience: PostAudience;
    sharedPostId: string | null;
    groupId: string | null;
    isHidden: boolean;
    createdAt: Date;
    updatedAt: Date;
  }>;
  viewerId: string | null;
  viewerRole?: string | null;
  blockedIds: Set<string>;
  friendIds: Set<string>;
  memberGroupIds: Set<string>;
}): Promise<PostDTO[]> {
  const { rawPosts, viewerId, viewerRole, blockedIds, friendIds, memberGroupIds } = params;
  if (rawPosts.length === 0) return [];

  const postIds = rawPosts.map((p) => p.id);
  const authorIds = Array.from(new Set(rawPosts.map((p) => p.authorId)));
  const groupIds = Array.from(
    new Set(rawPosts.map((p) => p.groupId).filter((x): x is string => Boolean(x)))
  );
  const sharedIds = Array.from(
    new Set(rawPosts.map((p) => p.sharedPostId).filter((x): x is string => Boolean(x)))
  );

  const [
    authorRows,
    mediaRows,
    reactionRows,
    commentCountRows,
    savedRows,
    groupRows,
    sharedRows,
  ] = await Promise.all([
    db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        role: users.role,
      })
      .from(users)
      .where(inArray(users.id, authorIds)),
    db
      .select()
      .from(postMedia)
      .where(inArray(postMedia.postId, postIds)),
    db
      .select({
        targetId: reactions.targetId,
        type: reactions.type,
        userId: reactions.userId,
      })
      .from(reactions)
      .where(
        and(eq(reactions.targetType, "post"), inArray(reactions.targetId, postIds))
      ),
    db
      .select({
        postId: comments.postId,
        count: sql<number>`count(*)::int`,
      })
      .from(comments)
      .where(and(inArray(comments.postId, postIds), eq(comments.isHidden, false)))
      .groupBy(comments.postId),
    viewerId
      ? db
          .select({ postId: savedPosts.postId })
          .from(savedPosts)
          .where(
            and(eq(savedPosts.userId, viewerId), inArray(savedPosts.postId, postIds))
          )
      : Promise.resolve([]),
    groupIds.length > 0
      ? db
          .select({
            id: groups.id,
            name: groups.name,
            slug: groups.slug,
            visibility: groups.visibility,
          })
          .from(groups)
          .where(inArray(groups.id, groupIds))
      : Promise.resolve([]),
    sharedIds.length > 0
      ? db.select().from(posts).where(inArray(posts.id, sharedIds))
      : Promise.resolve([]),
  ]);

  const sharedAuthorIds = Array.from(new Set(sharedRows.map((s) => s.authorId)));
  const [sharedAuthors, sharedMedia] =
    sharedRows.length > 0
      ? await Promise.all([
          db
            .select({
              id: users.id,
              username: users.username,
              displayName: users.displayName,
              avatarUrl: users.avatarUrl,
            })
            .from(users)
            .where(inArray(users.id, sharedAuthorIds)),
          db
            .select()
            .from(postMedia)
            .where(inArray(postMedia.postId, sharedIds)),
        ])
      : [[], []];

  const authorMap = new Map<string, UserSummary>(authorRows.map((u) => [u.id, u]));
  const sharedAuthorMap = new Map<string, UserSummary>(
    sharedAuthors.map((u) => [u.id, u])
  );
  const groupMap = new Map(groupRows.map((g) => [g.id, g]));
  const savedSet = new Set(savedRows.map((s) => s.postId));
  const commentCountMap = new Map(commentCountRows.map((c) => [c.postId, c.count]));

  const mediaMap = new Map<string, typeof mediaRows>();
  for (const m of mediaRows) {
    const arr = mediaMap.get(m.postId) ?? [];
    arr.push(m);
    mediaMap.set(m.postId, arr);
  }

  const sharedMediaMap = new Map<string, typeof sharedMedia>();
  for (const m of sharedMedia) {
    const arr = sharedMediaMap.get(m.postId) ?? [];
    arr.push(m);
    sharedMediaMap.set(m.postId, arr);
  }

  const reactionCountsMap = new Map<string, ReactionCounts>();
  const reactionTotalsMap = new Map<string, number>();
  const viewerReactionMap = new Map<string, ReactionType>();

  for (const r of reactionRows) {
    const counts = reactionCountsMap.get(r.targetId) ?? {};
    counts[r.type] = (counts[r.type] ?? 0) + 1;
    reactionCountsMap.set(r.targetId, counts);
    reactionTotalsMap.set(r.targetId, (reactionTotalsMap.get(r.targetId) ?? 0) + 1);
    if (viewerId && r.userId === viewerId) {
      viewerReactionMap.set(r.targetId, r.type);
    }
  }

  const sharedMap = new Map<string, SharedPostDTO>();
  for (const sp of sharedRows) {
    const visible = canViewPost({
      viewerId,
      viewerRole,
      authorId: sp.authorId,
      audience: sp.audience,
      isFriend: friendIds.has(sp.authorId),
      isBlocked: blockedIds.has(sp.authorId),
      isHidden: sp.isHidden,
    });
    if (!visible) continue;
    const author = sharedAuthorMap.get(sp.authorId);
    if (!author) continue;
    sharedMap.set(sp.id, {
      id: sp.id,
      author,
      content: sp.content,
      audience: sp.audience,
      createdAt: sp.createdAt.toISOString(),
      isHidden: sp.isHidden,
      media: (sharedMediaMap.get(sp.id) ?? [])
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((m) => ({
          id: m.id,
          url: m.url,
          alt: m.alt,
          mimeType: m.mimeType,
          sizeBytes: m.sizeBytes,
          width: m.width,
          height: m.height,
          sortOrder: m.sortOrder,
        })),
    });
  }

  const results: PostDTO[] = [];
  for (const p of rawPosts) {
    const grp = p.groupId ? groupMap.get(p.groupId) ?? null : null;
    const allowed = canViewPost({
      viewerId,
      viewerRole,
      authorId: p.authorId,
      audience: p.audience,
      isFriend: friendIds.has(p.authorId),
      isBlocked: blockedIds.has(p.authorId),
      isHidden: p.isHidden,
      groupVisibility: grp?.visibility ?? null,
      isGroupMember: grp ? memberGroupIds.has(grp.id) : false,
    });
    if (!allowed) continue;

    const author = authorMap.get(p.authorId);
    if (!author) continue;

    results.push({
      id: p.id,
      author,
      content: p.content,
      audience: p.audience,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      isHidden: p.isHidden,
      group: grp,
      media: (mediaMap.get(p.id) ?? [])
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((m) => ({
          id: m.id,
          url: m.url,
          alt: m.alt,
          mimeType: m.mimeType,
          sizeBytes: m.sizeBytes,
          width: m.width,
          height: m.height,
          sortOrder: m.sortOrder,
        })),
      sharedPost: p.sharedPostId ? sharedMap.get(p.sharedPostId) ?? null : null,
      reactionCounts: reactionCountsMap.get(p.id) ?? {},
      totalReactions: reactionTotalsMap.get(p.id) ?? 0,
      viewerReaction: viewerReactionMap.get(p.id) ?? null,
      commentCount: commentCountMap.get(p.id) ?? 0,
      isSaved: savedSet.has(p.id),
    });
  }

  return results;
}

export async function getFeedPosts(params: {
  viewerId: string | null;
  viewerRole?: string | null;
  tab?: "all" | "friends" | "groups";
  authorId?: string;
  groupId?: string;
  savedOnly?: boolean;
  cursor?: string | null;
  limit?: number;
}): Promise<{ items: PostDTO[]; nextCursor: string | null }> {
  const {
    viewerId,
    viewerRole,
    tab = "all",
    authorId,
    groupId,
    savedOnly = false,
    cursor = null,
    limit = FEED_PAGE_SIZE,
  } = params;

  const [blockedIds, friendIds, memberGroupIds] = await Promise.all([
    getBlockedUserIds(viewerId),
    getAcceptedFriendIds(viewerId),
    getUserGroupIds(viewerId),
  ]);

  const parsedCursor = decodeCursor(cursor);
  const conditions = [eq(posts.isHidden, false)];

  if (parsedCursor) {
    conditions.push(
      or(
        lt(posts.createdAt, parsedCursor.createdAt),
        and(eq(posts.createdAt, parsedCursor.createdAt), lt(posts.id, parsedCursor.id))
      )!
    );
  }

  if (authorId) {
    conditions.push(eq(posts.authorId, authorId));
  }

  if (groupId) {
    conditions.push(eq(posts.groupId, groupId));
  } else if (tab === "groups") {
    if (memberGroupIds.size === 0) {
      return { items: [], nextCursor: null };
    }
    conditions.push(inArray(posts.groupId, Array.from(memberGroupIds)));
  } else if (tab === "friends") {
    if (!viewerId) return { items: [], nextCursor: null };
    const allowedAuthors = Array.from(new Set([viewerId, ...friendIds]));
    conditions.push(inArray(posts.authorId, allowedAuthors));
  }

  if (savedOnly) {
    if (!viewerId) return { items: [], nextCursor: null };
    const saved = await db
      .select({ postId: savedPosts.postId })
      .from(savedPosts)
      .where(eq(savedPosts.userId, viewerId));
    if (saved.length === 0) return { items: [], nextCursor: null };
    conditions.push(
      inArray(
        posts.id,
        saved.map((s) => s.postId)
      )
    );
  }

  // Fetch extra rows to compensate for server-side privacy filtering
  const rawLimit = Math.min(limit * 3, 60);
  const rawPosts = await db
    .select()
    .from(posts)
    .where(and(...conditions))
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(rawLimit);

  const hydrated = await hydratePosts({
    rawPosts,
    viewerId,
    viewerRole,
    blockedIds,
    friendIds,
    memberGroupIds,
  });

  const sliced = hydrated.slice(0, limit);
  const hasMore = hydrated.length > limit || rawPosts.length === rawLimit;
  const last = sliced[sliced.length - 1];
  const nextCursor =
    hasMore && last ? encodeCursor(new Date(last.createdAt), last.id) : null;

  return { items: sliced, nextCursor };
}

export async function createNotification(params: {
  recipientId: string;
  actorId: string;
  type:
    | "friend_request"
    | "friend_accepted"
    | "reaction"
    | "comment"
    | "reply"
    | "mention"
    | "share";
  entityType: string;
  entityId: string;
  message: string;
}) {
  if (params.recipientId === params.actorId) return;
  const blocked = await isBlockedBetween(params.recipientId, params.actorId);
  if (blocked) return;

  await db.insert(notifications).values({
    recipientId: params.recipientId,
    actorId: params.actorId,
    type: params.type,
    entityType: params.entityType,
    entityId: params.entityId,
    message: params.message.slice(0, 280),
  });
}

export async function notifyMentions(params: {
  text: string;
  actorId: string;
  actorName: string;
  entityType: "post" | "comment";
  entityId: string;
  excludeIds?: string[];
}) {
  const handles = extractMentions(params.text);
  if (handles.length === 0) return;

  const mentionedUsers = await db
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(inArray(users.username, handles));

  const exclude = new Set([params.actorId, ...(params.excludeIds ?? [])]);
  for (const u of mentionedUsers) {
    if (exclude.has(u.id)) continue;
    await createNotification({
      recipientId: u.id,
      actorId: params.actorId,
      type: "mention",
      entityType: params.entityType,
      entityId: params.entityId,
      message: `${params.actorName} te mencionó en ${params.entityType === "post" ? "una publicación" : "un comentario"}`,
    });
  }
}

export async function getSuggestedUsers(
  viewerId: string | null,
  limit = 5
): Promise<UserSummary[]> {
  if (!viewerId) {
    return db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        location: users.location,
        occupation: users.occupation,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(limit);
  }

  const [blockedIds, existingRelations] = await Promise.all([
    getBlockedUserIds(viewerId),
    db
      .select({ low: friendships.userLowId, high: friendships.userHighId })
      .from(friendships)
      .where(
        or(eq(friendships.userLowId, viewerId), eq(friendships.userHighId, viewerId))
      ),
  ]);

  const exclude = new Set<string>([viewerId, ...blockedIds]);
  for (const r of existingRelations) {
    exclude.add(r.low === viewerId ? r.high : r.low);
  }

  const candidates = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      location: users.location,
      occupation: users.occupation,
    })
    .from(users)
    .where(ne(users.id, viewerId))
    .limit(40);

  const filtered = candidates.filter((c) => !exclude.has(c.id)).slice(0, limit);
  const withMutuals = await Promise.all(
    filtered.map(async (c) => ({
      ...c,
      mutualFriends: await countMutualFriends(viewerId, c.id),
    }))
  );
  return withMutuals;
}

import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { friendships, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canonicalUserPair } from "@/lib/privacy";
import {
  countMutualFriends,
  getFeedPosts,
  isBlockedBetween,
} from "@/lib/queries";

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  const viewer = await getCurrentUser();

  const [profile] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      bio: users.bio,
      location: users.location,
      occupation: users.occupation,
      avatarUrl: users.avatarUrl,
      coverUrl: users.coverUrl,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.username, username.toLowerCase()))
    .limit(1);

  if (!profile) {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }

  const blocked = viewer ? await isBlockedBetween(viewer.id, profile.id) : false;
  const isMod = viewer?.role === "moderator" || viewer?.role === "admin";
  if (blocked && !isMod) {
    return NextResponse.json(
      { error: "Este perfil no está disponible.", blocked: true },
      { status: 403 }
    );
  }

  let friendshipStatus:
    | "self"
    | "none"
    | "accepted"
    | "pending_sent"
    | "pending_received" = "none";
  let mutualFriends = 0;

  if (viewer) {
    if (viewer.id === profile.id) {
      friendshipStatus = "self";
    } else {
      const [low, high] = canonicalUserPair(viewer.id, profile.id);
      const [rel] = await db
        .select()
        .from(friendships)
        .where(
          and(eq(friendships.userLowId, low), eq(friendships.userHighId, high))
        )
        .limit(1);
      if (rel?.status === "accepted") friendshipStatus = "accepted";
      else if (rel?.status === "pending") {
        friendshipStatus =
          rel.requesterId === viewer.id ? "pending_sent" : "pending_received";
      }
      mutualFriends = await countMutualFriends(viewer.id, profile.id);
    }
  }

  const feed = await getFeedPosts({
    viewerId: viewer?.id ?? null,
    viewerRole: viewer?.role ?? null,
    authorId: profile.id,
  });

  return NextResponse.json({
    profile,
    friendshipStatus,
    mutualFriends,
    posts: feed.items,
    nextCursor: feed.nextCursor,
  });
}

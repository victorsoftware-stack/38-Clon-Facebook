import { NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { groups, posts, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  getAcceptedFriendIds,
  getBlockedUserIds,
  getUserGroupIds,
  hydratePosts,
} from "@/lib/queries";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 80);

  if (q.length < 2) {
    return NextResponse.json({ people: [], posts: [], groups: [] });
  }

  const pattern = `%${q}%`;
  const [blockedIds, friendIds, memberGroupIds] = await Promise.all([
    getBlockedUserIds(user?.id ?? null),
    getAcceptedFriendIds(user?.id ?? null),
    getUserGroupIds(user?.id ?? null),
  ]);

  const [peopleRows, groupRows, postRows] = await Promise.all([
    db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        location: users.location,
        occupation: users.occupation,
      })
      .from(users)
      .where(
        or(ilike(users.displayName, pattern), ilike(users.username, pattern))
      )
      .limit(20),
    db
      .select({
        id: groups.id,
        name: groups.name,
        slug: groups.slug,
        description: groups.description,
        coverUrl: groups.coverUrl,
        visibility: groups.visibility,
      })
      .from(groups)
      .where(or(ilike(groups.name, pattern), ilike(groups.description, pattern)))
      .limit(15),
    db
      .select()
      .from(posts)
      .where(and(eq(posts.isHidden, false), ilike(posts.content, pattern)))
      .orderBy(desc(posts.createdAt))
      .limit(30),
  ]);

  const visiblePeople = peopleRows.filter((p) => !blockedIds.has(p.id));
  const hydratedPosts = await hydratePosts({
    rawPosts: postRows,
    viewerId: user?.id ?? null,
    viewerRole: user?.role ?? null,
    blockedIds,
    friendIds,
    memberGroupIds,
  });

  return NextResponse.json({
    people: visiblePeople,
    groups: groupRows,
    posts: hydratedPosts.slice(0, 15),
  });
}

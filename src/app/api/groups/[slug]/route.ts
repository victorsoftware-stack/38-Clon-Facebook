import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { groupMemberships, groups } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getFeedPosts } from "@/lib/queries";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const user = await getCurrentUser();

  const [group] = await db
    .select()
    .from(groups)
    .where(eq(groups.slug, slug))
    .limit(1);
  if (!group) {
    return NextResponse.json({ error: "Grupo no encontrado" }, { status: 404 });
  }

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(groupMemberships)
    .where(eq(groupMemberships.groupId, group.id));

  const membership = user
    ? (
        await db
          .select()
          .from(groupMemberships)
          .where(
            and(
              eq(groupMemberships.groupId, group.id),
              eq(groupMemberships.userId, user.id)
            )
          )
          .limit(1)
      )[0]
    : undefined;

  const isMember = Boolean(membership);
  const canViewFeed =
    group.visibility === "public" ||
    isMember ||
    user?.role === "moderator" ||
    user?.role === "admin";

  const feed = canViewFeed
    ? await getFeedPosts({
        viewerId: user?.id ?? null,
        viewerRole: user?.role ?? null,
        groupId: group.id,
      })
    : { items: [], nextCursor: null };

  return NextResponse.json({
    group: {
      ...group,
      memberCount: countRow?.count ?? 0,
      isMember,
      viewerRole: membership?.role ?? null,
      createdAt: group.createdAt.toISOString(),
    },
    posts: feed.items,
    nextCursor: feed.nextCursor,
    canViewFeed,
  });
}

const joinLeaveSchema = z.object({
  action: z.enum(["join", "leave"]),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const parsed = joinLeaveSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  }

  const [group] = await db
    .select()
    .from(groups)
    .where(eq(groups.slug, slug))
    .limit(1);
  if (!group) {
    return NextResponse.json({ error: "Grupo no encontrado" }, { status: 404 });
  }

  if (parsed.data.action === "join") {
    await db
      .insert(groupMemberships)
      .values({ groupId: group.id, userId: user.id, role: "member" })
      .onConflictDoNothing();
    return NextResponse.json({ isMember: true });
  }

  await db
    .delete(groupMemberships)
    .where(
      and(
        eq(groupMemberships.groupId, group.id),
        eq(groupMemberships.userId, user.id)
      )
    );
  return NextResponse.json({ isMember: false });
}

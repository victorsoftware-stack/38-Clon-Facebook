import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { groupMemberships, groups } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isValidSafeUrl, slugifyGroupName } from "@/lib/privacy";
import { createGroupSchema } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  const [allGroups, memberCounts, myMemberships] = await Promise.all([
    db.select().from(groups).orderBy(desc(groups.createdAt)),
    db
      .select({
        groupId: groupMemberships.groupId,
        count: sql<number>`count(*)::int`,
      })
      .from(groupMemberships)
      .groupBy(groupMemberships.groupId),
    user
      ? db
          .select({
            groupId: groupMemberships.groupId,
            role: groupMemberships.role,
          })
          .from(groupMemberships)
          .where(eq(groupMemberships.userId, user.id))
      : Promise.resolve([]),
  ]);

  const countMap = new Map(memberCounts.map((m) => [m.groupId, m.count]));
  const roleMap = new Map(myMemberships.map((m) => [m.groupId, m.role]));

  const items = allGroups.map((g) => ({
    id: g.id,
    name: g.name,
    slug: g.slug,
    description: g.description,
    coverUrl: g.coverUrl,
    visibility: g.visibility,
    memberCount: countMap.get(g.id) ?? 0,
    isMember: roleMap.has(g.id),
    viewerRole: roleMap.get(g.id) ?? null,
    createdAt: g.createdAt.toISOString(),
  }));

  return NextResponse.json({ groups: items });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const parsed = createGroupSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de grupo inválidos" }, { status: 400 });
  }

  const { name, description, visibility, coverUrl } = parsed.data;
  if (coverUrl && !isValidSafeUrl(coverUrl)) {
    return NextResponse.json({ error: "URL de portada inválida" }, { status: 400 });
  }

  const baseSlug = slugifyGroupName(name) || "grupo";
  const slug = `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`;

  const [created] = await db
    .insert(groups)
    .values({
      name,
      slug,
      description,
      visibility,
      coverUrl:
        coverUrl ||
        "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80",
      creatorId: user.id,
    })
    .returning();

  await db.insert(groupMemberships).values({
    groupId: created.id,
    userId: user.id,
    role: "admin",
  });

  return NextResponse.json({ group: created }, { status: 201 });
}

import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.recipientId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(40);

  const actorIds = Array.from(new Set(rows.map((r) => r.actorId)));
  const actorRows =
    actorIds.length > 0
      ? await db
          .select({
            id: users.id,
            username: users.username,
            displayName: users.displayName,
            avatarUrl: users.avatarUrl,
          })
          .from(users)
          .where(inArray(users.id, actorIds))
      : [];
  const actorMap = new Map(actorRows.map((a) => [a.id, a]));

  const items = rows
    .map((r) => {
      const actor = actorMap.get(r.actorId);
      if (!actor) return null;
      return {
        id: r.id,
        type: r.type,
        entityType: r.entityType,
        entityId: r.entityId,
        message: r.message,
        isRead: r.isRead,
        createdAt: r.createdAt.toISOString(),
        actor,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const unreadCount = items.filter((i) => !i.isRead).length;
  return NextResponse.json({ notifications: items, unreadCount });
}

const markSchema = z.object({
  id: z.string().uuid().optional(),
  all: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const parsed = markSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  if (parsed.data.all) {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.recipientId, user.id));
  } else if (parsed.data.id) {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(notifications.id, parsed.data.id),
          eq(notifications.recipientId, user.id)
        )
      );
  }

  return NextResponse.json({ ok: true });
}

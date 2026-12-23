import { NextResponse } from "next/server";
import { and, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { blocks, friendships, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canonicalUserPair } from "@/lib/privacy";
import {
  countMutualFriends,
  createNotification,
  getSuggestedUsers,
  isBlockedBetween,
} from "@/lib/queries";
import { checkRateLimit } from "@/lib/rate-limit";
import { friendshipActionSchema } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const [relations, blockRows, suggestions] = await Promise.all([
    db
      .select()
      .from(friendships)
      .where(
        or(
          eq(friendships.userLowId, user.id),
          eq(friendships.userHighId, user.id)
        )
      ),
    db
      .select({ blockedId: blocks.blockedId })
      .from(blocks)
      .where(eq(blocks.blockerId, user.id)),
    getSuggestedUsers(user.id, 10),
  ]);

  const otherIds = new Set<string>();
  for (const r of relations) {
    otherIds.add(r.userLowId === user.id ? r.userHighId : r.userLowId);
  }
  for (const b of blockRows) otherIds.add(b.blockedId);

  const userRows =
    otherIds.size > 0
      ? await db
          .select({
            id: users.id,
            username: users.username,
            displayName: users.displayName,
            avatarUrl: users.avatarUrl,
            location: users.location,
            occupation: users.occupation,
          })
          .from(users)
          .where(inArray(users.id, Array.from(otherIds)))
      : [];

  const userMap = new Map(userRows.map((u) => [u.id, u]));
  const incoming = [];
  const sent = [];
  const friends = [];

  for (const r of relations) {
    const otherId = r.userLowId === user.id ? r.userHighId : r.userLowId;
    const other = userMap.get(otherId);
    if (!other) continue;
    const mutualFriends = await countMutualFriends(user.id, otherId);
    const enriched = { ...other, mutualFriends };
    if (r.status === "accepted") {
      friends.push(enriched);
    } else if (r.status === "pending") {
      if (r.requesterId === user.id) sent.push(enriched);
      else incoming.push(enriched);
    }
  }

  const blocked = blockRows
    .map((b) => userMap.get(b.blockedId))
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  return NextResponse.json({
    friends,
    incoming,
    sent,
    suggestions,
    blocked,
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const rl = checkRateLimit({ key: `friends:${user.id}`, limit: 30, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Demasiadas solicitudes." }, { status: 429 });
  }

  const parsed = friendshipActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }

  const { targetUserId, action } = parsed.data;
  if (targetUserId === user.id) {
    return NextResponse.json(
      { error: "No puedes enviarte una solicitud a ti mismo." },
      { status: 400 }
    );
  }

  const blocked = await isBlockedBetween(user.id, targetUserId);
  if (blocked) {
    return NextResponse.json(
      { error: "No es posible interactuar con este usuario." },
      { status: 403 }
    );
  }

  const [target] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, targetUserId))
    .limit(1);
  if (!target) {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }

  const [low, high] = canonicalUserPair(user.id, targetUserId);
  const [existing] = await db
    .select()
    .from(friendships)
    .where(
      and(eq(friendships.userLowId, low), eq(friendships.userHighId, high))
    )
    .limit(1);

  if (action === "send") {
    if (existing?.status === "accepted") {
      return NextResponse.json({ status: "accepted" });
    }
    if (existing?.status === "pending") {
      return NextResponse.json({ status: "pending" });
    }
    if (existing?.status === "declined") {
      await db
        .update(friendships)
        .set({
          requesterId: user.id,
          status: "pending",
          updatedAt: new Date(),
        })
        .where(eq(friendships.id, existing.id));
    } else {
      await db.insert(friendships).values({
        userLowId: low,
        userHighId: high,
        requesterId: user.id,
        status: "pending",
      });
    }
    await createNotification({
      recipientId: targetUserId,
      actorId: user.id,
      type: "friend_request",
      entityType: "user",
      entityId: user.id,
      message: `${user.displayName} te envió una solicitud de amistad`,
    });
    return NextResponse.json({ status: "pending_sent" }, { status: 201 });
  }

  if (!existing) {
    return NextResponse.json({ error: "Relación no encontrada" }, { status: 404 });
  }

  if (action === "accept") {
    if (existing.status !== "pending" || existing.requesterId === user.id) {
      return NextResponse.json({ error: "No autorizado para aceptar esta solicitud" }, { status: 403 });
    }
    await db
      .update(friendships)
      .set({ status: "accepted", updatedAt: new Date() })
      .where(eq(friendships.id, existing.id));
    await createNotification({
      recipientId: existing.requesterId,
      actorId: user.id,
      type: "friend_accepted",
      entityType: "user",
      entityId: user.id,
      message: `${user.displayName} aceptó tu solicitud de amistad`,
    });
    return NextResponse.json({ status: "accepted" });
  }

  if (action === "decline") {
    if (existing.status !== "pending" || existing.requesterId === user.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }
    await db
      .update(friendships)
      .set({ status: "declined", updatedAt: new Date() })
      .where(eq(friendships.id, existing.id));
    return NextResponse.json({ status: "none" });
  }

  if (action === "cancel") {
    if (existing.status !== "pending" || existing.requesterId !== user.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }
    await db.delete(friendships).where(eq(friendships.id, existing.id));
    return NextResponse.json({ status: "none" });
  }

  if (action === "unfriend") {
    await db.delete(friendships).where(eq(friendships.id, existing.id));
    return NextResponse.json({ status: "none" });
  }

  return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
}

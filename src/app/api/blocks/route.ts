import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { blocks, friendships } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canonicalUserPair } from "@/lib/privacy";

const blockSchema = z.object({
  targetUserId: z.string().uuid(),
  action: z.enum(["block", "unblock"]),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const parsed = blockSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const { targetUserId, action } = parsed.data;
  if (targetUserId === user.id) {
    return NextResponse.json({ error: "No puedes bloquearte a ti mismo." }, { status: 400 });
  }

  if (action === "block") {
    await db
      .insert(blocks)
      .values({ blockerId: user.id, blockedId: targetUserId })
      .onConflictDoNothing();

    // Remove any existing friendship in either direction
    const [low, high] = canonicalUserPair(user.id, targetUserId);
    await db
      .delete(friendships)
      .where(
        and(eq(friendships.userLowId, low), eq(friendships.userHighId, high))
      );

    return NextResponse.json({ blocked: true });
  }

  await db
    .delete(blocks)
    .where(
      and(eq(blocks.blockerId, user.id), eq(blocks.blockedId, targetUserId))
    );
  return NextResponse.json({ blocked: false });
}

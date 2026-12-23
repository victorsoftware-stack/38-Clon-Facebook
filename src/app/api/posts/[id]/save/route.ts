import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { savedPosts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: postId } = await context.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const existing = await db
    .select({ id: savedPosts.id })
    .from(savedPosts)
    .where(and(eq(savedPosts.userId, user.id), eq(savedPosts.postId, postId)))
    .limit(1);

  if (existing[0]) {
    await db.delete(savedPosts).where(eq(savedPosts.id, existing[0].id));
    return NextResponse.json({ saved: false });
  }

  await db.insert(savedPosts).values({ userId: user.id, postId });
  return NextResponse.json({ saved: true });
}

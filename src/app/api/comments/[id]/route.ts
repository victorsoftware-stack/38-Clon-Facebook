import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { comments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canModifyContent } from "@/lib/privacy";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const [existing] = await db
    .select()
    .from(comments)
    .where(eq(comments.id, id))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Comentario no encontrado" }, { status: 404 });
  }

  if (
    !canModifyContent({
      viewerId: user.id,
      viewerRole: user.role,
      ownerId: existing.authorId,
    })
  ) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  await db.delete(comments).where(eq(comments.id, id));
  return NextResponse.json({ ok: true });
}

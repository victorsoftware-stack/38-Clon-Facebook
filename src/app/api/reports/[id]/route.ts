import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { comments, posts, reports } from "@/db/schema";
import { getCurrentUser, isModerator } from "@/lib/auth";
import { resolveReportSchema } from "@/lib/validation";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  if (!isModerator(user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const parsed = resolveReportSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(reports)
    .where(eq(reports.id, id))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Reporte no encontrado" }, { status: 404 });
  }

  if (parsed.data.action === "hide_content") {
    if (existing.targetType === "post") {
      await db
        .update(posts)
        .set({ isHidden: true, updatedAt: new Date() })
        .where(eq(posts.id, existing.targetId));
    } else if (existing.targetType === "comment") {
      await db
        .update(comments)
        .set({ isHidden: true, updatedAt: new Date() })
        .where(eq(comments.id, existing.targetId));
    }
  }

  const [updated] = await db
    .update(reports)
    .set({
      status:
        parsed.data.action === "dismiss" ? "dismissed" : "action_taken",
      reviewerId: user.id,
      resolvedAt: new Date(),
    })
    .where(eq(reports.id, id))
    .returning();

  return NextResponse.json({ report: updated });
}

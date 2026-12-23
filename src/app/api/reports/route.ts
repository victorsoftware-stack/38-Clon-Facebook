import { NextResponse } from "next/server";
import { desc, inArray } from "drizzle-orm";
import { db } from "@/db";
import { reports, users } from "@/db/schema";
import { getCurrentUser, isModerator } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { createReportSchema } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  if (!isModerator(user.role)) {
    return NextResponse.json({ error: "Acceso restringido a moderación" }, { status: 403 });
  }

  const rows = await db
    .select()
    .from(reports)
    .orderBy(desc(reports.createdAt))
    .limit(100);

  const reporterIds = Array.from(new Set(rows.map((r) => r.reporterId)));
  const reporterRows =
    reporterIds.length > 0
      ? await db
          .select({
            id: users.id,
            username: users.username,
            displayName: users.displayName,
          })
          .from(users)
          .where(inArray(users.id, reporterIds))
      : [];
  const reporterMap = new Map(reporterRows.map((u) => [u.id, u]));

  return NextResponse.json({
    reports: rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
      reporter: reporterMap.get(r.reporterId) ?? null,
    })),
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const rl = checkRateLimit({ key: `report:${user.id}`, limit: 10, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Demasiados reportes enviados." }, { status: 429 });
  }

  const parsed = createReportSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Reporte inválido" }, { status: 400 });
  }

  const [created] = await db
    .insert(reports)
    .values({
      reporterId: user.id,
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
      reason: parsed.data.reason,
      details: parsed.data.details,
    })
    .returning();

  return NextResponse.json({ report: created }, { status: 201 });
}

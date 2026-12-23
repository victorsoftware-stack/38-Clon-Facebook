import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isValidSafeUrl } from "@/lib/privacy";
import { updateProfileSchema } from "@/lib/validation";

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const parsed = updateProfileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const data = parsed.data;
  if (data.avatarUrl && !isValidSafeUrl(data.avatarUrl)) {
    return NextResponse.json({ error: "URL de avatar inválida" }, { status: 400 });
  }
  if (data.coverUrl && !isValidSafeUrl(data.coverUrl)) {
    return NextResponse.json({ error: "URL de portada inválida" }, { status: 400 });
  }

  const [updated] = await db
    .update(users)
    .set({
      ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
      ...(data.bio !== undefined ? { bio: data.bio } : {}),
      ...(data.location !== undefined ? { location: data.location } : {}),
      ...(data.occupation !== undefined ? { occupation: data.occupation } : {}),
      ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
      ...(data.coverUrl !== undefined ? { coverUrl: data.coverUrl } : {}),
      ...(data.preferredLocale !== undefined
        ? { preferredLocale: data.preferredLocale }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning({
      id: users.id,
      email: users.email,
      username: users.username,
      displayName: users.displayName,
      bio: users.bio,
      location: users.location,
      occupation: users.occupation,
      avatarUrl: users.avatarUrl,
      coverUrl: users.coverUrl,
      role: users.role,
      preferredLocale: users.preferredLocale,
    });

  return NextResponse.json({ user: updated });
}

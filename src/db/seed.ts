import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, getPool } from "./index";
import {
  comments,
  friendships,
  groupMemberships,
  groups,
  notifications,
  postMedia,
  posts,
  reactions,
  savedPosts,
  users,
} from "./schema";
import { canonicalUserPair } from "../lib/privacy";

async function ensureUser(data: {
  email: string;
  username: string;
  displayName: string;
  bio: string;
  location: string;
  occupation: string;
  avatarUrl: string;
  coverUrl: string;
  role: "user" | "moderator" | "admin";
  passwordHash: string;
}) {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, data.email))
    .limit(1);
  if (existing[0]) return existing[0];
  const [inserted] = await db.insert(users).values(data).returning();
  return inserted;
}

async function main() {
  console.log("🌱 Seeding Comuna database...");
  const passwordHash = await bcrypt.hash("Comuna2026!", 12);

  const [victor, camila, mateo, sofia, diego, lucia] = await Promise.all([
    ensureUser({
      email: "victor@comuna.dev",
      username: "victor_dev",
      displayName: "Víctor González",
      bio: "Arquitecto de software y creador de comunidades Open Source. Amante del café y la fotografía urbana.",
      location: "Bogotá, Colombia",
      occupation: "Senior Software Architect",
      avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=Victor",
      coverUrl:
        "https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1200&q=80",
      role: "admin",
      passwordHash,
    }),
    ensureUser({
      email: "camila@comuna.dev",
      username: "camila_ux",
      displayName: "Camila Herrera",
      bio: "Diseñadora UI/UX enfocada en accesibilidad, sistemas de diseño y productos centrados en personas.",
      location: "Medellín, Colombia",
      occupation: "Lead Product Designer",
      avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=Camila",
      coverUrl:
        "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1200&q=80",
      role: "moderator",
      passwordHash,
    }),
    ensureUser({
      email: "mateo@comuna.dev",
      username: "mateo_foto",
      displayName: "Mateo Rojas",
      bio: "Fotógrafo documental y viajero. Compartiendo rincones de Latinoamérica.",
      location: "Lima, Perú",
      occupation: "Fotógrafo",
      avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=Mateo",
      coverUrl:
        "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
      role: "user",
      passwordHash,
    }),
    ensureUser({
      email: "sofia@comuna.dev",
      username: "sofia_data",
      displayName: "Sofía Mendoza",
      bio: "Ingeniera de datos y entusiasta de PostgreSQL serverless.",
      location: "CDMX, México",
      occupation: "Data Engineer",
      avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=Sofia",
      coverUrl:
        "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1200&q=80",
      role: "user",
      passwordHash,
    }),
    ensureUser({
      email: "diego@comuna.dev",
      username: "diego_runner",
      displayName: "Diego Torres",
      bio: "Runner aficionado, cocinero casero y desarrollador frontend.",
      location: "Santiago, Chile",
      occupation: "Frontend Developer",
      avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=Diego",
      coverUrl:
        "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=1200&q=80",
      role: "user",
      passwordHash,
    }),
    ensureUser({
      email: "lucia@comuna.dev",
      username: "lucia_art",
      displayName: "Lucía Paredes",
      bio: "Ilustradora digital, amante de los libros y los gatos.",
      location: "Buenos Aires, Argentina",
      occupation: "Ilustradora",
      avatarUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=Lucia",
      coverUrl:
        "https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1200&q=80",
      role: "user",
      passwordHash,
    }),
  ]);

  // Friendships (idempotent via onConflictDoNothing)
  const friendPairs: Array<[string, string, string, "accepted" | "pending"]> = [
    [victor.id, camila.id, victor.id, "accepted"],
    [victor.id, mateo.id, mateo.id, "accepted"],
    [victor.id, sofia.id, victor.id, "accepted"],
    [camila.id, mateo.id, camila.id, "accepted"],
    [camila.id, lucia.id, camila.id, "accepted"],
    [mateo.id, diego.id, mateo.id, "accepted"],
    [diego.id, victor.id, diego.id, "pending"], // incoming request for Victor
  ];
  for (const [a, b, requesterId, status] of friendPairs) {
    const [userLowId, userHighId] = canonicalUserPair(a, b);
    await db
      .insert(friendships)
      .values({ userLowId, userHighId, requesterId, status })
      .onConflictDoNothing();
  }

  // Groups
  let [devGroup] = await db
    .select()
    .from(groups)
    .where(eq(groups.slug, "arquitectura-web-open-source"))
    .limit(1);
  if (!devGroup) {
    [devGroup] = await db
      .insert(groups)
      .values({
        name: "Arquitectura Web & Open Source",
        slug: "arquitectura-web-open-source",
        description:
          "Comunidad para compartir buenas prácticas de Next.js, PostgreSQL serverless, seguridad OWASP y diseño de sistemas.",
        coverUrl:
          "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80",
        visibility: "public",
        creatorId: victor.id,
      })
      .returning();
  }

  let [photoGroup] = await db
    .select()
    .from(groups)
    .where(eq(groups.slug, "fotografia-urbana-latam"))
    .limit(1);
  if (!photoGroup) {
    [photoGroup] = await db
      .insert(groups)
      .values({
        name: "Fotografía Urbana LATAM",
        slug: "fotografia-urbana-latam",
        description:
          "Espacio para compartir fotos de calles, paisajes y consejos de edición.",
        coverUrl:
          "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1200&q=80",
        visibility: "private",
        creatorId: mateo.id,
      })
      .returning();
  }

  const memberships: Array<[string, string, "admin" | "moderator" | "member"]> = [
    [devGroup.id, victor.id, "admin"],
    [devGroup.id, camila.id, "moderator"],
    [devGroup.id, sofia.id, "member"],
    [devGroup.id, diego.id, "member"],
    [photoGroup.id, mateo.id, "admin"],
    [photoGroup.id, victor.id, "member"],
    [photoGroup.id, camila.id, "member"],
  ];
  for (const [groupId, userId, role] of memberships) {
    await db
      .insert(groupMemberships)
      .values({ groupId, userId, role })
      .onConflictDoNothing();
  }

  // Only seed posts if empty
  const existingPosts = await db.select({ id: posts.id }).from(posts).limit(1);
  if (existingPosts.length === 0) {
    const now = Date.now();

    const [p1] = await db
      .insert(posts)
      .values({
        authorId: victor.id,
        content:
          "¡Bienvenidos a Comuna! 🚀 Construimos una red social comunitaria con Next.js, Drizzle ORM, PostgreSQL en Neon y seguridad OWASP desde el día uno. ¿Qué tema les gustaría ver en el próximo encuentro de @arquitectura_web?",
        audience: "public",
        groupId: devGroup.id,
        createdAt: new Date(now - 1000 * 60 * 15),
      })
      .returning();

    const [p2] = await db
      .insert(posts)
      .values({
        authorId: camila.id,
        content:
          "Acabamos de lanzar los nuevos tokens de color para modo claro y oscuro en nuestro sistema de diseño. El contraste accesible no es opcional, es parte de una buena experiencia comunitaria. 💙",
        audience: "public",
        createdAt: new Date(now - 1000 * 60 * 95),
      })
      .returning();

    await db.insert(postMedia).values({
      postId: p2.id,
      url: "https://images.unsplash.com/photo-1558655146-d09347e92766?auto=format&fit=crop&w=1000&q=80",
      alt: "Paleta de diseño UI",
      mimeType: "image/jpeg",
      sizeBytes: 120000,
      width: 1000,
      height: 667,
      sortOrder: 0,
    });

    const [p3] = await db
      .insert(posts)
      .values({
        authorId: mateo.id,
        content:
          "Atardecer de ayer en las montañas antes de que llegara la niebla. Esta foto es solo para mis amigos de Comuna 📸",
        audience: "friends",
        createdAt: new Date(now - 1000 * 60 * 240),
      })
      .returning();

    await db.insert(postMedia).values([
      {
        postId: p3.id,
        url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80",
        alt: "Paisaje montañoso al atardecer",
        mimeType: "image/jpeg",
        sizeBytes: 185000,
        width: 1000,
        height: 667,
        sortOrder: 0,
      },
      {
        postId: p3.id,
        url: "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1000&q=80",
        alt: "Luz entre las montañas",
        mimeType: "image/jpeg",
        sizeBytes: 162000,
        width: 1000,
        height: 667,
        sortOrder: 1,
      },
    ]);

    const [p4] = await db
      .insert(posts)
      .values({
        authorId: sofia.id,
        content:
          "Tip rápido de PostgreSQL en Neon: la paginación por cursor con un índice compuesto `(created_at DESC, id DESC)` evita el costo de `OFFSET` y mantiene el News Feed volando incluso con miles de publicaciones. 🙌 @victor_dev",
        audience: "public",
        groupId: devGroup.id,
        createdAt: new Date(now - 1000 * 60 * 500),
      })
      .returning();

    await db.insert(posts).values({
      authorId: victor.id,
      content:
        "Nota personal (Solo yo): Revisar checklist de rotación de credenciales y métricas de latencia antes de la demo.",
      audience: "only_me",
      createdAt: new Date(now - 1000 * 60 * 600),
    });

    await db.insert(posts).values({
      authorId: lucia.id,
      content:
        "Me encanta esta iniciativa de @camila_ux, ¡comparto para que más diseñadores se sumen a la conversación!",
      audience: "public",
      sharedPostId: p2.id,
      createdAt: new Date(now - 1000 * 60 * 60),
    });

    // Reactions
    await db
      .insert(reactions)
      .values([
        { userId: camila.id, targetType: "post", targetId: p1.id, type: "love" },
        { userId: mateo.id, targetType: "post", targetId: p1.id, type: "like" },
        { userId: sofia.id, targetType: "post", targetId: p1.id, type: "wow" },
        { userId: victor.id, targetType: "post", targetId: p2.id, type: "love" },
        { userId: lucia.id, targetType: "post", targetId: p2.id, type: "love" },
        { userId: victor.id, targetType: "post", targetId: p3.id, type: "wow" },
        { userId: camila.id, targetType: "post", targetId: p4.id, type: "like" },
      ])
      .onConflictDoNothing();

    // Comments & nested reply
    const [c1] = await db
      .insert(comments)
      .values({
        postId: p1.id,
        authorId: camila.id,
        content: "¡Brutal cómo quedó la interfaz en modo oscuro! Me encanta.",
      })
      .returning();

    await db.insert(comments).values({
      postId: p1.id,
      authorId: victor.id,
      parentId: c1.id,
      content: "¡Gracias @camila_ux! Gran parte de la paleta salió de tus sugerencias.",
    });

    await db.insert(comments).values({
      postId: p3.id,
      authorId: victor.id,
      content: "Espectacular luz, Mateo. ¿Qué lente usaste?",
    });

    // Saved post
    await db
      .insert(savedPosts)
      .values({ userId: victor.id, postId: p4.id })
      .onConflictDoNothing();

    // Notifications
    await db.insert(notifications).values([
      {
        recipientId: victor.id,
        actorId: diego.id,
        type: "friend_request",
        entityType: "user",
        entityId: diego.id,
        message: "Diego Torres te envió una solicitud de amistad",
      },
      {
        recipientId: victor.id,
        actorId: camila.id,
        type: "comment",
        entityType: "post",
        entityId: p1.id,
        message: "Camila Herrera comentó tu publicación",
      },
      {
        recipientId: victor.id,
        actorId: sofia.id,
        type: "mention",
        entityType: "post",
        entityId: p4.id,
        message: "Sofía Mendoza te mencionó en una publicación",
      },
    ]);
  }

  console.log("✅ Seed completed successfully!");
  console.log("   Demo accounts (password: Comuna2026!):");
  console.log("   - victor@comuna.dev (admin)");
  console.log("   - camila@comuna.dev (moderator)");
  console.log("   - mateo@comuna.dev, sofia@comuna.dev, diego@comuna.dev, lucia@comuna.dev (user)");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await getPool().end();
  });

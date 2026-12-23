# Comuna — Red Social Comunitaria (Clon de Facebook)

Aplicación web full-stack de red social comunitaria estilo Facebook construida con **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Drizzle ORM**, **PostgreSQL Serverless (Neon)** y desplegada en **Vercel** en capas 100% gratuitas.

## Funcionalidades principales
- **News Feed de 3 columnas (Responsive):** Compositor rápido con selector de privacidad (`Público`, `Solo amigos`, `Solo yo`), cuadrícula de hasta 4 imágenes, compartidos (*reposts*) de solo publicaciones públicas, pestañas (`Todo`, `Amigos`, `Grupos`) y paginación por cursor (`(created_at DESC, id DESC)`).
- **Reacciones y comentarios anidados:** 6 reacciones intercambiables (`like`, `love`, `haha`, `wow`, `sad`, `angry`) con selector flotante, comentarios con respuestas anidadas (1 nivel estilo Facebook), reacciones en comentarios y menciones `@usuario`.
- **Perfiles, amistades y bloqueo bidireccional:** Portada, avatar, biografía, ciudad, ocupación, solicitudes de amistad canónicas (previene duplicados `(A,B)` vs `(B,A)`), cálculo de amigos en común y bloqueo bidireccional.
- **Grupos, Guardados, Notificaciones y Buscador:** Comunidades públicas/privadas, marcadores de publicaciones, centro de notificaciones con *polling* ligero y buscador global.
- **Moderación y RBAC:** Roles `user`, `moderator` y `admin` con cola de reportes (`/moderation`) para descartar o ocultar contenido.
- **Multi-idioma (ES / EN) y Modo Claro / Oscuro:** Selector visible en la barra de navegación con persistencia local y respeto a `prefers-reduced-motion`.

## Seguridad (OWASP Top 10)
- **Control de acceso e IDOR:** Políticas estrictas de visibilidad (`canViewPost`, `canSharePost`, `canModifyContent`) aplicadas en servidor.
- **Carga segura de archivos:** Validación por *magic bytes* (solo JPEG, PNG y WebP), rechazo de SVG/HTML para evitar *Stored XSS*, límite de 5 MB, nombres UUID y eliminación de metadatos EXIF/GPS con `sharp`.
- **Cabeceras endurecidas:** CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` y HSTS.
- **Autenticación y anti-spam:** `bcryptjs` (costo 12), sesiones con hash SHA-256 en PostgreSQL, cookies `HttpOnly`/`SameSite=Lax`/`Secure` en producción y *rate limiting*.

## Cuentas de prueba (Seed)
Contraseña para todas: `Comuna2026!`
- **Admin:** `victor@comuna.dev`
- **Moderadora:** `camila@comuna.dev`
- **Usuarios:** `mateo@comuna.dev`, `sofia@comuna.dev`, `diego@comuna.dev`, `lucia@comuna.dev`

## Desarrollo local
```bash
cp .env.example .env.local
npm install
npm run db:push
npm run db:seed
npm run dev
```

## Pruebas
```bash
npm run type-check
npm run lint
npm test
npm run build
```

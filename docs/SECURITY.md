# Reglas de seguridad del código

Lista corta y obligatoria. La base de datos tiene sus propias reglas en [DATABASE.md](DATABASE.md).

## Aislamiento entre clubes

1. El club sale de la URL (`/c/[club]`) y se **verifica en la base de datos** (membresía activa). Nunca se acepta un `club_id` enviado por el navegador como prueba de nada.
2. Toda lectura y escritura pasa por Row Level Security usando el cliente del usuario (`src/core/db/server.ts`).
3. Cada Server Action vuelve a comprobar sesión, permiso y módulo, aunque la interfaz ya oculte el botón.

## Claves

| Variable | Dónde puede usarse |
| --- | --- |
| `NEXT_PUBLIC_*` | Cualquier sitio (acaban en el navegador; no son secretas) |
| `SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, `CRON_SECRET` | Solo en `src/core/env.server.ts` y lo que lo importe, siempre con `import "server-only"` |

- En cada push, el CI hace la build con un valor centinela como clave secreta y falla si ese valor aparece en el código del navegador (`.next/static`).
- `.env.local` nunca se sube a git (`.gitignore`). Solo `.env.example`, sin valores.

## Cliente con clave secreta (`src/core/db/admin.ts`)

Salta RLS. Solo para trabajo sin usuario (correos de invitación, webhooks, cron). Cada uso:

- indica el club sobre el que actúa y filtra por él;
- se revisa explícitamente en el pull request;
- deja rastro en la auditoría cuando cambia datos.

## Cabeceras

`next.config.ts` envía `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` y HSTS. La Content Security Policy completa llega en la fase 11.

## Dependencias

- Versiones exactas en `package.json`, publicadas al menos dos semanas antes de añadirse.
- Dependabot propone actualizaciones mensuales; se aceptan con el CI en verde.
- `npm audit --omit=dev` debe dar 0 vulnerabilidades (fase 3: 0).

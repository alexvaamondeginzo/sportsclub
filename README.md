# SportsClub

Plataforma SaaS multi-tenant para la gestión de clubes deportivos (pádel, tenis, bádminton…).

Estado: **fase 3 terminada** (proyecto configurado y desplegado en https://sportsclub-swart.vercel.app). Siguiente: fase 4, autenticación y multi-tenant.

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript estricto · Tailwind CSS 4 · shadcn/ui · Supabase (PostgreSQL, Auth, Storage, RLS) · Zod · Vitest · pgTAP · GitHub Actions · Vercel y Supabase en Irlanda (UE).

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor local en http://localhost:3000 |
| `npm run check` | Lint + tipos + pruebas unitarias |
| `npm run build` | Build de producción |
| `npm run test:db` | Migraciones + pruebas de base de datos (necesita PostgreSQL con pgTAP) |
| `npm run db:types` | Regenera los tipos de la base de datos (con el proyecto enlazado) |

## Estructura

```text
src/
  app/            páginas y rutas (Next.js)
  core/           env, clientes de base de datos, marca blanca, salud del sistema
  components/ui/  componentes shadcn/ui
  hooks/
supabase/
  migrations/     SQL versionado
  tests/          pruebas pgTAP
  test-harness/   sustituto de Supabase para ejecutar las pruebas fuera de él
tests/unit/       pruebas Vitest
docs/             DATABASE, SECURITY, SETUP
```

## Documentación

- [Puesta en marcha: GitHub, Supabase y Vercel](docs/SETUP.md)
- [Base de datos](docs/DATABASE.md)
- [Reglas de seguridad](docs/SECURITY.md)

Proyecto independiente: no comparte código en ejecución, base de datos ni usuarios con ninguna otra aplicación.

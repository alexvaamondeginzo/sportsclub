# MAGMA, gestión de clubes deportivos

(Antes «GNZ» y «SportsClub»; el código, el repositorio y los proyectos de Supabase/Vercel conservan el nombre interno `sportsclub`.)

Plataforma SaaS multi-tenant para la gestión de clubes deportivos de todos los deportes: equipo (partidos con convocatoria y estadísticas), raqueta (torneos y reservas) y marca (natación y atletismo, con marcas personales).

Estado: fases 1–12 terminadas; producción lista para activar con el primer club ([docs/LAUNCH.md](docs/LAUNCH.md)). Reorganización R1 hecha: los clubes ya no tienen web pública; cada club es una app privada con una sola barra superior por perfil. Marca MAGMA (logo vectorial animado en `src/components/brand`). **Volcano** (R6): asistente con IA en la barra de cada club, que responde con los datos que cada persona ya puede ver (agenda, partidos, lugar y tiempo, pagos, avisos…) y con conocimiento general de deporte y gestión de clubes. Desplegado en https://sportsclub-swart.vercel.app.

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · AI SDK 7 + Vercel AI Gateway (Volcano) · TypeScript estricto · Tailwind CSS 4 · shadcn/ui · Supabase (PostgreSQL, Auth, Storage, RLS) · Zod · Vitest · pgTAP · GitHub Actions · Vercel y Supabase en Irlanda (UE).

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor local en http://localhost:3000 |
| `npm run check` | Lint + tipos + pruebas unitarias |
| `npm run build` | Build de producción |
| `npm run test:db` | Migraciones + pruebas de base de datos (necesita PostgreSQL con pgTAP) |
| `npm run db:types` | Regenera los tipos de la base de datos desde las migraciones (PostgreSQL local) |
| `npm run test:e2e` | Pruebas de punta a punta con Playwright (necesita `supabase start` y una build) |

## Estructura

```text
src/
  app/            páginas y rutas (Next.js): (auth), clubs, invite, platform y club/[club]: la web de cada club, con (site) pública y (app) privada (mi-zona, entrenamientos, avisos, reservas, torneos, pagos, gestion/…). Direcciones en src/core/tenant/paths.ts
  core/           env, sesión, contexto del club y permisos, clientes de base de datos, marca blanca, errores
  modules/        un directorio por área: auth, account, platform, invitations, members, permissions, branding, players, groups, catalogs, site (cabecera, inicio y portada del club); registry.ts = menú
  components/ui/  componentes shadcn/ui
  hooks/
supabase/
  migrations/     SQL versionado
  seed-demo.sql   clubes de demostración inventados (solo desarrollo)
  tests/          pruebas pgTAP
  test-harness/   sustituto de Supabase para ejecutar las pruebas fuera de él
tests/unit/       pruebas Vitest
tests/e2e/        pruebas Playwright (CI, contra Supabase local)
docs/             DATABASE, SECURITY, SETUP, DESIGN
```

## Documentación

- [Puesta en marcha: GitHub, Supabase y Vercel](docs/SETUP.md)
- [Base de datos](docs/DATABASE.md)
- [Reglas de seguridad](docs/SECURITY.md)
- [Sistema de diseño](docs/DESIGN.md)

Proyecto independiente: no comparte código en ejecución, base de datos ni usuarios con ninguna otra aplicación.




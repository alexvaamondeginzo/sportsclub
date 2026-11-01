# SportsClub

Plataforma SaaS multi-tenant para la gestión de clubes deportivos (pádel, tenis, bádminton…).

Estado: **fase 2 (base de datos) terminada y pendiente de revisión.** Aún no hay aplicación web; llega en la fase 3.

- Arquitectura: documento "SportsClub SaaS — Arquitectura (Fase 1)".
- Base de datos: [`docs/DATABASE.md`](docs/DATABASE.md).
- Migraciones: `supabase/migrations/`.
- Pruebas: `supabase/tests/` · se ejecutan con `scripts/test-db.sh`.

Proyecto independiente: no comparte código en ejecución, base de datos ni usuarios con ninguna otra aplicación.

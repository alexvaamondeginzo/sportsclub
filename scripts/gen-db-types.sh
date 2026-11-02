#!/usr/bin/env bash
# Regenerates src/core/db/database.types.ts from the migrations, using a
# throwaway local database (same one the pgTAP suite builds). No access
# to the real Supabase project is needed.
#
#   PGHOST / PGPORT / PGUSER as for scripts/test-db.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB=sportsclub_types
TEST_DB=$DB bash "$ROOT/scripts/test-db.sh" "$ROOT/supabase/tests/001_schema_guards.test.sql" >/dev/null
HOST="${PGHOST_TCP:-localhost}"
npx --no-install supabase gen types typescript \
  --db-url "postgresql://${PGUSER:-postgres}@${HOST}:${PGPORT:-5432}/${DB}?sslmode=disable" \
  --schema public 2>/dev/null > "$ROOT/src/core/db/database.types.ts"
npx --yes prettier@3.6.2 --log-level warn --write "$ROOT/src/core/db/database.types.ts"
echo "src/core/db/database.types.ts regenerated"

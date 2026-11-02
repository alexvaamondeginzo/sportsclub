#!/usr/bin/env bash
# Builds a throwaway database from scratch and runs the pgTAP suite.
#
#   PGHOST / PGPORT / PGUSER point at a local PostgreSQL 15+ with pgTAP.
#   With the Supabase CLI (Docker) the equivalent is `supabase test db`.
#
# Usage: scripts/test-db.sh [test-file ...]
#   AUTO_EXPOSE=1 simulates a project with "Automatically expose new tables" ON.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB="${TEST_DB:-sportsclub_test}"
PSQL=(psql -v ON_ERROR_STOP=1 -q -X)

dropdb --if-exists "$DB"
createdb "$DB"

"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/test-harness/00_supabase_stub.sql" >/dev/null
if [ "${AUTO_EXPOSE:-0}" = "1" ]; then
  echo "· simulating 'Automatically expose new tables' = ON"
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/test-harness/05_auto_expose.sql" >/dev/null
fi

for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "· applying $(basename "$f")"
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null
done

"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/test-harness/10_test_helpers.sql" >/dev/null

if [ "$#" -gt 0 ]; then
  TESTS=("$@")
else
  TESTS=("$ROOT"/supabase/tests/*.test.sql)
fi

pg_prove -d "$DB" --ext .sql "${TESTS[@]}"

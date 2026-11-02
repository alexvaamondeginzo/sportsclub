-- Optional: reproduces a Supabase project created with "Automatically
-- expose new tables" ON (default privileges for the API roles). The
-- suite must pass both with and without it (scripts/test-db.sh,
-- AUTO_EXPOSE=1).
alter default privileges in schema public grant all on tables    to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

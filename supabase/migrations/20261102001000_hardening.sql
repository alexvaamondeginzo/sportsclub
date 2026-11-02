-- =====================================================================
-- 1000 · Hardening: privileges and invariants applied to everything
-- above. Keep this migration last; future migrations must repeat the
-- relevant parts for the tables they add (the schema tests enforce it).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Explicit table privileges. The Supabase project is created with
--    "Automatically expose new tables" OFF, so nothing is reachable
--    through the API unless granted here. Signed-in users get table
--    access, and Row Level Security decides which rows. Works the same
--    if the setting is ON (the anon revokes below cover that case).
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------
-- 2. The anonymous role gets nothing, even if a project exposes new
--    tables by default.
-- ---------------------------------------------------------------------
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

-- RPCs callable by signed-in users (each checks its own authorization).
grant execute on function public.create_club(text, text, text, text, text)               to authenticated;
grant execute on function public.set_club_status(uuid, public.club_status)               to authenticated;
grant execute on function public.set_club_module(uuid, text, boolean)                    to authenticated;
grant execute on function public.create_invitation(uuid, text, text, uuid[])             to authenticated;
grant execute on function public.accept_invitation(text)                                 to authenticated;
grant execute on function public.club_staff(uuid)                                        to authenticated;
grant execute on function public.generate_sessions(uuid, date, date)                     to authenticated;
grant execute on function public.generate_monthly_charges(uuid, date, integer)           to authenticated;
grant execute on function public.post_announcement(uuid, text, text, jsonb)              to authenticated;

-- The server (secret key) can call every RPC.
grant execute on all functions in schema public to service_role;

-- Helpers used inside policies must be executable by the querying role.
revoke execute on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3. Column-level update rights where a row mixes user-editable and
--    protected fields.
-- ---------------------------------------------------------------------
revoke update on public.clubs         from authenticated;
revoke update on public.club_branding from authenticated;
revoke update on public.club_members  from authenticated;
revoke update on public.invitations   from authenticated;
revoke update on public.profiles      from authenticated;
revoke update on public.consents      from authenticated;
revoke update on public.audit_log     from authenticated;
revoke insert, delete, truncate on public.audit_log from authenticated;

grant update (name, sports, timezone) on public.clubs to authenticated;              -- not slug, not status
grant update (display_name, legal_name, logo_path, cover_path, primary_color, secondary_color,
              contact_email, contact_phone, address, website) on public.club_branding to authenticated;  -- not custom_domain
grant update (role, status) on public.club_members to authenticated;                 -- never club_id/user_id
grant update (revoked_at) on public.invitations to authenticated;
grant update (full_name, phone, avatar_path, locale) on public.profiles to authenticated;
grant update (revoked_at) on public.consents to authenticated;                       -- a consent is only ever revoked

-- ---------------------------------------------------------------------
-- 4. No row ever moves to another club: attach prevent_club_change to
--    every base table in `public` that has a club_id column.
-- ---------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select c.table_name
      from information_schema.columns c
      join information_schema.tables t
        on t.table_schema = c.table_schema and t.table_name = c.table_name
     where c.table_schema = 'public'
       and c.column_name = 'club_id'
       and t.table_type = 'BASE TABLE'
       and c.table_name <> 'audit_log'
  loop
    execute format(
      'create trigger %I before update of club_id on public.%I for each row execute function private.prevent_club_change()',
      r.table_name || '_prevent_club_change', r.table_name
    );
  end loop;
end;
$$;

-- =====================================================================
-- 0100 · Foundation
-- Extensions, the private schema for access-control helpers and small
-- shared utilities. Nothing tenant-specific lives here.
-- =====================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- `private` holds security-definer helpers used by RLS policies. It is
-- not exposed through the Supabase Data API (only `public` is), so these
-- functions cannot be called directly over HTTP.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Generic `updated_at` maintenance.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Rows never move between clubs. Attached to every tenant table in 1000.
create or replace function private.prevent_club_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.club_id is distinct from old.club_id then
    raise exception 'club_id cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;

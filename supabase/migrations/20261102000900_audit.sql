-- =====================================================================
-- 0900 · Audit log
-- Who changed what and when, on sensitive tables. Two modes:
--   'full' · stores old and new values (memberships, modules, money…)
--   'keys' · stores only the names of the changed fields (personal data,
--            so the log does not become a second copy of it)
-- Secrets (token_hash) are never stored. Nobody can edit or delete rows.
-- club_id has no foreign key on purpose: the log must survive the rows
-- it describes.
-- =====================================================================

create table public.audit_log (
  id             bigint generated always as identity primary key,
  club_id        uuid,
  actor_id       uuid,
  action         text not null check (action in ('insert', 'update', 'delete')),
  table_name     text not null,
  record_id      text,
  changed_fields text[],
  old_data       jsonb,
  new_data       jsonb,
  occurred_at    timestamptz not null default now()
);

create index audit_log_club_idx on public.audit_log (club_id, occurred_at desc);

create or replace function private.audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mode    text := coalesce(tg_argv[0], 'full');
  v_old     jsonb;
  v_new     jsonb;
  v_row     jsonb;
  v_changed text[];
begin
  if tg_op <> 'INSERT' then v_old := to_jsonb(old) - 'token_hash'; end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new) - 'token_hash'; end if;
  v_row := coalesce(v_new, v_old);

  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into v_changed
      from jsonb_object_keys(v_new) as k
     where v_new -> k is distinct from v_old -> k
       and k not in ('updated_at');
    if v_changed is null then
      return null;  -- nothing meaningful changed
    end if;
  end if;

  if v_mode = 'keys' then
    v_old := null;
    v_new := null;
  end if;

  insert into public.audit_log (club_id, actor_id, action, table_name, record_id, changed_fields, old_data, new_data)
  values (
    case when tg_table_name = 'clubs' then (v_row ->> 'id')::uuid else (v_row ->> 'club_id')::uuid end,
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    coalesce(v_row ->> 'id',
             nullif(concat_ws(':', v_row ->> 'player_id', v_row ->> 'user_id', v_row ->> 'module_key'), ''),
             v_row ->> 'club_id'),
    v_changed,
    v_old,
    v_new
  );
  return null;
end;
$$;

create trigger audit_clubs              after insert or update or delete on public.clubs              for each row execute function private.audit('full');
create trigger audit_club_branding      after insert or update or delete on public.club_branding      for each row execute function private.audit('full');
create trigger audit_club_subscriptions after insert or update or delete on public.club_subscriptions for each row execute function private.audit('full');
create trigger audit_club_modules       after insert or update or delete on public.club_modules       for each row execute function private.audit('full');
create trigger audit_club_members       after insert or update or delete on public.club_members       for each row execute function private.audit('full');
create trigger audit_invitations        after insert or update or delete on public.invitations        for each row execute function private.audit('keys');
create trigger audit_players            after insert or update or delete on public.players            for each row execute function private.audit('keys');
create trigger audit_player_guardians   after insert or update or delete on public.player_guardians   for each row execute function private.audit('full');
create trigger audit_consents           after insert or update or delete on public.consents           for each row execute function private.audit('full');
create trigger audit_fee_plans          after insert or update or delete on public.fee_plans          for each row execute function private.audit('full');
create trigger audit_charges            after insert or update or delete on public.charges            for each row execute function private.audit('full');
create trigger audit_payments           after insert or update or delete on public.payments           for each row execute function private.audit('full');

alter table public.audit_log enable row level security;

-- Read-only. Club admins (audit.read) see their club's log. Platform
-- admins see only platform-level entries (club, plan, modules,
-- branding), never members, players or money. No insert/update/delete
-- policies: only the trigger above (SECURITY DEFINER) writes.
create policy "audit_log: auditors read" on public.audit_log
  for select to authenticated
  using (
    (club_id is not null and private.has_permission(club_id, 'audit.read'))
    or ((select private.is_platform_admin())
        and table_name in ('clubs', 'club_subscriptions', 'club_modules', 'club_branding'))
  );

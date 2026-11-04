-- =====================================================================
-- 1300 · Phase 6: player CRM
--
-- Tables and access rules for players, guardians, consents and groups
-- exist since 0500. This migration adds what the screens need:
--   * family invitations created from a player record, carrying the
--     guardian's relationship and options, by anyone with players.write
--   * consents recorded in the app (by the family) or from a paper form
--     (by staff), at most one active consent per kind and player
--   * read models: a player's family, and the club's staff for groups
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Invitations carry the guardian link details
-- ---------------------------------------------------------------------
alter table public.invitations
  add column guardian_relationship public.guardian_relationship,
  add column guardian_can_manage   boolean,
  add column guardian_receives_comms boolean;

-- Staff who manage players (players.write) can see, renew and cancel the
-- family invitations of their club, not staff invitations.
create policy "invitations: player managers read family invitations" on public.invitations
  for select to authenticated
  using (role in ('guardian', 'player') and private.has_permission(club_id, 'players.write'));
create policy "invitations: player managers revoke family invitations" on public.invitations
  for update to authenticated
  using (role in ('guardian', 'player') and accepted_at is null and private.has_permission(club_id, 'players.write'))
  with check (role in ('guardian', 'player') and private.has_permission(club_id, 'players.write'));

-- Invites a guardian (or the adult player) for one player record.
create or replace function public.invite_family(
  p_club           uuid,
  p_player         uuid,
  p_email          text,
  p_role           text,
  p_relationship   public.guardian_relationship default 'legal_guardian',
  p_can_manage     boolean default true,
  p_receives_comms boolean default true
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email  text := lower(trim(p_email));
  v_player public.players;
  v_token  text;
begin
  if not (private.has_module(p_club, 'players') and private.has_permission(p_club, 'players.write')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_role not in ('guardian', 'player') then
    raise exception 'only guardian and player invitations link players' using errcode = '22023';
  end if;
  select * into v_player from public.players where id = p_player and club_id = p_club;
  if not found then
    raise exception 'some players do not belong to this club' using errcode = '22023';
  end if;
  if p_role = 'player' and v_player.user_id is not null then
    raise exception 'this player already has an account' using errcode = '22023';
  end if;

  -- A new link replaces any pending one for the same person and player.
  update public.invitations
     set revoked_at = now()
   where club_id = p_club and email = v_email and role = p_role
     and p_player = any (player_ids) and accepted_at is null and revoked_at is null;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.invitations (club_id, email, role, player_ids, token_hash, invited_by,
                                  guardian_relationship, guardian_can_manage, guardian_receives_comms)
  values (p_club, v_email, p_role, array[p_player],
          encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid(),
          case when p_role = 'guardian' then p_relationship end,
          case when p_role = 'guardian' then p_can_manage end,
          case when p_role = 'guardian' then p_receives_comms end);
  return v_token;
end;
$$;

-- Family invitations can also be renewed by player managers.
create or replace function public.regenerate_invitation(p_invitation uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv   public.invitations;
  v_token text;
begin
  select * into v_inv from public.invitations where id = p_invitation;
  if not found
     or not (private.has_permission(v_inv.club_id, 'members.manage')
             or (v_inv.role in ('guardian', 'player') and private.has_permission(v_inv.club_id, 'players.write'))) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if v_inv.accepted_at is not null then
    raise exception 'this invitation has already been used' using errcode = '22023';
  end if;

  update public.invitations set revoked_at = now() where id = v_inv.id and revoked_at is null;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.invitations (club_id, email, role, player_ids, token_hash, invited_by,
                                  guardian_relationship, guardian_can_manage, guardian_receives_comms)
  values (v_inv.club_id, v_inv.email, v_inv.role, v_inv.player_ids,
          encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid(),
          v_inv.guardian_relationship, v_inv.guardian_can_manage, v_inv.guardian_receives_comms);
  return v_token;
end;
$$;

-- Accepting a guardian invitation applies its relationship and options.
create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_inv   public.invitations;
  v_email text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select * into v_inv
    from public.invitations
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
   for update;

  if not found or v_inv.accepted_at is not null or v_inv.revoked_at is not null or v_inv.expires_at <= now() then
    raise exception 'invalid or expired invitation' using errcode = '22023';
  end if;

  select lower(u.email) into v_email
    from auth.users u
   where u.id = v_uid and u.email_confirmed_at is not null;
  if v_email is null then
    raise exception 'confirm your email before accepting an invitation' using errcode = '42501';
  end if;
  if v_email is distinct from v_inv.email then
    raise exception 'this invitation was sent to a different email' using errcode = '42501';
  end if;

  insert into public.club_members (club_id, user_id, role, status)
  values (v_inv.club_id, v_uid, v_inv.role, 'active')
  on conflict (club_id, user_id, role) do update set status = 'active';

  if v_inv.role = 'guardian' then
    insert into public.player_guardians (club_id, player_id, user_id, relationship, can_manage, receives_comms)
    select v_inv.club_id, p.id, v_uid,
           coalesce(v_inv.guardian_relationship, 'legal_guardian'),
           coalesce(v_inv.guardian_can_manage, true),
           coalesce(v_inv.guardian_receives_comms, true)
      from unnest(v_inv.player_ids) as x(pid)
      join public.players p on p.id = x.pid and p.club_id = v_inv.club_id
    on conflict (player_id, user_id) do update
       set relationship = excluded.relationship,
           can_manage = excluded.can_manage,
           receives_comms = excluded.receives_comms;
  elsif v_inv.role = 'player' and cardinality(v_inv.player_ids) = 1 then
    update public.players
       set user_id = v_uid
     where id = v_inv.player_ids[1] and club_id = v_inv.club_id and user_id is null;
  end if;

  update public.invitations set accepted_at = now(), accepted_by = v_uid where id = v_inv.id;

  return v_inv.club_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Consents: in the app or from a paper form
-- ---------------------------------------------------------------------
create type public.consent_method as enum ('app', 'paper');

alter table public.consents add column method public.consent_method not null default 'app';

-- One active consent per kind and player; revoking and granting again
-- leaves the history in place.
create unique index consents_one_active_idx on public.consents (player_id, kind) where revoked_at is null;

drop policy "consents: grant" on public.consents;
create policy "consents: grant" on public.consents
  for insert to authenticated
  with check (
    private.has_module(club_id, 'players')
    and granted_by = (select auth.uid())
    and revoked_at is null
    and (
      -- the family accepts in the app
      (method = 'app' and private.is_family_of(player_id, true))
      -- staff record a signed paper form
      or (method = 'paper' and private.has_permission(club_id, 'players.write'))
    )
  );

-- ---------------------------------------------------------------------
-- 3. Read models
-- ---------------------------------------------------------------------

-- A player's family: linked guardians (with names and emails) and, for
-- player managers, pending family invitations. Staff in scope see all
-- guardians; a guardian sees only their own link (no other guardian's
-- contact details, e.g. separated parents).
create or replace function public.player_family(p_club uuid, p_player uuid)
returns table (
  kind          text,      -- 'guardian' | 'account' | 'invitation'
  user_id       uuid,
  invitation_id uuid,
  full_name     text,
  email         text,
  phone         text,
  role          text,
  relationship  public.guardian_relationship,
  can_manage    boolean,
  receives_comms boolean,
  expires_at    timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_module(p_club, 'players') and private.can_see_player(p_club, p_player)) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  return query
  select 'guardian', pg.user_id, null::uuid, pr.full_name, u.email::text, pr.phone, 'guardian',
         pg.relationship, pg.can_manage, pg.receives_comms, null::timestamptz
    from public.player_guardians pg
    join public.profiles pr on pr.id = pg.user_id
    join auth.users u on u.id = pg.user_id
   where pg.club_id = p_club and pg.player_id = p_player
     -- families see only themselves, not the other guardians' contacts
     and (pg.user_id = auth.uid()
          or private.has_permission(p_club, 'players.read.all')
          or private.has_permission(p_club, 'players.read.assigned'))
  union all
  select 'account', p.user_id, null, pr.full_name, u.email::text, pr.phone, 'player',
         null, null, null, null
    from public.players p
    join public.profiles pr on pr.id = p.user_id
    join auth.users u on u.id = p.user_id
   where p.club_id = p_club and p.id = p_player
  union all
  select 'invitation', null, i.id, null, i.email, null, i.role,
         i.guardian_relationship, i.guardian_can_manage, i.guardian_receives_comms, i.expires_at
    from public.invitations i
   where private.has_permission(p_club, 'players.write')
     and i.club_id = p_club and p_player = any (i.player_ids)
     and i.accepted_at is null and i.revoked_at is null and i.expires_at > now();
end;
$$;

-- Staff of the club with their member ids (to assign coaches to groups).
create or replace function public.club_staff_members(p_club uuid)
returns table (member_id uuid, user_id uuid, full_name text, email text, role text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_club, 'groups.manage') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
  select m.id, m.user_id, p.full_name, u.email::text, m.role
    from public.club_members m
    join public.profiles p on p.id = m.user_id
    join auth.users u on u.id = m.user_id
    join public.roles r on r.key = m.role
   where m.club_id = p_club and m.status = 'active' and r.is_staff
   order by p.full_name, r.sort;
end;
$$;

-- Players I can see, with their groups, for the list screen (one query).
create or replace function public.club_player_list(p_club uuid)
returns table (
  id          uuid,
  first_name  text,
  last_name   text,
  birth_date  date,
  status      public.player_status,
  category_id uuid,
  level_id    uuid,
  group_ids   uuid[],
  has_account boolean,
  guardians   integer,
  joined_on   date
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.first_name, p.last_name, p.birth_date, p.status, p.category_id, p.level_id,
         coalesce((select array_agg(gp.group_id) from public.group_players gp where gp.player_id = p.id), '{}'),
         p.user_id is not null,
         (select count(*)::integer from public.player_guardians pg where pg.player_id = p.id),
         p.joined_on
    from public.players p
   where p.club_id = p_club
   order by p.last_name, p.first_name;
$$;

-- ---------------------------------------------------------------------
-- 4. Grants
-- ---------------------------------------------------------------------
revoke execute on function public.invite_family(uuid, uuid, text, text, public.guardian_relationship, boolean, boolean) from public, anon;
revoke execute on function public.player_family(uuid, uuid)       from public, anon;
revoke execute on function public.club_staff_members(uuid)        from public, anon;
revoke execute on function public.club_player_list(uuid)          from public, anon;
revoke execute on function public.regenerate_invitation(uuid)     from public, anon;
revoke execute on function public.accept_invitation(text)         from public, anon;

grant execute on function public.invite_family(uuid, uuid, text, text, public.guardian_relationship, boolean, boolean) to authenticated, service_role;
grant execute on function public.player_family(uuid, uuid)       to authenticated, service_role;
grant execute on function public.club_staff_members(uuid)        to authenticated, service_role;
grant execute on function public.club_player_list(uuid)          to authenticated, service_role;
grant execute on function public.regenerate_invitation(uuid)     to authenticated, service_role;
grant execute on function public.accept_invitation(text)         to authenticated, service_role;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;

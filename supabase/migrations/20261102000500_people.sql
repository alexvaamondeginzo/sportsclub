-- =====================================================================
-- 0500 · People: players, guardians, consents, coaches and groups
-- (modules A "players" and B "coaches")
--
-- A player is a sports record, not a login. Most players are minors
-- without an account, managed by one or more guardians. An adult player
-- may link their own account (players.user_id).
-- =====================================================================

create type public.player_status as enum ('active', 'inactive', 'left');
create type public.guardian_relationship as enum ('mother', 'father', 'legal_guardian', 'other');
create type public.consent_kind as enum ('data_processing', 'image_rights', 'communications');

-- ---------------------------------------------------------------------
-- players
-- Deliberately no free-text notes and no health fields (GDPR art. 9).
-- ---------------------------------------------------------------------
create table public.players (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references public.clubs (id) on delete cascade,
  first_name    text not null check (char_length(first_name) between 1 and 80),
  last_name     text not null check (char_length(last_name) between 1 and 120),
  birth_date    date check (birth_date > date '1900-01-01'),
  user_id       uuid references public.profiles (id) on delete set null,
  contact_email text check (contact_email is null or contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone text check (contact_phone is null or char_length(contact_phone) <= 32),
  category_id   uuid,
  level_id      uuid,
  status        public.player_status not null default 'active',
  joined_on     date not null default current_date,
  left_on       date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (left_on is null or left_on >= joined_on),
  foreign key (club_id, category_id) references public.categories (club_id, id),
  foreign key (club_id, level_id) references public.levels (club_id, id),
  unique (club_id, id)
);

create index players_club_idx on public.players (club_id, last_name, first_name);
create unique index players_one_record_per_account_idx on public.players (club_id, user_id) where user_id is not null;

create trigger players_set_updated_at before update on public.players
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- player_guardians · N guardians per player, each with own permissions
-- ---------------------------------------------------------------------
create table public.player_guardians (
  club_id        uuid not null,
  player_id      uuid not null,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  relationship   public.guardian_relationship not null default 'legal_guardian',
  can_manage     boolean not null default true,   -- answer RSVPs, sign consents
  receives_comms boolean not null default true,
  created_at     timestamptz not null default now(),
  primary key (player_id, user_id),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);

create index player_guardians_user_idx on public.player_guardians (user_id);

-- ---------------------------------------------------------------------
-- consents · versioned, revocable (needed for minors under 14, LOPDGDD art. 7)
-- ---------------------------------------------------------------------
create table public.consents (
  id               uuid primary key default gen_random_uuid(),
  club_id          uuid not null,
  player_id        uuid not null,
  kind             public.consent_kind not null,
  document_version text not null check (char_length(document_version) between 1 and 40),
  granted_by       uuid references public.profiles (id) on delete set null,
  granted_at       timestamptz not null default now(),
  revoked_at       timestamptz,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  check (revoked_at is null or revoked_at >= granted_at)
);

create index consents_player_idx on public.consents (player_id, kind);

-- ---------------------------------------------------------------------
-- coach_profiles · extra data for staff members
-- ---------------------------------------------------------------------
create table public.coach_profiles (
  club_id     uuid not null,
  member_id   uuid primary key,
  bio         text check (bio is null or char_length(bio) <= 1000),
  specialties text[] not null default '{}',
  updated_at  timestamptz not null default now(),
  foreign key (club_id, member_id) references public.club_members (club_id, id) on delete cascade
);

create trigger coach_profiles_set_updated_at before update on public.coach_profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- groups · where and with whom a player trains
-- ---------------------------------------------------------------------
create table public.groups (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  category_id uuid,
  season_id   uuid,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  foreign key (club_id, category_id) references public.categories (club_id, id),
  foreign key (club_id, season_id) references public.seasons (club_id, id),
  unique (club_id, id)
);

create index groups_club_idx on public.groups (club_id) where active;

create table public.group_players (
  club_id   uuid not null,
  group_id  uuid not null,
  player_id uuid not null,
  joined_on date not null default current_date,
  primary key (group_id, player_id),
  foreign key (club_id, group_id) references public.groups (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);

create index group_players_player_idx on public.group_players (player_id);

create table public.group_coaches (
  club_id   uuid not null,
  group_id  uuid not null,
  member_id uuid not null,
  is_lead   boolean not null default false,
  primary key (group_id, member_id),
  foreign key (club_id, group_id) references public.groups (club_id, id) on delete cascade,
  foreign key (club_id, member_id) references public.club_members (club_id, id) on delete cascade
);

create index group_coaches_member_idx on public.group_coaches (member_id);

-- ---------------------------------------------------------------------
-- coach_hours · hours worked by staff (Auria's monitor_attendance).
-- session_id gets its foreign key in 0600.
-- ---------------------------------------------------------------------
create table public.coach_hours (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null,
  member_id  uuid not null,
  session_id uuid,
  worked_on  date not null,
  minutes    integer not null check (minutes between 1 and 1440),
  notes      text check (notes is null or char_length(notes) <= 280),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (club_id, member_id) references public.club_members (club_id, id) on delete cascade,
  unique (club_id, id)
);

create index coach_hours_member_idx on public.coach_hours (member_id, worked_on);

-- ---------------------------------------------------------------------
-- Integrity: links must point at members with the right role.
-- ---------------------------------------------------------------------
create or replace function private.enforce_guardian_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.club_members m
     where m.club_id = new.club_id and m.user_id = new.user_id and m.role = 'guardian'
  ) then
    raise exception 'user is not a guardian member of this club' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger player_guardians_enforce_member before insert or update on public.player_guardians
  for each row execute function private.enforce_guardian_member();

create or replace function private.enforce_player_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is not null and not exists (
    select 1 from public.club_members m
     where m.club_id = new.club_id and m.user_id = new.user_id and m.role = 'player'
  ) then
    raise exception 'linked account is not a player member of this club' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger players_enforce_account before insert or update of user_id on public.players
  for each row execute function private.enforce_player_account();

create or replace function private.enforce_staff_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.club_members m
     where m.id = new.member_id and m.role in ('admin', 'coach', 'assistant')
  ) then
    raise exception 'member is not staff' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger group_coaches_enforce_staff before insert or update on public.group_coaches
  for each row execute function private.enforce_staff_member();
create trigger coach_profiles_enforce_staff before insert or update on public.coach_profiles
  for each row execute function private.enforce_staff_member();
create trigger coach_hours_enforce_staff before insert or update on public.coach_hours
  for each row execute function private.enforce_staff_member();

-- =====================================================================
-- Scope helpers
-- =====================================================================

-- The caller is an active guardian of this player (in an active club).
create or replace function private.is_guardian_of(p_player uuid, p_manage_only boolean default false)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.player_guardians pg
      join public.club_members m
        on m.club_id = pg.club_id and m.user_id = pg.user_id and m.role = 'guardian' and m.status = 'active'
      join public.clubs c on c.id = pg.club_id and c.status in ('trial', 'active')
     where pg.player_id = p_player
       and pg.user_id = auth.uid()
       and (not p_manage_only or pg.can_manage)
  );
$$;

-- The caller is this (adult) player.
create or replace function private.is_self_player(p_player uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.players p
      join public.club_members m
        on m.club_id = p.club_id and m.user_id = p.user_id and m.role = 'player' and m.status = 'active'
      join public.clubs c on c.id = p.club_id and c.status in ('trial', 'active')
     where p.id = p_player
       and p.user_id = auth.uid()
  );
$$;

create or replace function private.is_family_of(p_player uuid, p_manage_only boolean default false)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_guardian_of(p_player, p_manage_only) or private.is_self_player(p_player);
$$;

-- The caller coaches/assists this group.
create or replace function private.coaches_group(p_club uuid, p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.group_coaches gc
      join public.club_members m on m.id = gc.member_id and m.status = 'active'
      join public.clubs c on c.id = gc.club_id and c.status in ('trial', 'active')
     where gc.club_id = p_club
       and gc.group_id = p_group
       and m.user_id = auth.uid()
  );
$$;

-- The caller coaches/assists a group this player belongs to.
create or replace function private.coaches_player(p_club uuid, p_player uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.group_players gp
      join public.group_coaches gc on gc.group_id = gp.group_id
      join public.club_members m on m.id = gc.member_id and m.status = 'active'
      join public.clubs c on c.id = gp.club_id and c.status in ('trial', 'active')
     where gp.club_id = p_club
       and gp.player_id = p_player
       and m.user_id = auth.uid()
  );
$$;

-- Can the caller see this player at all?
create or replace function private.can_see_player(p_club uuid, p_player uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission(p_club, 'players.read.all')
      or (private.has_permission(p_club, 'players.read.assigned') and private.coaches_player(p_club, p_player))
      or private.is_family_of(p_player);
$$;

-- Can the caller see this group's schedule and sessions?
create or replace function private.can_see_group(p_club uuid, p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission(p_club, 'players.read.all')
      or private.has_permission(p_club, 'training.manage.all')
      or private.coaches_group(p_club, p_group)
      or exists (
        select 1 from public.group_players gp
         where gp.club_id = p_club and gp.group_id = p_group and private.is_family_of(gp.player_id)
      );
$$;

-- Is the caller one of these staff member rows?
create or replace function private.is_own_member(p_member uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.club_members m
     where m.id = p_member and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

-- Who may see a profile (name, phone)?
--   · yourself
--   · club managers, for members of their club
--   · any member, for the staff of their club
--   · staff, for guardians/adult players of the players they coach
create or replace function private.can_see_profile(p_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_profile = auth.uid()
      or exists (
        select 1 from public.club_members t
         where t.user_id = p_profile
           and (
             private.has_permission(t.club_id, 'members.manage')
             or (t.role in ('admin', 'coach', 'assistant') and t.status = 'active' and private.is_member(t.club_id))
           )
      )
      or exists (
        select 1 from public.player_guardians pg
         where pg.user_id = p_profile and private.coaches_player(pg.club_id, pg.player_id)
      )
      or exists (
        select 1 from public.players p
         where p.user_id = p_profile and private.coaches_player(p.club_id, p.id)
      );
$$;

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.players          enable row level security;
alter table public.player_guardians enable row level security;
alter table public.consents         enable row level security;
alter table public.coach_profiles   enable row level security;
alter table public.groups           enable row level security;
alter table public.group_players    enable row level security;
alter table public.group_coaches    enable row level security;
alter table public.coach_hours      enable row level security;

-- profiles (table from 0200)
create policy "profiles: read when allowed" on public.profiles
  for select to authenticated using (private.can_see_profile(id));
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- players · read by scope; only managers write (families request changes).
create policy "players: read by scope" on public.players
  for select to authenticated
  using (private.has_module(club_id, 'players') and private.can_see_player(club_id, id));
create policy "players: managers insert" on public.players
  for insert to authenticated
  with check (private.has_module(club_id, 'players') and private.has_permission(club_id, 'players.write'));
create policy "players: managers update" on public.players
  for update to authenticated
  using (private.has_module(club_id, 'players') and private.has_permission(club_id, 'players.write'))
  with check (private.has_module(club_id, 'players') and private.has_permission(club_id, 'players.write'));
create policy "players: managers delete" on public.players
  for delete to authenticated
  using (private.has_module(club_id, 'players') and private.has_permission(club_id, 'players.write'));

-- guardians · visible to whoever can see the player (staff need contacts).
create policy "player_guardians: read by scope" on public.player_guardians
  for select to authenticated
  using (private.has_module(club_id, 'players') and private.can_see_player(club_id, player_id));
create policy "player_guardians: managers write" on public.player_guardians
  for all to authenticated
  using (private.has_module(club_id, 'players') and private.has_permission(club_id, 'players.write'))
  with check (private.has_module(club_id, 'players') and private.has_permission(club_id, 'players.write'));

-- consents · granted/revoked by a managing guardian, the adult player
-- themselves, or a manager recording a paper form.
create policy "consents: read by scope" on public.consents
  for select to authenticated
  using (private.has_module(club_id, 'players') and private.can_see_player(club_id, player_id));
create policy "consents: grant" on public.consents
  for insert to authenticated
  with check (
    private.has_module(club_id, 'players')
    and granted_by = (select auth.uid())
    and revoked_at is null
    and (private.is_family_of(player_id, true) or private.has_permission(club_id, 'players.write'))
  );
create policy "consents: revoke" on public.consents
  for update to authenticated
  using (private.has_module(club_id, 'players')
         and (private.is_family_of(player_id, true) or private.has_permission(club_id, 'players.write')))
  with check (private.has_module(club_id, 'players')
              and (private.is_family_of(player_id, true) or private.has_permission(club_id, 'players.write')));

-- coach profiles · members read; the coach edits their own; managers all.
create policy "coach_profiles: members read" on public.coach_profiles
  for select to authenticated
  using (private.has_module(club_id, 'coaches') and private.is_member(club_id));
create policy "coach_profiles: own or managers write" on public.coach_profiles
  for all to authenticated
  using (private.has_module(club_id, 'coaches')
         and (private.is_own_member(member_id) or private.has_permission(club_id, 'coaches.manage')))
  with check (private.has_module(club_id, 'coaches')
              and (private.is_own_member(member_id) or private.has_permission(club_id, 'coaches.manage')));

-- groups · names are visible to members; managers create and edit.
create policy "groups: members read" on public.groups
  for select to authenticated
  using (private.has_module(club_id, 'players') and private.is_member(club_id));
create policy "groups: managers write" on public.groups
  for all to authenticated
  using (private.has_module(club_id, 'players') and private.has_permission(club_id, 'groups.manage'))
  with check (private.has_module(club_id, 'players') and private.has_permission(club_id, 'groups.manage'));

-- group rosters · managers, the group's coaches, and the player's family.
create policy "group_players: read by scope" on public.group_players
  for select to authenticated
  using (
    private.has_module(club_id, 'players')
    and (
      private.has_permission(club_id, 'players.read.all')
      or private.coaches_group(club_id, group_id)
      or private.is_family_of(player_id)
    )
  );
create policy "group_players: managers or assigned coaches write" on public.group_players
  for all to authenticated
  using (
    private.has_module(club_id, 'players')
    and (
      private.has_permission(club_id, 'groups.manage')
      or (private.has_permission(club_id, 'groups.roster.assigned') and private.coaches_group(club_id, group_id))
    )
  )
  with check (
    private.has_module(club_id, 'players')
    and (
      private.has_permission(club_id, 'groups.manage')
      or (private.has_permission(club_id, 'groups.roster.assigned')
          and private.coaches_group(club_id, group_id)
          and private.can_see_player(club_id, player_id))
    )
  );

-- group coaches · public inside the club (schedules show who coaches).
create policy "group_coaches: members read" on public.group_coaches
  for select to authenticated
  using (private.has_module(club_id, 'players') and private.is_member(club_id));
create policy "group_coaches: managers write" on public.group_coaches
  for all to authenticated
  using (private.has_module(club_id, 'players') and private.has_permission(club_id, 'groups.manage'))
  with check (private.has_module(club_id, 'players') and private.has_permission(club_id, 'groups.manage'));

-- coach hours · own rows, or managers.
create policy "coach_hours: own or managers read" on public.coach_hours
  for select to authenticated
  using (private.has_module(club_id, 'coaches')
         and (private.is_own_member(member_id) or private.has_permission(club_id, 'coaches.manage')));
create policy "coach_hours: own or managers write" on public.coach_hours
  for all to authenticated
  using (private.has_module(club_id, 'coaches')
         and (private.is_own_member(member_id) or private.has_permission(club_id, 'coaches.manage')))
  with check (private.has_module(club_id, 'coaches')
              and (private.is_own_member(member_id) or private.has_permission(club_id, 'coaches.manage')));

-- =====================================================================
-- Membership RPCs
-- =====================================================================

-- Creates an invitation and returns the one-time token (the server
-- emails it). SECURITY INVOKER: RLS decides whether the caller may invite.
create or replace function public.create_invitation(
  p_club       uuid,
  p_email      text,
  p_role       text,
  p_player_ids uuid[] default '{}'
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ids   uuid[] := array(select distinct x from unnest(coalesce(p_player_ids, '{}')) as x);
  v_n     integer := coalesce(array_length(v_ids, 1), 0);
  v_token text;
begin
  if p_role = 'guardian' and v_n = 0 then
    raise exception 'a guardian invitation needs at least one player' using errcode = '22023';
  elsif p_role = 'player' and v_n > 1 then
    raise exception 'a player invitation links at most one player record' using errcode = '22023';
  elsif p_role not in ('guardian', 'player') and v_n > 0 then
    raise exception 'only guardian and player invitations link players' using errcode = '22023';
  end if;

  if v_n > 0 and (select count(*) from public.players p where p.club_id = p_club and p.id = any (v_ids)) <> v_n then
    raise exception 'some players do not belong to this club' using errcode = '22023';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into public.invitations (club_id, email, role, player_ids, token_hash, invited_by)
  values (p_club, lower(trim(p_email)), p_role, v_ids,
          encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid());

  return v_token;
end;
$$;

-- Accepts an invitation for the signed-in user. Checks token, expiry,
-- single use and that the user's email matches the invited email.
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

  -- Only a confirmed email counts: otherwise anyone could sign up with
  -- someone else's address and take their invitation.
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
    insert into public.player_guardians (club_id, player_id, user_id)
    select v_inv.club_id, p.id, v_uid
      from unnest(v_inv.player_ids) as x(pid)
      join public.players p on p.id = x.pid and p.club_id = v_inv.club_id
    on conflict (player_id, user_id) do nothing;
  elsif v_inv.role = 'player' and cardinality(v_inv.player_ids) = 1 then
    update public.players
       set user_id = v_uid
     where id = v_inv.player_ids[1] and club_id = v_inv.club_id and user_id is null;
  end if;

  update public.invitations set accepted_at = now(), accepted_by = v_uid where id = v_inv.id;

  return v_inv.club_id;
end;
$$;

-- Staff list with names, for any member (schedules, contacts screen).
create or replace function public.club_staff(p_club uuid)
returns table (member_id uuid, user_id uuid, full_name text, role text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.user_id, pr.full_name, m.role
    from public.club_members m
    join public.profiles pr on pr.id = m.user_id
   where m.club_id = p_club
     and m.status = 'active'
     and m.role in ('admin', 'coach', 'assistant')
     and private.is_member(p_club)
   order by m.role, pr.full_name;
$$;

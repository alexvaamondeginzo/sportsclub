-- =====================================================================
-- 0300 · Clubs (tenants) and membership
-- The tenant root, its branding/subscription/modules, memberships with
-- a role per club, invitations and seasons. Plus the core access
-- helpers every RLS policy builds on.
-- =====================================================================

create type public.club_status as enum ('trial', 'active', 'suspended', 'archived');
create type public.member_status as enum ('active', 'suspended');
create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'canceled');

-- ---------------------------------------------------------------------
-- clubs
-- ---------------------------------------------------------------------
create table public.clubs (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'),
  name       text not null check (char_length(name) between 2 and 120),
  sports     text[] not null default '{}',
  timezone   text not null default 'Europe/Madrid',
  status     public.club_status not null default 'trial',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function private.validate_club()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid timezone: %', new.timezone using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger clubs_validate before insert or update of timezone on public.clubs
  for each row execute function private.validate_club();
create trigger clubs_set_updated_at before update on public.clubs
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- club_branding · white-label settings
-- ---------------------------------------------------------------------
create table public.club_branding (
  club_id         uuid primary key references public.clubs (id) on delete cascade,
  display_name    text not null check (char_length(display_name) between 2 and 120),
  legal_name      text check (legal_name is null or char_length(legal_name) <= 200),
  logo_path       text check (logo_path is null or char_length(logo_path) <= 300),
  cover_path      text check (cover_path is null or char_length(cover_path) <= 300),
  primary_color   text not null default '#1f4fd1' check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  secondary_color text not null default '#0f172a' check (secondary_color ~ '^#[0-9a-fA-F]{6}$'),
  contact_email   text check (contact_email is null or contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone   text check (contact_phone is null or char_length(contact_phone) <= 32),
  address         text check (address is null or char_length(address) <= 300),
  website         text check (website is null or website ~ '^https://'),
  custom_domain   text unique check (custom_domain is null or custom_domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  updated_at      timestamptz not null default now()
);

create trigger club_branding_set_updated_at before update on public.club_branding
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- club_subscriptions · ready for Stripe Billing (ids stay null until then)
-- ---------------------------------------------------------------------
create table public.club_subscriptions (
  club_id                uuid primary key references public.clubs (id) on delete cascade,
  plan_key               text not null references public.plans (key),
  status                 public.subscription_status not null default 'trialing',
  trial_ends_at          timestamptz,
  current_period_start   timestamptz,
  current_period_end     timestamptz,
  cancel_at              timestamptz,
  canceled_at            timestamptz,
  stripe_customer_id     text unique,
  stripe_subscription_id text unique,
  updated_at             timestamptz not null default now()
);

create trigger club_subscriptions_set_updated_at before update on public.club_subscriptions
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- club_modules · which modules a club can use, and why
-- ---------------------------------------------------------------------
create table public.club_modules (
  club_id     uuid not null references public.clubs (id) on delete cascade,
  module_key  text not null references public.modules (key),
  enabled     boolean not null default true,
  source      text not null default 'manual' check (source in ('plan', 'addon', 'manual')),
  valid_until timestamptz,
  updated_at  timestamptz not null default now(),
  primary key (club_id, module_key)
);

create trigger club_modules_set_updated_at before update on public.club_modules
  for each row execute function private.set_updated_at();

-- When a club's plan is set or changes, plan-provided modules follow.
-- Modules a platform admin disabled by hand stay disabled.
create or replace function private.sync_plan_modules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.club_modules cm
   where cm.club_id = new.club_id
     and cm.source = 'plan'
     and cm.module_key not in (select pm.module_key from public.plan_modules pm where pm.plan_key = new.plan_key);

  insert into public.club_modules (club_id, module_key, enabled, source)
  select new.club_id, pm.module_key, true, 'plan'
    from public.plan_modules pm
   where pm.plan_key = new.plan_key
  on conflict (club_id, module_key) do nothing;

  return new;
end;
$$;

create trigger club_subscriptions_sync_modules
  after insert or update of plan_key on public.club_subscriptions
  for each row execute function private.sync_plan_modules();

-- ---------------------------------------------------------------------
-- club_members · one row per (club, user, role). A user can be coach in
-- one club and guardian in another, or coach and guardian in the same.
-- ---------------------------------------------------------------------
create table public.club_members (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       text not null references public.roles (key),
  status     public.member_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (club_id, user_id, role),
  unique (club_id, id)
);

create index club_members_user_idx on public.club_members (user_id, club_id) where status = 'active';

create trigger club_members_set_updated_at before update on public.club_members
  for each row execute function private.set_updated_at();

create or replace function private.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin' and old.status = 'active'
     and (tg_op = 'DELETE' or new.role <> 'admin' or new.status <> 'active')
     and exists (select 1 from public.clubs c where c.id = old.club_id)
     and not exists (
       select 1 from public.club_members m
        where m.club_id = old.club_id and m.role = 'admin' and m.status = 'active' and m.id <> old.id
     )
  then
    raise exception 'a club must keep at least one active admin' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger club_members_protect_last_admin
  before update or delete on public.club_members
  for each row execute function private.protect_last_admin();

-- ---------------------------------------------------------------------
-- invitations · the only way into a club. The token is never stored,
-- only its SHA-256 hash. Single use, expires, bound to an email.
-- ---------------------------------------------------------------------
create table public.invitations (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  email       text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role        text not null references public.roles (key),
  player_ids  uuid[] not null default '{}',   -- children for a guardian, own record for a player
  token_hash  text not null unique,
  invited_by  uuid references public.profiles (id) on delete set null,
  expires_at  timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id) on delete set null,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now(),
  unique (club_id, id)
);

create index invitations_club_idx on public.invitations (club_id) where accepted_at is null and revoked_at is null;

-- ---------------------------------------------------------------------
-- seasons
-- ---------------------------------------------------------------------
create table public.seasons (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  starts_on  date not null,
  ends_on    date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_on > starts_on),
  unique (club_id, name),
  unique (club_id, id)
);

create unique index seasons_one_current_idx on public.seasons (club_id) where is_current;

-- =====================================================================
-- Core access helpers. All SECURITY DEFINER with an empty search_path,
-- so they read membership without being affected by RLS or by objects
-- a user could create.
-- =====================================================================

-- Active member (any role) of an active club.
create or replace function private.is_member(p_club uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.club_members m
      join public.clubs c on c.id = m.club_id
     where m.club_id = p_club
       and m.user_id = auth.uid()
       and m.status = 'active'
       and c.status in ('trial', 'active')
  );
$$;

create or replace function private.has_role(p_club uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.club_members m
      join public.clubs c on c.id = m.club_id
     where m.club_id = p_club
       and m.user_id = auth.uid()
       and m.status = 'active'
       and m.role = any (p_roles)
       and c.status in ('trial', 'active')
  );
$$;

create or replace function private.has_permission(p_club uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.club_members m
      join public.role_permissions rp on rp.role_key = m.role
      join public.clubs c on c.id = m.club_id
     where m.club_id = p_club
       and m.user_id = auth.uid()
       and m.status = 'active'
       and rp.permission_key = p_permission
       and c.status in ('trial', 'active')
  );
$$;

create or replace function private.has_module(p_club uuid, p_module text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.club_modules cm
      join public.modules mo on mo.key = cm.module_key
     where cm.club_id = p_club
       and cm.module_key = p_module
       and cm.enabled
       and mo.is_available
       and (cm.valid_until is null or cm.valid_until > now())
  );
$$;

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.clubs              enable row level security;
alter table public.club_branding      enable row level security;
alter table public.club_subscriptions enable row level security;
alter table public.club_modules       enable row level security;
alter table public.club_members       enable row level security;
alter table public.invitations        enable row level security;
alter table public.seasons            enable row level security;

-- clubs · insert/delete and status changes go through platform RPCs.
create policy "clubs: members and platform read" on public.clubs
  for select to authenticated
  using (private.is_member(id) or (select private.is_platform_admin()));
create policy "clubs: admins update settings" on public.clubs
  for update to authenticated
  using (private.has_permission(id, 'club.manage'))
  with check (private.has_permission(id, 'club.manage'));

-- branding · every member needs it to render the club's look.
create policy "club_branding: members read" on public.club_branding
  for select to authenticated
  using (private.is_member(club_id) or (select private.is_platform_admin()));
create policy "club_branding: admins update" on public.club_branding
  for update to authenticated
  using (private.has_permission(club_id, 'club.manage'))
  with check (private.has_permission(club_id, 'club.manage'));

-- subscriptions · admins can see their plan; only the platform changes it.
create policy "club_subscriptions: admins read" on public.club_subscriptions
  for select to authenticated
  using (private.has_permission(club_id, 'club.manage') or (select private.is_platform_admin()));
create policy "club_subscriptions: platform writes" on public.club_subscriptions
  for all to authenticated
  using ((select private.is_platform_admin()))
  with check ((select private.is_platform_admin()));

-- modules · members read (to build menus); only the platform changes them.
create policy "club_modules: members read" on public.club_modules
  for select to authenticated
  using (private.is_member(club_id) or (select private.is_platform_admin()));
create policy "club_modules: platform writes" on public.club_modules
  for all to authenticated
  using ((select private.is_platform_admin()))
  with check ((select private.is_platform_admin()));

-- members · you see your own rows, managers see everyone, and every
-- member sees who the staff are. Nobody changes their own role/status.
create policy "club_members: read" on public.club_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.has_permission(club_id, 'members.manage')
    or (private.is_member(club_id) and role in ('admin', 'coach', 'assistant'))
  );
create policy "club_members: managers insert" on public.club_members
  for insert to authenticated
  with check (private.has_permission(club_id, 'members.manage'));
create policy "club_members: managers update others" on public.club_members
  for update to authenticated
  using (private.has_permission(club_id, 'members.manage') and user_id <> (select auth.uid()))
  with check (private.has_permission(club_id, 'members.manage') and user_id <> (select auth.uid()));
create policy "club_members: managers remove others, anyone leaves" on public.club_members
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    or (private.has_permission(club_id, 'members.manage'))
  );

-- invitations
create policy "invitations: managers read" on public.invitations
  for select to authenticated
  using (private.has_permission(club_id, 'members.manage'));
create policy "invitations: managers create" on public.invitations
  for insert to authenticated
  with check (
    private.has_permission(club_id, 'members.manage')
    and invited_by = (select auth.uid())
    and accepted_at is null
    and revoked_at is null
    and expires_at <= now() + interval '30 days'
  );
create policy "invitations: managers revoke" on public.invitations
  for update to authenticated
  using (private.has_permission(club_id, 'members.manage') and accepted_at is null)
  with check (private.has_permission(club_id, 'members.manage'));
create policy "invitations: managers delete" on public.invitations
  for delete to authenticated
  using (private.has_permission(club_id, 'members.manage'));

-- seasons
create policy "seasons: members read" on public.seasons
  for select to authenticated using (private.is_member(club_id));
create policy "seasons: admins write" on public.seasons
  for all to authenticated
  using (private.has_permission(club_id, 'club.manage'))
  with check (private.has_permission(club_id, 'club.manage'));

-- =====================================================================
-- Platform RPCs (SaaS operator console)
-- =====================================================================

-- Creates a club with branding, subscription (modules follow the plan)
-- and the invitation for its first admin. Returns the one-time token,
-- which the server sends by email and never stores.
create or replace function public.create_club(
  p_name        text,
  p_slug        text,
  p_admin_email text,
  p_plan_key    text default 'base',
  p_timezone    text default 'Europe/Madrid'
)
returns table (new_club_id uuid, invitation_token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club  uuid;
  v_token text;
begin
  if not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  insert into public.clubs (name, slug, timezone)
  values (p_name, p_slug, p_timezone)
  returning id into v_club;

  insert into public.club_branding (club_id, display_name) values (v_club, p_name);

  insert into public.club_subscriptions (club_id, plan_key, status, trial_ends_at)
  values (v_club, p_plan_key, 'trialing', now() + interval '30 days');

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.invitations (club_id, email, role, token_hash, invited_by)
  values (v_club, lower(trim(p_admin_email)), 'admin',
          encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid());

  return query select v_club, v_token;
end;
$$;

create or replace function public.set_club_status(p_club uuid, p_status public.club_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  update public.clubs set status = p_status where id = p_club;
end;
$$;

create or replace function public.set_club_module(p_club uuid, p_module text, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  insert into public.club_modules (club_id, module_key, enabled, source)
  values (p_club, p_module, p_enabled, 'manual')
  on conflict (club_id, module_key) do update set enabled = excluded.enabled;
end;
$$;

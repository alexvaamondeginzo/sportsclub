-- =====================================================================
-- 0200 · Platform
-- Global (non-tenant) tables: user profiles, platform admins, and the
-- reference catalogs for roles, permissions, modules and plans.
-- =====================================================================

-- ---------------------------------------------------------------------
-- profiles · 1:1 with auth.users. Only what the app needs to show a
-- person; no club data and no sensitive categories.
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '' check (char_length(full_name) <= 120),
  phone       text check (phone is null or char_length(phone) <= 32),
  avatar_path text check (avatar_path is null or char_length(avatar_path) <= 300),
  locale      text not null default 'es' check (locale in ('es', 'en', 'gl', 'pt', 'ca', 'eu')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- A profile is created automatically when someone signs up.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(left(new.raw_user_meta_data ->> 'full_name', 120), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------
-- platform_admins · the SaaS operators (you). Kept apart from club
-- memberships: a platform admin does NOT see club data through RLS.
-- ---------------------------------------------------------------------
create table public.platform_admins (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- Roles and permissions. A role is a bundle of permissions, so a new
-- role (e.g. "treasurer") is a data change, not a code change.
-- Scope rules (own child, own groups) live in SQL helpers, not here.
-- ---------------------------------------------------------------------
create table public.roles (
  key         text primary key check (key ~ '^[a-z][a-z_]{1,30}$'),
  name        text not null,
  description text not null default '',
  is_staff    boolean not null default false,
  sort        smallint not null default 0
);

create table public.permissions (
  key         text primary key check (key ~ '^[a-z]+(\.[a-z_]+)+$'),
  description text not null default ''
);

create table public.role_permissions (
  role_key       text not null references public.roles (key) on delete cascade,
  permission_key text not null references public.permissions (key) on delete cascade,
  primary key (role_key, permission_key)
);

-- ---------------------------------------------------------------------
-- Modules and plans.
-- ---------------------------------------------------------------------
create table public.modules (
  key          text primary key check (key ~ '^[a-z_]+$'),
  name         text not null,
  description  text not null default '',
  is_available boolean not null default true,  -- false = built later / not sellable yet
  sort         smallint not null default 0
);

create table public.plans (
  key                 text primary key check (key ~ '^[a-z_]+$'),
  name                text not null,
  monthly_price_cents integer check (monthly_price_cents >= 0),  -- null = not decided yet
  max_players         integer check (max_players > 0),          -- null = unlimited
  max_staff           integer check (max_staff > 0),
  is_public           boolean not null default false,
  active              boolean not null default true
);

create table public.plan_modules (
  plan_key   text not null references public.plans (key) on delete cascade,
  module_key text not null references public.modules (key) on delete restrict,
  primary key (plan_key, module_key)
);

-- ---------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------
insert into public.roles (key, name, description, is_staff, sort) values
  ('admin',     'Administrador',        'Control completo del club',                          true,  10),
  ('coach',     'Entrenador',           'Gestiona sus grupos, entrenamientos y asistencia',    true,  20),
  ('assistant', 'Entrenador asistente', 'Monitor: consulta sus grupos y pasa lista',           true,  30),
  ('player',    'Jugador',              'Jugador adulto con cuenta propia',                    false, 40),
  ('guardian',  'Tutor legal',          'Gestiona a uno o varios jugadores menores',           false, 50);

insert into public.permissions (key, description) values
  ('club.manage',                'Ajustes del club, marca, catálogos y temporadas'),
  ('members.manage',             'Invitar, cambiar rol y dar de baja a miembros'),
  ('audit.read',                 'Consultar el registro de auditoría'),
  ('players.read.all',           'Ver todos los jugadores del club'),
  ('players.read.assigned',      'Ver los jugadores de los grupos asignados'),
  ('players.write',              'Crear, editar y dar de baja jugadores y tutores'),
  ('coaches.manage',             'Gestionar perfiles y horas de entrenadores'),
  ('groups.manage',              'Crear grupos y asignar jugadores y entrenadores'),
  ('groups.roster.assigned',     'Gestionar la lista de jugadores de los grupos asignados'),
  ('training.manage.all',        'Gestionar horarios y sesiones de todos los grupos'),
  ('training.manage.assigned',   'Gestionar horarios y sesiones de los grupos asignados'),
  ('attendance.record.all',      'Pasar lista en cualquier sesión'),
  ('attendance.record.assigned', 'Pasar lista en las sesiones de los grupos asignados'),
  ('treasury.read.all',          'Ver la tesorería del club'),
  ('treasury.write',             'Registrar cuotas, cargos y pagos'),
  ('comms.send.all',             'Enviar avisos a todo el club'),
  ('comms.send.assigned',        'Enviar avisos a los grupos asignados');

insert into public.role_permissions (role_key, permission_key)
select 'admin', key from public.permissions;

insert into public.role_permissions (role_key, permission_key) values
  ('coach', 'players.read.assigned'),
  ('coach', 'groups.roster.assigned'),
  ('coach', 'training.manage.assigned'),
  ('coach', 'attendance.record.assigned'),
  ('coach', 'comms.send.assigned'),
  ('assistant', 'players.read.assigned'),
  ('assistant', 'attendance.record.assigned');
-- player and guardian have no club-wide permissions: what they can see
-- comes from ownership (their own record, their children).

insert into public.modules (key, name, description, is_available, sort) values
  ('players',     'CRM de jugadores',             'Fichas, tutores, grupos y consentimientos',   true,  10),
  ('coaches',     'Gestión de entrenadores',      'Perfiles, especialidades y horas',            true,  20),
  ('training',    'Entrenamientos y asistencia',  'Horarios, sesiones, confirmaciones y lista',  true,  30),
  ('treasury',    'Tesorería',                    'Cuotas, cargos, pagos y estados de cuenta',   true,  40),
  ('comms',       'Comunicaciones',               'Avisos por correo y push',                    true,  50),
  ('bookings',    'Reservas de pistas',           'Pendiente de construir',                      false, 60),
  ('tournaments', 'Torneos y competiciones',      'Pendiente de construir',                      false, 70),
  ('inventory',   'Inventario',                   'Pendiente de construir',                      false, 80),
  ('medical',     'Directorio médico',            'Desactivado hasta tener base legal',          false, 90);

-- Prices are a business decision still to be made (null).
insert into public.plans (key, name, monthly_price_cents, is_public) values
  ('base', 'Base', null, false);

insert into public.plan_modules (plan_key, module_key) values
  ('base', 'players'), ('base', 'coaches'), ('base', 'training'),
  ('base', 'treasury'), ('base', 'comms');

-- ---------------------------------------------------------------------
-- RLS for platform tables (profiles policies are added in 0500, once
-- the tables they depend on exist).
-- ---------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.platform_admins   enable row level security;
alter table public.roles             enable row level security;
alter table public.permissions       enable row level security;
alter table public.role_permissions  enable row level security;
alter table public.modules           enable row level security;
alter table public.plans             enable row level security;
alter table public.plan_modules      enable row level security;

create policy "platform_admins: read self or as platform admin"
  on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_platform_admin()));

-- Catalogs: readable by any signed-in user, writable only by platform admins.
create policy "roles: read"             on public.roles            for select to authenticated using (true);
create policy "roles: platform"         on public.roles            for all    to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy "permissions: read"       on public.permissions      for select to authenticated using (true);
create policy "permissions: platform"   on public.permissions      for all    to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy "role_permissions: read"  on public.role_permissions for select to authenticated using (true);
create policy "role_permissions: platform" on public.role_permissions for all to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy "modules: read"           on public.modules          for select to authenticated using (true);
create policy "modules: platform"       on public.modules          for all    to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy "plans: read"             on public.plans            for select to authenticated using (true);
create policy "plans: platform"         on public.plans            for all    to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy "plan_modules: read"      on public.plan_modules     for select to authenticated using (true);
create policy "plan_modules: platform"  on public.plan_modules     for all    to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));

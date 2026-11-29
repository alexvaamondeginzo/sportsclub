-- Seguridad antes de abrir a clubes reales.
--
--   1. Consola de la plataforma solo con verificación en dos pasos (aal2).
--   2. Sesiones: la directiva (club, institución o plataforma) vuelve a
--      entrar tras 12 h sin usar la app; el resto, tras 30 días. Se mide en
--      el servidor (private.session_activity), no en una cookie.
--   3. Dispositivos conocidos, para avisar por correo de un inicio de sesión nuevo.
--   4. Límite de intentos para visitantes sin cuenta (login, registro…), por
--      una huella de la IP que calcula el servidor.
--   5. Las tablas internas de avisos de cobro quedan cerradas de forma explícita.

-- ---------------------------------------------------------------------
-- 1. Plataforma con dos pasos
-- ---------------------------------------------------------------------
-- Every platform permission (RLS and RPCs) goes through this helper: without a
-- second factor verified in this session, a platform admin is a normal user.
create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

-- For the app: is this person a platform admin, and has the second step been done?
create or replace function public.platform_admin_status()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not exists (select 1 from public.platform_admins where user_id = auth.uid()) then 'none'
    when coalesce(auth.jwt() ->> 'aal', '') = 'aal2' then 'ok'
    else 'needs_mfa'
  end;
$$;
revoke execute on function public.platform_admin_status() from public, anon;
grant execute on function public.platform_admin_status() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 2. Inactividad
-- ---------------------------------------------------------------------
create table private.session_activity (
  session_id uuid primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  last_seen  timestamptz not null default now()
);
create index session_activity_user_idx on private.session_activity (user_id);
create index session_activity_seen_idx on private.session_activity (last_seen);
alter table private.session_activity enable row level security;
create policy "session_activity: no direct access" on private.session_activity for all using (false);

-- Someone who can see sensitive data: admin of a club or an institution, or of the platform.
create or replace function private.has_elevated_access(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.club_members m where m.user_id = p_user and m.role = 'admin' and m.status = 'active')
      or exists (select 1 from public.institution_members i where i.user_id = p_user and i.role = 'admin')
      or exists (select 1 from public.platform_admins a where a.user_id = p_user);
$$;

-- Called by the app (at most every few minutes per browser). Returns
-- 'expired' when the session has been idle too long: the app then signs out.
create or replace function public.touch_session()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user    uuid := auth.uid();
  v_session uuid;
  v_seen    timestamptz;
  v_limit   interval;
begin
  if v_user is null then
    return 'anonymous';
  end if;
  begin
    v_session := (auth.jwt() ->> 'session_id')::uuid;
  exception when others then
    v_session := null;
  end;
  if v_session is null then
    return 'ok';
  end if;

  select last_seen into v_seen from private.session_activity where session_id = v_session for update;
  v_limit := case when private.has_elevated_access(v_user) then interval '12 hours' else interval '30 days' end;
  if v_seen is not null and now() - v_seen > v_limit then
    delete from private.session_activity where session_id = v_session;
    return 'expired';
  end if;

  insert into private.session_activity (session_id, user_id, last_seen) values (v_session, v_user, now())
  on conflict (session_id) do update set last_seen = now();
  -- Old rows of sessions that ended long ago.
  delete from private.session_activity where user_id = v_user and last_seen < now() - interval '45 days';
  return 'ok';
end;
$$;
revoke execute on function public.touch_session() from public, anon;
grant execute on function public.touch_session() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3. Dispositivos conocidos
-- ---------------------------------------------------------------------
create table private.known_devices (
  user_id     uuid not null references auth.users (id) on delete cascade,
  -- Keyed hash of a random id kept in an httpOnly cookie (never the raw id).
  device_hash text not null check (device_hash ~ '^[a-f0-9]{32,64}$'),
  label       text check (label is null or char_length(label) <= 120),
  first_seen  timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  primary key (user_id, device_hash)
);
alter table private.known_devices enable row level security;
create policy "known_devices: no direct access" on private.known_devices for all using (false);

-- After signing in: 'first' (first device ever), 'known' or 'new' (alert by e-mail).
create or replace function public.register_device(p_device_hash text, p_label text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_any  boolean;
begin
  if v_user is null or p_device_hash !~ '^[a-f0-9]{32,64}$' then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if exists (select 1 from private.known_devices where user_id = v_user and device_hash = p_device_hash) then
    update private.known_devices set last_seen = now() where user_id = v_user and device_hash = p_device_hash;
    return 'known';
  end if;
  v_any := exists (select 1 from private.known_devices where user_id = v_user);
  insert into private.known_devices (user_id, device_hash, label) values (v_user, p_device_hash, left(p_label, 120));
  -- Keep the 20 most recent devices.
  delete from private.known_devices
   where user_id = v_user
     and device_hash not in (select device_hash from private.known_devices where user_id = v_user order by last_seen desc limit 20);
  return case when v_any then 'new' else 'first' end;
end;
$$;
revoke execute on function public.register_device(text, text) from public, anon;
grant execute on function public.register_device(text, text) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 4. Intentos de visitantes sin cuenta
-- ---------------------------------------------------------------------
create table private.anon_attempts (
  bucket text not null check (bucket ~ '^[a-z_]{2,30}:[a-f0-9]{32,64}$'),
  at     timestamptz not null default now()
);
create index anon_attempts_bucket_idx on private.anon_attempts (bucket, at);
alter table private.anon_attempts enable row level security;
create policy "anon_attempts: no direct access" on private.anon_attempts for all using (false);

-- Server only. Says whether this visitor is within the limit and, unless
-- p_count is false (only looking), counts this attempt.
create or replace function public.anon_rate_limit(p_bucket text, p_max integer, p_window integer, p_count boolean default true)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_bucket !~ '^[a-z_]{2,30}:[a-f0-9]{32,64}$' or p_max not between 1 and 1000 or p_window not between 10 and 86400 then
    raise exception 'invalid limit' using errcode = '22023';
  end if;
  delete from private.anon_attempts where bucket = p_bucket and at < now() - make_interval(secs => p_window);
  select count(*) into v_count from private.anon_attempts where bucket = p_bucket;
  if v_count >= p_max then
    return false;
  end if;
  if not p_count then
    return true;
  end if;
  insert into private.anon_attempts (bucket) values (p_bucket);
  -- Occasional sweep of everything older than a day.
  if random() < 0.01 then
    delete from private.anon_attempts where at < now() - interval '1 day';
  end if;
  return true;
end;
$$;
revoke execute on function public.anon_rate_limit(text, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.anon_rate_limit(text, integer, integer, boolean) to service_role;

-- ---------------------------------------------------------------------
-- 5. Tablas internas cerradas de forma explícita
-- ---------------------------------------------------------------------
create policy "charge_reminders: no direct access" on private.charge_reminders for all using (false);
create policy "treasury_digests: no direct access" on private.treasury_digests for all using (false);

revoke execute on function private.has_elevated_access(uuid) from public, anon, authenticated;

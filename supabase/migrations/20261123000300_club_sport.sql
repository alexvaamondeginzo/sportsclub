-- R2 · One sport per club. It picks the app's words («campo», «pista»…)
-- and, from R5, whether the club has Partidos or Torneos.
--
--   clubs.sport: one of the sports GNZ supports. Null only for clubs
--   created before this migration whose sport could not be read: their
--   admin chooses it in «Ajustes del club».

alter table public.clubs
  add column sport text
  check (sport is null or sport in ('futbol', 'futbol_sala', 'baloncesto', 'voleibol', 'rugby',
                                    'badminton', 'padel', 'tenis', 'atletismo', 'gimnasia'));

-- Existing clubs: from the free-text list they had, when it is clear.
update public.clubs c set sport = case
    when s ~ '(fútbol|futbol) ?sala|futsal' then 'futbol_sala'
    when s ~ 'fútbol|futbol|football|soccer' then 'futbol'
    when s ~ 'baloncesto|basket' then 'baloncesto'
    when s ~ 'voleibol|volleyball|voley|vóley' then 'voleibol'
    when s ~ 'rugby' then 'rugby'
    when s ~ 'bádminton|badminton' then 'badminton'
    when s ~ 'pádel|padel' then 'padel'
    when s ~ 'tenis|tennis' then 'tenis'
    when s ~ 'atletismo|athletics' then 'atletismo'
    when s ~ 'gimnasia|gymnastics' then 'gimnasia'
  end
  from (select id, lower(coalesce(sports[1], '')) as s from public.clubs) x
 where x.id = c.id and c.sport is null;

-- The club's admins may change it (same rule as name and time zone).
grant update (sport) on public.clubs to authenticated;

-- New clubs: the platform chooses the sport when creating them.
drop function public.create_club(text, text, text, text, text);
create function public.create_club(
  p_name        text,
  p_slug        text,
  p_admin_email text,
  p_plan_key    text default 'base',
  p_timezone    text default 'Europe/Madrid',
  p_sport       text default null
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

  insert into public.clubs (name, slug, timezone, sport)
  values (p_name, p_slug, p_timezone, p_sport)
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
revoke execute on function public.create_club(text, text, text, text, text, text) from public, anon;
grant execute on function public.create_club(text, text, text, text, text, text) to authenticated, service_role;

-- The app context carries the sport.
create or replace function public.my_club_context(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with club as (
    select c.* from public.clubs c
     where c.slug = p_slug
       and c.status in ('trial', 'active')
       and exists (select 1 from public.club_members m
                    where m.club_id = c.id and m.user_id = auth.uid() and m.status = 'active')
  ),
  mine as (
    select m.role from public.club_members m, club
     where m.club_id = club.id and m.user_id = auth.uid() and m.status = 'active'
  )
  select jsonb_build_object(
    'club_id',  club.id,
    'slug',     club.slug,
    'name',     club.name,
    'status',   club.status,
    'timezone', club.timezone,
    'sport',    club.sport,
    'roles', (
      select coalesce(jsonb_agg(mine.role order by r.sort), '[]'::jsonb)
        from mine join public.roles r on r.key = mine.role
    ),
    'permissions', (
      select coalesce(jsonb_agg(distinct p.key), '[]'::jsonb)
        from public.permissions p
       where exists (select 1 from mine where mine.role = 'admin')
          or exists (select 1 from mine join public.club_role_permissions crp
                       on crp.club_id = club.id and crp.role_key = mine.role and crp.permission_key = p.key)
    ),
    'modules', (
      select coalesce(jsonb_agg(cm.module_key order by mo.sort), '[]'::jsonb)
        from public.club_modules cm join public.modules mo on mo.key = cm.module_key
       where cm.club_id = club.id and cm.enabled and mo.is_available
         and (cm.valid_until is null or cm.valid_until > now())
    ),
    'branding', (
      select jsonb_build_object(
               'display_name', b.display_name, 'logo_path', b.logo_path, 'cover_path', b.cover_path,
               'primary_color', b.primary_color, 'secondary_color', b.secondary_color,
               'contact_email', b.contact_email, 'contact_phone', b.contact_phone,
               'address', b.address, 'website', b.website, 'white_label', b.white_label)
        from public.club_branding b where b.club_id = club.id
    )
  )
  from club;
$$;

-- R3 · Training: add a player on trial from the attendance list, and the
-- «¿Va hoy?» e-mail the morning of each session, with Va / No va links
-- that work without signing in.

-- ---------------------------------------------------------------------
-- 1. «Añadir jugador a prueba» while taking attendance.
--    Whoever can take attendance in the session (its group's coach or
--    the admin) creates the player on trial, puts them in the group and
--    marks them present, in one step.
-- ---------------------------------------------------------------------
create or replace function public.add_trial_player(p_session uuid, p_first text, p_last text, p_phone text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s      public.training_sessions;
  v_first  text := btrim(coalesce(p_first, ''));
  v_last   text := nullif(btrim(coalesce(p_last, '')), '');
  v_phone  text := nullif(btrim(coalesce(p_phone, '')), '');
  v_player uuid;
begin
  select * into v_s from public.training_sessions where id = p_session;
  if not found then
    raise exception 'session not found' using errcode = 'P0002';
  end if;
  if not (private.has_module(v_s.club_id, 'training')
          and (private.has_permission(v_s.club_id, 'attendance.record.all')
               or (private.has_permission(v_s.club_id, 'attendance.record.assigned') and private.coaches_group(v_s.club_id, v_s.group_id)))) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if v_s.status <> 'scheduled' then
    raise exception 'session cancelled' using errcode = '22023';
  end if;
  if char_length(v_first) not between 1 and 80 or char_length(coalesce(v_last, '')) not between 1 and 120 or char_length(coalesce(v_phone, '')) > 32 then
    raise exception 'invalid name or phone' using errcode = '22023';
  end if;
  -- Never a second record of the same person.
  if exists (select 1 from public.players p
              where p.club_id = v_s.club_id and p.status in ('active', 'trial')
                and lower(p.first_name) = lower(v_first) and lower(p.last_name) = lower(v_last)) then
    raise exception 'player already exists' using errcode = '23505';
  end if;

  insert into public.players (club_id, first_name, last_name, contact_phone, status)
  values (v_s.club_id, v_first, v_last, v_phone, 'trial')
  returning id into v_player;
  insert into public.group_players (club_id, group_id, player_id) values (v_s.club_id, v_s.group_id, v_player);
  insert into public.attendance (club_id, session_id, player_id, status, recorded_by)
  values (v_s.club_id, v_s.id, v_player, 'present', auth.uid());
  return v_player;
end;
$$;
revoke execute on function public.add_trial_player(uuid, text, text, text) from public, anon;
grant execute on function public.add_trial_player(uuid, text, text, text) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 2. The «¿Va hoy?» e-mail the morning of each session: off by default,
--    the club's admin turns it on.
-- ---------------------------------------------------------------------
alter table public.clubs add column training_reminders boolean not null default false;
comment on column public.clubs.training_reminders is 'E-mail families the day before each session with Va / No va links';
grant update (training_reminders) on public.clubs to authenticated;

create table private.training_reminders (
  club_id    uuid not null,
  session_id uuid not null,
  player_id  uuid not null,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  sent_at    timestamptz not null default now(),
  primary key (session_id, player_id, user_id),
  foreign key (club_id, session_id) references public.training_sessions (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);
create index training_reminders_sent_idx on private.training_reminders (sent_at);

-- Can this user answer for this player? (an active guardian who manages
-- them, or the adult player themselves) — like is_family_of, for a given user.
create or replace function private.user_answers_for(p_user uuid, p_player uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.player_guardians pg
             join public.club_members m on m.club_id = pg.club_id and m.user_id = pg.user_id and m.role = 'guardian' and m.status = 'active'
             join public.clubs c on c.id = pg.club_id and c.status in ('trial', 'active')
            where pg.player_id = p_player and pg.user_id = p_user and pg.can_manage)
      or exists (
           select 1 from public.players p
             join public.club_members m on m.club_id = p.club_id and m.user_id = p.user_id and m.role = 'player' and m.status = 'active'
             join public.clubs c on c.id = p.club_id and c.status in ('trial', 'active')
            where p.id = p_player and p.user_id = p_user);
$$;
revoke execute on function private.user_answers_for(uuid, uuid) from public, anon, authenticated;

-- Daily (the cron runs at night): every session of that day (club time)
-- in clubs with the e-mail on, one row per player without an answer and
-- per person who answers for them. Each (session, player, person) is
-- claimed once. p_now exists for tests; the cron leaves it out.
create or replace function public.cron_training_reminders(p_now timestamptz default now())
returns table (
  club_id     uuid,
  slug        text,
  club_name   text,
  timezone    text,
  session_id  uuid,
  starts_at   timestamptz,
  ends_at     timestamptz,
  group_name  text,
  place       text,
  player_id   uuid,
  player_name text,
  user_id     uuid,
  email       text,
  full_name   text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  delete from private.training_reminders r where r.sent_at < now() - interval '60 days';

  return query
  with sessions as (
    select s.id, s.club_id, s.group_id
      from public.training_sessions s
      join public.clubs c on c.id = s.club_id and c.status in ('trial', 'active') and c.training_reminders
     where s.status = 'scheduled'
       and (s.starts_at at time zone c.timezone)::date = (p_now at time zone c.timezone)::date
       and private.session_is_open(s.id)
       and exists (select 1 from public.club_modules m where m.club_id = s.club_id and m.module_key = 'training' and m.enabled)
  ),
  candidates as (
    select se.club_id, se.id as session_id, p.id as player_id, x.user_id
      from sessions se
      join public.group_players gp on gp.group_id = se.group_id
      join public.players p on p.id = gp.player_id and p.status in ('active', 'trial')
      join lateral (
        select pg.user_id from public.player_guardians pg where pg.player_id = p.id and pg.can_manage and pg.receives_comms
        union
        select p.user_id where p.user_id is not null
      ) x on true
     where not exists (select 1 from public.session_rsvps r where r.session_id = se.id and r.player_id = p.id)
       and private.user_answers_for(x.user_id, p.id)
  ),
  claimed as (
    insert into private.training_reminders (club_id, session_id, player_id, user_id)
    select c.club_id, c.session_id, c.player_id, c.user_id from candidates c
    on conflict do nothing
    returning training_reminders.club_id, training_reminders.session_id, training_reminders.player_id, training_reminders.user_id
  )
  select cl.club_id, c.slug, b.display_name, c.timezone, s.id, s.starts_at, s.ends_at, g.name,
         nullif(concat_ws(' · ', v.name, ct.name), ''),
         p.id, p.first_name, u.id, u.email::text, pr.full_name
    from claimed cl
    join public.clubs c on c.id = cl.club_id
    join public.club_branding b on b.club_id = cl.club_id
    join public.training_sessions s on s.id = cl.session_id
    join public.groups g on g.id = s.group_id
    left join public.courts ct on ct.id = s.court_id
    left join public.venues v on v.id = coalesce(ct.venue_id, s.venue_id)
    join public.players p on p.id = cl.player_id
    join auth.users u on u.id = cl.user_id and u.email is not null and u.email_confirmed_at is not null
    left join public.profiles pr on pr.id = u.id;
end;
$$;
revoke execute on function public.cron_training_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.cron_training_reminders(timestamptz) to service_role;

-- What the answer page shows, for a signed link (server only).
create or replace function public.rsvp_link_info(p_session uuid, p_player uuid, p_user uuid)
returns table (
  club_name  text,
  slug       text,
  timezone   text,
  group_name text,
  starts_at  timestamptz,
  player_name text,
  response   public.rsvp_response,
  is_open    boolean,
  allowed    boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.display_name, c.slug, c.timezone, g.name, s.starts_at, p.first_name,
         (select r.response from public.session_rsvps r where r.session_id = s.id and r.player_id = p.id),
         private.session_is_open(s.id),
         private.user_answers_for(p_user, p.id)
           and exists (select 1 from public.group_players gp where gp.group_id = s.group_id and gp.player_id = p.id)
    from public.training_sessions s
    join public.clubs c on c.id = s.club_id
    join public.club_branding b on b.club_id = s.club_id
    join public.groups g on g.id = s.group_id
    join public.players p on p.id = p_player and p.club_id = s.club_id
   where s.id = p_session;
$$;
revoke execute on function public.rsvp_link_info(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.rsvp_link_info(uuid, uuid, uuid) to service_role;

-- The answer from a signed link (server only): the same rules as in the
-- app (the person answers for the player, the session is still open).
create or replace function public.rsvp_by_link(p_session uuid, p_player uuid, p_user uuid, p_response public.rsvp_response)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid;
begin
  select s.club_id into v_club from public.training_sessions s
   where s.id = p_session
     and exists (select 1 from public.group_players gp where gp.group_id = s.group_id and gp.player_id = p_player);
  if v_club is null or not private.user_answers_for(p_user, p_player) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if not private.session_is_open(p_session) then
    raise exception 'answers closed' using errcode = '22023';
  end if;
  insert into public.session_rsvps (club_id, session_id, player_id, response, responded_by)
  values (v_club, p_session, p_player, p_response, p_user)
  on conflict (session_id, player_id) do update
    set response = excluded.response, responded_by = excluded.responded_by, responded_at = now();
end;
$$;
revoke execute on function public.rsvp_by_link(uuid, uuid, uuid, public.rsvp_response) from public, anon, authenticated;
grant execute on function public.rsvp_by_link(uuid, uuid, uuid, public.rsvp_response) to service_role;


-- 6. The roster says who is on trial, so the coach sees «A prueba» in the list.
drop function public.session_roster(uuid);
create function public.session_roster(p_session uuid)
returns table (
  player_id   uuid,
  first_name  text,
  last_name   text,
  rsvp        public.rsvp_response,
  attendance  public.attendance_status,
  notes       text,
  trial       boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_s public.training_sessions;
begin
  select * into v_s from public.training_sessions where id = p_session;
  if not found or not private.has_module(v_s.club_id, 'training')
     or not (private.can_record_attendance(v_s.club_id, v_s.id) or private.can_manage_group_training(v_s.club_id, v_s.group_id)) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
  select p.id, p.first_name, p.last_name, r.response, a.status, a.notes, p.status = 'trial'
    from public.players p
    left join public.session_rsvps r on r.session_id = v_s.id and r.player_id = p.id
    left join public.attendance a on a.session_id = v_s.id and a.player_id = p.id
   where p.club_id = v_s.club_id
     and (
       (p.status in ('active', 'trial') and exists (select 1 from public.group_players gp where gp.group_id = v_s.group_id and gp.player_id = p.id))
       or a.player_id is not null      -- keep whoever was recorded, even if they left the group
     )
   order by p.last_name, p.first_name;
end;
$$;
revoke execute on function public.session_roster(uuid) from public, anon;
grant execute on function public.session_roster(uuid) to authenticated, service_role;

-- =====================================================================
-- 1400 · Phase 7: training and attendance
--
-- Tables and access rules exist since 0600. This migration adds:
--   * automatic sessions: saving a schedule creates the next 8 weeks;
--     a daily job keeps 8 weeks ahead (cron_generate_sessions)
--   * days without training (club_closures): no sessions are created on
--     them, existing ones are cancelled, and restored if the day is removed
--   * RSVP deadline per club (hours before the session)
--   * RSVP model "attends unless the family says no"
--   * coach hours recorded automatically when attendance is taken
--   * read models and timezone-safe RPCs for editing sessions
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Club setting: until when families can answer
-- ---------------------------------------------------------------------
alter table public.clubs
  add column rsvp_close_hours smallint not null default 0 check (rsvp_close_hours between 0 and 72);
comment on column public.clubs.rsvp_close_hours is 'Families can answer until this many hours before a session starts (0 = until it starts)';
grant update (rsvp_close_hours) on public.clubs to authenticated;

create or replace function private.session_is_open(p_session uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.training_sessions s
      join public.clubs c on c.id = s.club_id
     where s.id = p_session
       and s.status = 'scheduled'
       and s.starts_at - make_interval(hours => c.rsvp_close_hours) > now()
  );
$$;

-- ---------------------------------------------------------------------
-- 2. Sessions remember whether staff changed them by hand, and which
--    closure cancelled them.
-- ---------------------------------------------------------------------
create table public.club_closures (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  starts_on  date not null,
  ends_on    date not null,
  reason     text not null check (char_length(reason) between 1 and 120),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on - starts_on <= 366),
  unique (club_id, id)
);
create index club_closures_club_idx on public.club_closures (club_id, starts_on);

alter table public.training_sessions
  add column customized boolean not null default false,
  add column closure_id uuid,
  add foreign key (club_id, closure_id) references public.club_closures (club_id, id) on delete set null (closure_id);

alter table public.club_closures enable row level security;
create policy "club_closures: members read" on public.club_closures
  for select to authenticated using (private.has_module(club_id, 'training') and private.is_member(club_id));
create policy "club_closures: training managers write" on public.club_closures
  for all to authenticated
  using (private.has_module(club_id, 'training') and private.has_permission(club_id, 'training.manage.all'))
  with check (private.has_module(club_id, 'training') and private.has_permission(club_id, 'training.manage.all'));
revoke all on public.club_closures from anon;
grant select, insert, update, delete on public.club_closures to authenticated;
grant all on public.club_closures to service_role;
create trigger club_closures_prevent_club_change before update of club_id on public.club_closures
  for each row execute function private.prevent_club_change();
create trigger audit_club_closures after insert or update or delete on public.club_closures
  for each row execute function private.audit('full');

-- Is this calendar day closed for the club?
create or replace function private.is_closed_day(p_club uuid, p_day date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.club_closures c
                  where c.club_id = p_club and p_day between c.starts_on and c.ends_on);
$$;

-- A closure cancels the scheduled sessions of its days (in the club's
-- timezone) and gives them back if it is removed or shortened.
create or replace function private.apply_closure()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz text;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.training_sessions
       set status = 'scheduled', cancelled_reason = null, closure_id = null
     where closure_id = old.id and status = 'cancelled' and starts_at > now();
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    select timezone into v_tz from public.clubs where id = new.club_id;
    update public.training_sessions s
       set status = 'cancelled', cancelled_reason = new.reason, closure_id = new.id
     where s.club_id = new.club_id
       and s.status = 'scheduled'
       and s.starts_at > now()
       and (s.starts_at at time zone v_tz)::date between new.starts_on and new.ends_on;
    return new;
  end if;
  return old;
end;
$$;
create trigger club_closures_apply after insert or update on public.club_closures
  for each row execute function private.apply_closure();
create trigger club_closures_release before delete on public.club_closures
  for each row execute function private.apply_closure();

-- ---------------------------------------------------------------------
-- 3. Session generation
-- ---------------------------------------------------------------------
-- Core, without permission checks: callers check. Skips closed days.
create or replace function private.generate_sessions_for(p_club uuid, p_from date, p_to date, p_schedule uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz    text;
  v_count integer;
begin
  select c.timezone into v_tz from public.clubs c where c.id = p_club;
  if v_tz is null then return 0; end if;

  insert into public.training_sessions (club_id, group_id, schedule_id, starts_at, ends_at, venue_id, court_id)
  select s.club_id, s.group_id, s.id,
         (d.day + s.start_time) at time zone v_tz,
         (d.day + s.end_time) at time zone v_tz,
         s.venue_id, s.court_id
    from public.training_schedules s
    join public.groups g on g.id = s.group_id and g.active
   cross join lateral (
     select x::date as day
       from generate_series(greatest(p_from, s.valid_from)::timestamp,
                            least(p_to, coalesce(s.valid_until, p_to))::timestamp,
                            interval '1 day') as x
   ) d
   where s.club_id = p_club
     and s.active
     and (p_schedule is null or s.id = p_schedule)
     and extract(isodow from d.day) = s.weekday
     and not private.is_closed_day(s.club_id, d.day)
     and ((d.day + s.start_time) at time zone v_tz) > now()
  on conflict (schedule_id, starts_at) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Kept for the app: same checks as before (only groups the caller may manage).
create or replace function public.generate_sessions(p_club uuid, p_from date, p_to date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer := 0;
  r record;
begin
  if p_to < p_from or p_to - p_from > 120 then
    raise exception 'the range must be between 0 and 120 days' using errcode = '22023';
  end if;
  for r in select s.id, s.group_id from public.training_schedules s where s.club_id = p_club loop
    if private.has_module(p_club, 'training') and private.can_manage_group_training(p_club, r.group_id) then
      v_count := v_count + private.generate_sessions_for(p_club, p_from, p_to, r.id);
    end if;
  end loop;
  return v_count;
end;
$$;

-- Saving a schedule rebuilds its future sessions: untouched future
-- sessions without attendance are replaced by the new pattern; sessions
-- staff edited by hand or with attendance already taken are kept.
create or replace function private.schedule_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    delete from public.training_sessions s
     where s.schedule_id = old.id
       and s.starts_at > now()
       and not s.customized
       and s.status <> 'completed'
       and not exists (select 1 from public.attendance a where a.session_id = s.id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform private.generate_sessions_for(new.club_id, current_date, current_date + 56, new.id);
    return new;
  end if;
  return old;
end;
$$;
create trigger training_schedules_sync after insert or update on public.training_schedules
  for each row execute function private.schedule_changed();
create trigger training_schedules_cleanup before delete on public.training_schedules
  for each row execute function private.schedule_changed();

-- Daily job (server, secret key only): every active club, 8 weeks ahead.
create or replace function public.cron_generate_sessions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer := 0;
  r record;
begin
  for r in select c.id from public.clubs c where c.status in ('trial', 'active') loop
    if exists (select 1 from public.club_modules m where m.club_id = r.id and m.module_key = 'training' and m.enabled) then
      v_total := v_total + private.generate_sessions_for(r.id, current_date, current_date + 56);
    end if;
  end loop;
  return v_total;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Editing sessions in the club's timezone
-- ---------------------------------------------------------------------
create or replace function public.save_session(
  p_club     uuid,
  p_session  uuid,          -- null = new extra session
  p_group    uuid,
  p_day      date,
  p_start    time,
  p_end      time,
  p_venue    uuid default null,
  p_court    uuid default null,
  p_coach    uuid default null,
  p_notes    text default null
)
returns uuid
language plpgsql
security invoker            -- RLS decides who may write sessions of this group
set search_path = ''
as $$
declare
  v_tz text;
  v_id uuid;
begin
  if p_end <= p_start then
    raise exception 'the session must end after it starts' using errcode = '22023';
  end if;
  select timezone into v_tz from public.clubs where id = p_club;
  if v_tz is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_session is null then
    insert into public.training_sessions (club_id, group_id, starts_at, ends_at, venue_id, court_id, coach_member_id, notes, customized)
    values (p_club, p_group, (p_day + p_start) at time zone v_tz, (p_day + p_end) at time zone v_tz,
            p_venue, p_court, p_coach, nullif(trim(p_notes), ''), true)
    returning id into v_id;
  else
    update public.training_sessions
       set starts_at = (p_day + p_start) at time zone v_tz,
           ends_at = (p_day + p_end) at time zone v_tz,
           venue_id = p_venue, court_id = p_court, coach_member_id = p_coach,
           notes = nullif(trim(p_notes), ''), customized = true
     where id = p_session and club_id = p_club
    returning id into v_id;
  end if;
  if v_id is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Coach hours from attendance
-- ---------------------------------------------------------------------
create unique index coach_hours_one_per_session_idx on public.coach_hours (session_id, member_id) where session_id is not null;

-- When attendance is saved, a session that is under way is marked
-- completed and its coaches (the one set on the session, or else the
-- group's coaches) get its duration as worked hours.
create or replace function private.session_attendance_taken()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.training_sessions;
begin
  select * into v_s from public.training_sessions where id = new.session_id;
  -- Completed once it is under way (attendance can be taken up to an hour early).
  if v_s.status = 'scheduled' and v_s.starts_at <= now() + interval '1 hour' then
    update public.training_sessions set status = 'completed' where id = v_s.id;
  end if;
  insert into public.coach_hours (club_id, member_id, session_id, worked_on, minutes)
  select v_s.club_id, m.id, v_s.id,
         (v_s.starts_at at time zone c.timezone)::date,
         greatest(1, least(1440, (extract(epoch from (v_s.ends_at - v_s.starts_at)) / 60)::integer))
    from public.clubs c
    join public.club_members m on m.club_id = c.id and m.status = 'active'
   where c.id = v_s.club_id
     and exists (select 1 from public.club_modules cm where cm.club_id = c.id and cm.module_key = 'coaches' and cm.enabled)
     and (
       m.id = v_s.coach_member_id
       or (v_s.coach_member_id is null and m.id in (select gc.member_id from public.group_coaches gc where gc.group_id = v_s.group_id))
     )
     and m.role in ('admin', 'coach', 'assistant')
  on conflict (session_id, member_id) where session_id is not null do nothing;
  return null;
end;
$$;
create trigger attendance_taken after insert on public.attendance
  for each row execute function private.session_attendance_taken();

-- A session cancelled afterwards (by hand or by a closed day) did not
-- happen: its automatic hours go away. Hours added by hand stay.
create or replace function private.session_cancelled_hours()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.coach_hours where session_id = new.id and created_by is null;
  return null;
end;
$$;
create trigger training_sessions_cancelled_hours after update of status on public.training_sessions
  for each row when (new.status = 'cancelled' and old.status is distinct from 'cancelled')
  execute function private.session_cancelled_hours();

-- ---------------------------------------------------------------------
-- 6. Read models
-- ---------------------------------------------------------------------
-- Sessions in a range the caller can see, with what the calendar shows.
create or replace function public.club_sessions(p_club uuid, p_from timestamptz, p_to timestamptz)
returns table (
  id              uuid,
  group_id        uuid,
  group_name      text,
  starts_at       timestamptz,
  ends_at         timestamptz,
  status          public.session_status,
  cancelled_reason text,
  venue_name      text,
  court_name      text,
  coach_name      text,
  roster          integer,
  not_coming      integer,
  recorded        integer,
  present         integer,
  can_manage      boolean,
  can_record      boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select s.id, s.group_id, g.name, s.starts_at, s.ends_at, s.status, s.cancelled_reason,
         v.name, ct.name,
         (select p.full_name from public.club_members m join public.profiles p on p.id = m.user_id where m.id = s.coach_member_id),
         (select count(*)::integer from public.group_players gp join public.players pl on pl.id = gp.player_id
           where gp.group_id = s.group_id and pl.status = 'active'),
         (select count(*)::integer from public.session_rsvps r where r.session_id = s.id and r.response = 'no'),
         (select count(*)::integer from public.attendance a where a.session_id = s.id),
         (select count(*)::integer from public.attendance a where a.session_id = s.id and a.status in ('present', 'late')),
         private.can_manage_group_training(s.club_id, s.group_id),
         private.can_record_attendance(s.club_id, s.id)
    from public.training_sessions s
    join public.groups g on g.id = s.group_id
    left join public.venues v on v.id = s.venue_id
    left join public.courts ct on ct.id = s.court_id
   where s.club_id = p_club and s.starts_at >= p_from and s.starts_at < p_to
   order by s.starts_at, g.name;
$$;

-- Who is expected at a session, their answer and what was recorded.
-- For staff who can record or manage that session.
create or replace function public.session_roster(p_session uuid)
returns table (
  player_id   uuid,
  first_name  text,
  last_name   text,
  rsvp        public.rsvp_response,
  attendance  public.attendance_status,
  notes       text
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
  select p.id, p.first_name, p.last_name, r.response, a.status, a.notes
    from public.players p
    left join public.session_rsvps r on r.session_id = v_s.id and r.player_id = p.id
    left join public.attendance a on a.session_id = v_s.id and a.player_id = p.id
   where p.club_id = v_s.club_id
     and (
       (p.status = 'active' and exists (select 1 from public.group_players gp where gp.group_id = v_s.group_id and gp.player_id = p.id))
       or a.player_id is not null      -- keep whoever was recorded, even if they left the group
     )
   order by p.last_name, p.first_name;
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Grants
-- ---------------------------------------------------------------------
revoke execute on function public.cron_generate_sessions() from public, anon, authenticated;
grant execute on function public.cron_generate_sessions() to service_role;

revoke execute on function public.generate_sessions(uuid, date, date) from public, anon;
revoke execute on function public.save_session(uuid, uuid, uuid, date, time, time, uuid, uuid, uuid, text) from public, anon;
revoke execute on function public.club_sessions(uuid, timestamptz, timestamptz) from public, anon;
revoke execute on function public.session_roster(uuid) from public, anon;
grant execute on function public.generate_sessions(uuid, date, date) to authenticated, service_role;
grant execute on function public.save_session(uuid, uuid, uuid, date, time, time, uuid, uuid, uuid, text) to authenticated, service_role;
grant execute on function public.club_sessions(uuid, timestamptz, timestamptz) to authenticated, service_role;
grant execute on function public.session_roster(uuid) to authenticated, service_role;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;

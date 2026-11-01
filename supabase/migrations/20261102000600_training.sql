-- =====================================================================
-- 0600 · Training and attendance (module C "training")
-- A weekly schedule generates concrete sessions (one row per session),
-- so a single session can be cancelled, moved or added.
-- RSVP ("I'll come") is separate from real attendance, as in Auria.
-- =====================================================================

create type public.session_status as enum ('scheduled', 'cancelled', 'completed');
create type public.rsvp_response as enum ('yes', 'no');
create type public.attendance_status as enum ('present', 'absent', 'excused', 'late');

create table public.training_schedules (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null,
  group_id    uuid not null,
  weekday     smallint not null check (weekday between 1 and 7),  -- ISO: 1 = Monday
  start_time  time not null,
  end_time    time not null,
  venue_id    uuid,
  court_id    uuid,
  valid_from  date not null default current_date,
  valid_until date,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  check (end_time > start_time),
  check (valid_until is null or valid_until >= valid_from),
  foreign key (club_id, group_id) references public.groups (club_id, id) on delete cascade,
  foreign key (club_id, venue_id) references public.venues (club_id, id),
  foreign key (club_id, court_id) references public.courts (club_id, id),
  unique (club_id, id)
);

create table public.training_sessions (
  id               uuid primary key default gen_random_uuid(),
  club_id          uuid not null,
  group_id         uuid not null,
  schedule_id      uuid,
  starts_at        timestamptz not null,
  ends_at          timestamptz not null,
  venue_id         uuid,
  court_id         uuid,
  coach_member_id  uuid,
  status           public.session_status not null default 'scheduled',
  notes            text check (notes is null or char_length(notes) <= 500),
  cancelled_reason text check (cancelled_reason is null or char_length(cancelled_reason) <= 200),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (club_id, group_id) references public.groups (club_id, id) on delete cascade,
  foreign key (club_id, schedule_id) references public.training_schedules (club_id, id) on delete set null (schedule_id),
  foreign key (club_id, venue_id) references public.venues (club_id, id),
  foreign key (club_id, court_id) references public.courts (club_id, id),
  foreign key (club_id, coach_member_id) references public.club_members (club_id, id) on delete set null (coach_member_id),
  unique (schedule_id, starts_at),   -- makes generation idempotent
  unique (club_id, id)
);

create index training_sessions_group_idx on public.training_sessions (group_id, starts_at);
create index training_sessions_club_idx on public.training_sessions (club_id, starts_at);

create trigger training_sessions_set_updated_at before update on public.training_sessions
  for each row execute function private.set_updated_at();

create table public.session_rsvps (
  club_id      uuid not null,
  session_id   uuid not null,
  player_id    uuid not null,
  response     public.rsvp_response not null,
  responded_by uuid references public.profiles (id) on delete set null,
  responded_at timestamptz not null default now(),
  primary key (session_id, player_id),
  foreign key (club_id, session_id) references public.training_sessions (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);

create table public.attendance (
  club_id     uuid not null,
  session_id  uuid not null,
  player_id   uuid not null,
  status      public.attendance_status not null,
  notes       text check (notes is null or char_length(notes) <= 280),
  recorded_by uuid references public.profiles (id) on delete set null,
  recorded_at timestamptz not null default now(),
  primary key (session_id, player_id),
  foreign key (club_id, session_id) references public.training_sessions (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);

create index attendance_player_idx on public.attendance (player_id);

-- coach_hours (0500) can now point at a session.
alter table public.coach_hours
  add foreign key (club_id, session_id) references public.training_sessions (club_id, id) on delete set null (session_id);

-- =====================================================================
-- Helpers
-- =====================================================================
create or replace function private.can_manage_group_training(p_club uuid, p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission(p_club, 'training.manage.all')
      or (private.has_permission(p_club, 'training.manage.assigned') and private.coaches_group(p_club, p_group));
$$;

create or replace function private.session_group(p_session uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select group_id from public.training_sessions where id = p_session;
$$;

create or replace function private.can_record_attendance(p_club uuid, p_session uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission(p_club, 'attendance.record.all')
      or (private.has_permission(p_club, 'attendance.record.assigned')
          and private.coaches_group(p_club, private.session_group(p_session)));
$$;

-- RSVPs can only be given for sessions that have not started yet.
create or replace function private.session_is_open(p_session uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.training_sessions s
     where s.id = p_session and s.status = 'scheduled' and s.starts_at > now()
  );
$$;

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.training_schedules enable row level security;
alter table public.training_sessions  enable row level security;
alter table public.session_rsvps      enable row level security;
alter table public.attendance         enable row level security;

create policy "training_schedules: read by group scope" on public.training_schedules
  for select to authenticated
  using (private.has_module(club_id, 'training') and private.can_see_group(club_id, group_id));
create policy "training_schedules: managers or assigned coaches write" on public.training_schedules
  for all to authenticated
  using (private.has_module(club_id, 'training') and private.can_manage_group_training(club_id, group_id))
  with check (private.has_module(club_id, 'training') and private.can_manage_group_training(club_id, group_id));

create policy "training_sessions: read by group scope" on public.training_sessions
  for select to authenticated
  using (private.has_module(club_id, 'training') and private.can_see_group(club_id, group_id));
create policy "training_sessions: managers or assigned coaches write" on public.training_sessions
  for all to authenticated
  using (private.has_module(club_id, 'training') and private.can_manage_group_training(club_id, group_id))
  with check (private.has_module(club_id, 'training') and private.can_manage_group_training(club_id, group_id));

create policy "session_rsvps: read" on public.session_rsvps
  for select to authenticated
  using (
    private.has_module(club_id, 'training')
    and (private.can_see_player(club_id, player_id) or private.can_record_attendance(club_id, session_id))
  );
create policy "session_rsvps: family answers before the session" on public.session_rsvps
  for all to authenticated
  using (
    private.has_module(club_id, 'training')
    and private.is_family_of(player_id, true)
    and private.session_is_open(session_id)
  )
  with check (
    private.has_module(club_id, 'training')
    and private.is_family_of(player_id, true)
    and private.session_is_open(session_id)
    and responded_by = (select auth.uid())
  );

create policy "attendance: read by player scope" on public.attendance
  for select to authenticated
  using (private.has_module(club_id, 'training') and private.can_see_player(club_id, player_id));
create policy "attendance: staff record" on public.attendance
  for all to authenticated
  using (
    private.has_module(club_id, 'training')
    and private.can_record_attendance(club_id, session_id)
    and private.can_see_player(club_id, player_id)
  )
  with check (
    private.has_module(club_id, 'training')
    and private.can_record_attendance(club_id, session_id)
    and private.can_see_player(club_id, player_id)
    and recorded_by = (select auth.uid())
  );

-- =====================================================================
-- Session generation · creates sessions from active schedules in the
-- club's own timezone. Idempotent: running it twice adds nothing.
-- SECURITY INVOKER: only groups the caller may manage are generated.
-- =====================================================================
create or replace function public.generate_sessions(p_club uuid, p_from date, p_to date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tz    text;
  v_count integer;
begin
  if p_to < p_from or p_to - p_from > 120 then
    raise exception 'the range must be between 0 and 120 days' using errcode = '22023';
  end if;

  select c.timezone into v_tz from public.clubs c where c.id = p_club;
  if v_tz is null then
    raise exception 'club not found' using errcode = '42501';
  end if;

  insert into public.training_sessions (club_id, group_id, schedule_id, starts_at, ends_at, venue_id, court_id)
  select s.club_id, s.group_id, s.id,
         (d.day + s.start_time) at time zone v_tz,
         (d.day + s.end_time) at time zone v_tz,
         s.venue_id, s.court_id
    from public.training_schedules s
   cross join lateral (
     select g::date as day
       from generate_series(greatest(p_from, s.valid_from)::timestamp,
                            least(p_to, coalesce(s.valid_until, p_to))::timestamp,
                            interval '1 day') as g
   ) d
   where s.club_id = p_club
     and s.active
     and extract(isodow from d.day) = s.weekday
     and private.can_manage_group_training(s.club_id, s.group_id)
  on conflict (schedule_id, starts_at) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

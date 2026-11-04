-- =====================================================================
-- 1800 · Phase 10b: court bookings (module "bookings", premium)
--   * per-club rules: opening hours, slot length, longest booking, how
--     far ahead, how many at once, how late one can cancel;
--   * members (families, players, staff) book within the rules; the
--     club (bookings.manage) books for others and blocks courts;
--   * training sessions on a court block it automatically;
--   * two bookings can never overlap on a court (exclusion constraint);
--   * other people's bookings show as "occupied", without names.
-- The module is activated per club from the platform.
-- =====================================================================

create extension if not exists btree_gist with schema extensions;

update public.modules set is_available = true, description = 'Calendario por pista, normas del club y bloqueos' where key = 'bookings';

insert into public.permissions (key, description, assignable)
values ('bookings.manage', 'Gestionar reservas: normas, bloqueos y reservas de otros', true)
on conflict (key) do nothing;
insert into public.role_permissions (role_key, permission_key) values ('admin', 'bookings.manage') on conflict do nothing;

-- ---------------------------------------------------------------------
-- 1. Rules
-- ---------------------------------------------------------------------
create table public.booking_settings (
  club_id              uuid primary key references public.clubs (id) on delete cascade,
  open_time            time not null default '08:00',
  close_time           time not null default '23:00',
  slot_minutes         integer not null default 60 check (slot_minutes in (30, 45, 60, 90)),
  max_minutes          integer not null default 90 check (max_minutes between 30 and 240),
  days_ahead           integer not null default 7 check (days_ahead between 1 and 60),
  max_active           integer not null default 2 check (max_active between 1 and 20),
  cancel_hours         integer not null default 2 check (cancel_hours between 0 and 72),
  members_can_book     boolean not null default true,
  updated_at           timestamptz not null default now(),
  check (close_time > open_time),
  check (max_minutes >= slot_minutes)
);

insert into public.booking_settings (club_id) select id from public.clubs on conflict do nothing;

create or replace function private.club_booking_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.booking_settings (club_id) values (new.id) on conflict do nothing;
  return null;
end;
$$;
create trigger clubs_booking_settings after insert on public.clubs
  for each row execute function private.club_booking_settings();

create trigger booking_settings_set_updated_at before update on public.booking_settings
  for each row execute function private.set_updated_at();
create trigger booking_settings_prevent_club_change before update of club_id on public.booking_settings
  for each row execute function private.prevent_club_change();
create trigger audit_booking_settings after insert or update or delete on public.booking_settings
  for each row execute function private.audit('full');

alter table public.booking_settings enable row level security;
create policy "booking_settings: members read" on public.booking_settings
  for select to authenticated using (private.has_module(club_id, 'bookings') and private.is_member(club_id));
create policy "booking_settings: managers update" on public.booking_settings
  for update to authenticated
  using (private.has_module(club_id, 'bookings') and private.has_permission(club_id, 'bookings.manage'))
  with check (private.has_module(club_id, 'bookings') and private.has_permission(club_id, 'bookings.manage'));
revoke all on public.booking_settings from anon, authenticated;
grant select on public.booking_settings to authenticated;
grant update (open_time, close_time, slot_minutes, max_minutes, days_ahead, max_active, cancel_hours, members_can_book)
  on public.booking_settings to authenticated;
grant all on public.booking_settings to service_role;

-- ---------------------------------------------------------------------
-- 2. Bookings
-- ---------------------------------------------------------------------
create type public.booking_kind as enum ('member', 'club', 'block');
create type public.booking_status as enum ('confirmed', 'cancelled');

create table public.court_bookings (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  court_id     uuid not null,
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  kind         public.booking_kind not null default 'member',
  booked_by    uuid references public.profiles (id) on delete set null,
  title        text check (title is null or char_length(title) <= 80),
  note         text check (note is null or char_length(note) <= 200),
  status       public.booking_status not null default 'confirmed',
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  unique (club_id, id),
  foreign key (club_id, court_id) references public.courts (club_id, id) on delete cascade,
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '12 hours'),
  -- Two confirmed bookings never overlap on the same court.
  constraint court_bookings_no_overlap exclude using gist (
    court_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status = 'confirmed')
);
create index court_bookings_day_idx on public.court_bookings (club_id, starts_at);
create index court_bookings_user_idx on public.court_bookings (booked_by, starts_at) where status = 'confirmed';

create trigger court_bookings_prevent_club_change before update of club_id on public.court_bookings
  for each row execute function private.prevent_club_change();
create trigger audit_court_bookings after insert or update or delete on public.court_bookings
  for each row execute function private.audit('full');

alter table public.court_bookings enable row level security;
-- Direct reads: your own bookings, or all of them for the club's managers.
-- The shared calendar goes through court_day(), which hides names.
create policy "court_bookings: own or managers" on public.court_bookings
  for select to authenticated
  using (
    private.has_module(club_id, 'bookings')
    and (booked_by = (select auth.uid()) or private.has_permission(club_id, 'bookings.manage'))
  );
revoke all on public.court_bookings from anon, authenticated;
grant select on public.court_bookings to authenticated;
grant all on public.court_bookings to service_role;

-- ---------------------------------------------------------------------
-- 3. Booking, blocking, cancelling (all checks in one place)
-- ---------------------------------------------------------------------
-- Is the court free for [p_from, p_to)? Training sessions on the court count.
create or replace function private.court_is_free(p_court uuid, p_from timestamptz, p_to timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
           select 1 from public.court_bookings b
            where b.court_id = p_court and b.status = 'confirmed'
              and tstzrange(b.starts_at, b.ends_at) && tstzrange(p_from, p_to))
     and not exists (
           select 1 from public.training_sessions s
            where s.court_id = p_court and s.status <> 'cancelled'
              and tstzrange(s.starts_at, s.ends_at) && tstzrange(p_from, p_to));
$$;

create or replace function public.book_court(
  p_club    uuid,
  p_court   uuid,
  p_starts  timestamptz,
  p_minutes integer,
  p_kind    public.booking_kind default 'member',
  p_title   text default null,
  p_note    text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  s        public.booking_settings;
  v_tz     text;
  v_local  timestamp;
  v_end    timestamptz := p_starts + make_interval(mins => p_minutes);
  v_manage boolean;
  v_id     uuid;
begin
  if not (private.has_module(p_club, 'bookings') and private.is_member(p_club)) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if not exists (select 1 from public.courts c join public.venues v on v.id = c.venue_id
                  where c.id = p_court and c.club_id = p_club and c.active and v.active) then
    raise exception 'court not found' using errcode = 'P0002';
  end if;
  v_manage := private.has_permission(p_club, 'bookings.manage');
  select * into s from public.booking_settings where club_id = p_club;
  select c.timezone into v_tz from public.clubs c where c.id = p_club;
  v_local := p_starts at time zone v_tz;

  if p_minutes is null or p_minutes < 15 or p_minutes > 720 then
    raise exception 'invalid booking length' using errcode = '22023';
  end if;
  if p_starts < now() - interval '5 minutes' then
    raise exception 'bookings must be in the future' using errcode = '22023';
  end if;

  if p_kind <> 'member' then
    -- Club bookings and blocks: managers only, no member rules.
    if not v_manage then
      raise exception 'not authorized' using errcode = '42501';
    end if;
    if nullif(trim(p_title), '') is null then
      raise exception 'a club booking needs a title' using errcode = '22023';
    end if;
  elsif not v_manage then
    if not s.members_can_book then
      raise exception 'bookings are made by the club' using errcode = '42501';
    end if;
    if p_minutes % s.slot_minutes <> 0 or p_minutes > s.max_minutes then
      raise exception 'invalid booking length' using errcode = '22023';
    end if;
    if v_local::time < s.open_time or (v_local + make_interval(mins => p_minutes))::time > s.close_time
       or (v_local + make_interval(mins => p_minutes))::date <> v_local::date then
      raise exception 'outside opening hours' using errcode = '22023';
    end if;
    if (extract(epoch from (v_local::time - s.open_time)) / 60)::integer % s.slot_minutes <> 0 then
      raise exception 'bookings start on the slot grid' using errcode = '22023';
    end if;
    if v_local::date > (now() at time zone v_tz)::date + s.days_ahead then
      raise exception 'too far ahead' using errcode = '22023';
    end if;
    if (select count(*) from public.court_bookings b
         where b.club_id = p_club and b.booked_by = auth.uid() and b.status = 'confirmed' and b.ends_at > now()) >= s.max_active then
      raise exception 'too many active bookings' using errcode = '22023';
    end if;
  end if;

  if not private.court_is_free(p_court, p_starts, v_end) then
    raise exception 'the court is busy' using errcode = '23P01';
  end if;

  insert into public.court_bookings (club_id, court_id, starts_at, ends_at, kind, booked_by, title, note)
  values (p_club, p_court, p_starts, v_end, p_kind, auth.uid(),
          case when p_kind = 'member' then null else left(trim(p_title), 80) end,
          nullif(left(trim(coalesce(p_note, '')), 200), ''))
  returning id into v_id;
  return v_id;
exception
  when exclusion_violation then
    raise exception 'the court is busy' using errcode = '23P01';
end;
$$;

create or replace function public.cancel_booking(p_booking uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.court_bookings;
  v_hours integer;
begin
  select * into b from public.court_bookings where id = p_booking;
  if b.id is null or not private.has_module(b.club_id, 'bookings') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if not private.has_permission(b.club_id, 'bookings.manage') then
    if b.booked_by is distinct from auth.uid() or b.kind <> 'member' then
      raise exception 'not authorized' using errcode = '42501';
    end if;
    select cancel_hours into v_hours from public.booking_settings where club_id = b.club_id;
    if b.starts_at < now() + make_interval(hours => coalesce(v_hours, 0)) then
      raise exception 'too late to cancel' using errcode = '22023';
    end if;
  end if;
  update public.court_bookings
     set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid()
   where id = p_booking and status = 'confirmed';
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Read models
-- ---------------------------------------------------------------------
-- Everything on the club's courts during one local day. Members see
-- other people's bookings only as "Reservada"; managers see who.
create or replace function public.court_day(p_club uuid, p_day date)
returns table (
  court_id   uuid,
  starts_at  timestamptz,
  ends_at    timestamptz,
  kind       text,
  label      text,
  mine       boolean,
  booking_id uuid,
  booker     text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz     text;
  v_from   timestamptz;
  v_to     timestamptz;
  v_manage boolean;
begin
  if not (private.has_module(p_club, 'bookings') and private.is_member(p_club)) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  select c.timezone into v_tz from public.clubs c where c.id = p_club;
  v_from := (p_day::timestamp) at time zone v_tz;
  v_to := ((p_day + 1)::timestamp) at time zone v_tz;
  v_manage := private.has_permission(p_club, 'bookings.manage');

  return query
    select b.court_id, b.starts_at, b.ends_at, b.kind::text,
           case when b.kind = 'member' then 'Reservada' else b.title end,
           b.booked_by = auth.uid(),
           case when v_manage or b.booked_by = auth.uid() then b.id end,
           case when v_manage then coalesce(nullif(pr.full_name, ''), 'Miembro') end
      from public.court_bookings b
      left join public.profiles pr on pr.id = b.booked_by
     where b.club_id = p_club and b.status = 'confirmed'
       and b.starts_at < v_to and b.ends_at > v_from
    union all
    select s.court_id, s.starts_at, s.ends_at, 'training', 'Entrenamiento · ' || g.name, false, null::uuid, null::text
      from public.training_sessions s
      join public.groups g on g.id = s.group_id
     where s.club_id = p_club and s.court_id is not null and s.status <> 'cancelled'
       and s.starts_at < v_to and s.ends_at > v_from
     order by 1, 2;
end;
$$;

create or replace function public.my_bookings(p_club uuid)
returns table (id uuid, court_id uuid, court_name text, venue_name text, starts_at timestamptz, ends_at timestamptz, note text, can_cancel boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select b.id, b.court_id, c.name, v.name, b.starts_at, b.ends_at, b.note,
         b.starts_at >= now() + make_interval(hours => coalesce((select s.cancel_hours from public.booking_settings s where s.club_id = b.club_id), 0))
    from public.court_bookings b
    join public.courts c on c.id = b.court_id
    join public.venues v on v.id = c.venue_id
   where b.club_id = p_club and b.booked_by = auth.uid() and b.status = 'confirmed' and b.kind = 'member' and b.ends_at > now()
   order by b.starts_at;
$$;

-- ---------------------------------------------------------------------
-- 5. Grants
-- ---------------------------------------------------------------------
revoke execute on function public.book_court(uuid, uuid, timestamptz, integer, public.booking_kind, text, text) from public, anon;
revoke execute on function public.cancel_booking(uuid) from public, anon;
revoke execute on function public.court_day(uuid, date) from public, anon;
revoke execute on function public.my_bookings(uuid) from public, anon;
grant execute on function public.book_court(uuid, uuid, timestamptz, integer, public.booking_kind, text, text) to authenticated, service_role;
grant execute on function public.cancel_booking(uuid) to authenticated, service_role;
grant execute on function public.court_day(uuid, date) to authenticated, service_role;
grant execute on function public.my_bookings(uuid) to authenticated, service_role;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;

-- R2 · The player file, as the club asked (PDF «App oficial Auria»).
--
--   * «A prueba» (player_status 'trial', previous migration): someone who
--     came to try. They are on the group's lists and attendance like any
--     other player, but get no monthly charges and no family invitation
--     until «Confirmar alta» makes them active.
--   * player_notes: the coaches' observations about a player. Staff who
--     can see the player read and write them; families never see them.
--     Authors (and the admin) can delete their own notes.

-- 1. Players on trial are expected at their group's sessions.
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
           where gp.group_id = s.group_id and pl.status in ('active', 'trial')),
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
       (p.status in ('active', 'trial') and exists (select 1 from public.group_players gp where gp.group_id = v_s.group_id and gp.player_id = p.id))
       or a.player_id is not null      -- keep whoever was recorded, even if they left the group
     )
   order by p.last_name, p.first_name;
end;
$$;


-- 2. Coaches' observations.
create table public.player_notes (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null,
  player_id  uuid not null,
  author_id  uuid references public.profiles (id) on delete set null,
  body       text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  unique (club_id, id)
);
create index player_notes_player_idx on public.player_notes (player_id, created_at desc);

create trigger player_notes_prevent_club_change before update of club_id on public.player_notes
  for each row execute function private.prevent_club_change();

-- Staff who can see the player: all players (admin) or the ones they coach.
create or replace function private.staff_sees_player(p_club uuid, p_player uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission(p_club, 'players.read.all')
      or (private.has_permission(p_club, 'players.read.assigned') and private.coaches_player(p_club, p_player));
$$;

alter table public.player_notes enable row level security;
create policy "player_notes: staff in scope read" on public.player_notes
  for select to authenticated
  using (private.has_module(club_id, 'players') and private.staff_sees_player(club_id, player_id));
create policy "player_notes: staff in scope write their own" on public.player_notes
  for insert to authenticated
  with check (private.has_module(club_id, 'players') and private.staff_sees_player(club_id, player_id)
              and author_id = (select auth.uid()));
create policy "player_notes: author or admin delete" on public.player_notes
  for delete to authenticated
  using (private.has_module(club_id, 'players')
         and (author_id = (select auth.uid()) or private.has_permission(club_id, 'players.write')));

revoke all on public.player_notes from anon, authenticated;
grant select, insert, delete on public.player_notes to authenticated;
grant all on public.player_notes to service_role;
revoke execute on function private.staff_sees_player(uuid, uuid) from public, anon;
grant execute on function private.staff_sees_player(uuid, uuid) to authenticated, service_role;

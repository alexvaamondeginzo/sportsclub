-- =====================================================================
-- 1700 · Phase 10a: club announcements (module "comms")
--   * who has read each announcement (each person marks their own);
--   * the intended audience, so senders see "read by X of Y";
--   * pinned announcements (club-wide senders only);
--   * read models: my feed, my unread count.
-- In-app only for now; e-mail delivery arrives with the domain (phase 12).
-- =====================================================================

alter table public.announcements add column pinned boolean not null default false;

-- ---------------------------------------------------------------------
-- 1. Reads
-- ---------------------------------------------------------------------
create table public.announcement_reads (
  club_id         uuid not null,
  announcement_id uuid not null,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  read_at         timestamptz not null default now(),
  primary key (announcement_id, user_id),
  foreign key (club_id, announcement_id) references public.announcements (club_id, id) on delete cascade
);
create index announcement_reads_user_idx on public.announcement_reads (user_id, club_id);

create trigger announcement_reads_prevent_club_change before update of club_id on public.announcement_reads
  for each row execute function private.prevent_club_change();

alter table public.announcement_reads enable row level security;
create policy "announcement_reads: own" on public.announcement_reads
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "announcement_reads: senders see who read theirs" on public.announcement_reads
  for select to authenticated
  using (
    private.has_module(club_id, 'comms')
    and (private.is_announcement_author(announcement_id) or private.has_permission(club_id, 'comms.send.all'))
  );
create policy "announcement_reads: mark own as read" on public.announcement_reads
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.has_module(club_id, 'comms')
    and private.can_read_announcement(club_id, announcement_id)
  );
revoke all on public.announcement_reads from anon, authenticated;
grant select, insert on public.announcement_reads to authenticated;
grant all on public.announcement_reads to service_role;

-- ---------------------------------------------------------------------
-- 2. Pinning: only club-wide senders, only that column
-- ---------------------------------------------------------------------
create policy "announcements: club-wide senders pin" on public.announcements
  for update to authenticated
  using (private.has_module(club_id, 'comms') and private.has_permission(club_id, 'comms.send.all'))
  with check (private.has_module(club_id, 'comms') and private.has_permission(club_id, 'comms.send.all'));
revoke update on public.announcements from authenticated;
grant update (pinned) on public.announcements to authenticated;

-- ---------------------------------------------------------------------
-- 3. Audience: the people an announcement is meant for
--    club   → every active member
--    role   → active members with that role
--    group  → its coaches and the families (and own accounts) of its players
--    player → the family (and own account) and the player's coaches
-- ---------------------------------------------------------------------
create or replace function private.announcement_audience(p_announcement uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  with a as (
    select an.id, an.club_id from public.announcements an where an.id = p_announcement
  ), t as (
    select tg.* from public.announcement_targets tg join a on a.id = tg.announcement_id
  ), active as (
    select distinct cm.user_id from public.club_members cm join a on a.club_id = cm.club_id where cm.status = 'active'
  ), wanted as (
    select cm.user_id from public.club_members cm join a on a.club_id = cm.club_id
     where cm.status = 'active' and exists (select 1 from t where t.kind = 'club')
    union
    select cm.user_id from public.club_members cm join a on a.club_id = cm.club_id
      join t on t.kind = 'role' and t.role_key = cm.role
     where cm.status = 'active'
    union
    select cm.user_id from t
      join public.group_coaches gc on t.kind = 'group' and gc.group_id = t.group_id
      join public.club_members cm on cm.id = gc.member_id
    union
    select pg.user_id from t
      join public.group_players gp on t.kind = 'group' and gp.group_id = t.group_id
      join public.player_guardians pg on pg.player_id = gp.player_id
    union
    select pl.user_id from t
      join public.group_players gp on t.kind = 'group' and gp.group_id = t.group_id
      join public.players pl on pl.id = gp.player_id
     where pl.user_id is not null
    union
    select pg.user_id from t join public.player_guardians pg on t.kind = 'player' and pg.player_id = t.player_id
    union
    select pl.user_id from t join public.players pl on t.kind = 'player' and pl.id = t.player_id where pl.user_id is not null
    union
    select cm.user_id from t
      join public.group_players gp on t.kind = 'player' and gp.player_id = t.player_id
      join public.group_coaches gc on gc.group_id = gp.group_id
      join public.club_members cm on cm.id = gc.member_id
  )
  select w.user_id from wanted w where w.user_id in (select user_id from active);
$$;

-- ---------------------------------------------------------------------
-- 4. Read models
-- ---------------------------------------------------------------------
-- The caller's feed: what they may read, newest (and pinned) first.
create or replace function public.my_announcements(p_club uuid, p_limit integer default 50)
returns table (
  id           uuid,
  title        text,
  body         text,
  published_at timestamptz,
  pinned       boolean,
  author_name  text,
  read_at      timestamptz,
  mine         boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.title, a.body, a.published_at, a.pinned,
         coalesce(nullif(pr.full_name, ''), 'El club'),
         r.read_at,
         a.author_id = auth.uid()
    from public.announcements a
    left join public.profiles pr on pr.id = a.author_id
    left join public.announcement_reads r on r.announcement_id = a.id and r.user_id = auth.uid()
   where a.club_id = p_club
   order by a.pinned desc, a.published_at desc
   limit least(greatest(p_limit, 1), 200);
$$;

create or replace function public.my_unread_announcements(p_club uuid)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::integer
    from public.announcements a
   where a.club_id = p_club
     and coalesce(a.author_id <> auth.uid(), true)
     and not exists (select 1 from public.announcement_reads r where r.announcement_id = a.id and r.user_id = auth.uid());
$$;

-- For the author and club-wide senders: everyone it is meant for, and
-- whether they have read it.
create or replace function public.announcement_readers(p_announcement uuid)
returns table (user_id uuid, full_name text, email text, read_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_club uuid;
begin
  select a.club_id into v_club from public.announcements a where a.id = p_announcement;
  if v_club is null
     or not private.has_module(v_club, 'comms')
     or not (private.is_announcement_author(p_announcement) or private.has_permission(v_club, 'comms.send.all')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
    select au.user_id, coalesce(nullif(pr.full_name, ''), ''), u.email::text, r.read_at
      from (select distinct x.user_id from private.announcement_audience(p_announcement) x) au
      join public.profiles pr on pr.id = au.user_id
      join auth.users u on u.id = au.user_id
      left join public.announcement_reads r on r.announcement_id = p_announcement and r.user_id = au.user_id
     order by r.read_at is null desc, pr.full_name;
end;
$$;

-- Marking as read: idempotent; RLS on the insert checks the caller may read it.
create or replace function public.mark_announcement_read(p_announcement uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.announcement_reads (club_id, announcement_id, user_id)
  select a.club_id, a.id, auth.uid() from public.announcements a where a.id = p_announcement
  on conflict do nothing;
$$;

-- ---------------------------------------------------------------------
-- 5. Grants
-- ---------------------------------------------------------------------
revoke execute on function public.my_announcements(uuid, integer) from public, anon;
revoke execute on function public.my_unread_announcements(uuid) from public, anon;
revoke execute on function public.announcement_readers(uuid) from public, anon;
revoke execute on function public.mark_announcement_read(uuid) from public, anon;
grant execute on function public.my_announcements(uuid, integer) to authenticated, service_role;
grant execute on function public.my_unread_announcements(uuid) to authenticated, service_role;
grant execute on function public.announcement_readers(uuid) to authenticated, service_role;
grant execute on function public.mark_announcement_read(uuid) to authenticated, service_role;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;

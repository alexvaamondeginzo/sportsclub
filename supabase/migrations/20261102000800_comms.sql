-- =====================================================================
-- 0800 · Communications (module H "comms", minimal MVP version)
-- An announcement has one or more targets: the whole club, a role, a
-- group or a single player (reaching their family). Who can read it is
-- decided in the database, not by filtering a feed in the browser.
-- =====================================================================

create type public.announcement_target_kind as enum ('club', 'role', 'group', 'player');

create table public.announcements (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  author_id    uuid references public.profiles (id) on delete set null,
  title        text not null check (char_length(title) between 1 and 140),
  body         text not null check (char_length(body) between 1 and 5000),
  published_at timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  unique (club_id, id)
);

create index announcements_club_idx on public.announcements (club_id, published_at desc);

create table public.announcement_targets (
  id              uuid primary key default gen_random_uuid(),
  club_id         uuid not null,
  announcement_id uuid not null,
  kind            public.announcement_target_kind not null,
  role_key        text references public.roles (key),
  group_id        uuid,
  player_id       uuid,
  foreign key (club_id, announcement_id) references public.announcements (club_id, id) on delete cascade,
  foreign key (club_id, group_id) references public.groups (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  check (
    (kind = 'club'   and role_key is null and group_id is null and player_id is null) or
    (kind = 'role'   and role_key is not null and group_id is null and player_id is null) or
    (kind = 'group'  and group_id is not null and role_key is null and player_id is null) or
    (kind = 'player' and player_id is not null and role_key is null and group_id is null)
  )
);

create index announcement_targets_announcement_idx on public.announcement_targets (announcement_id);

-- Web Push subscriptions (per user, not per club). Reused from Auria.
create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  endpoint   text not null unique check (endpoint ~ '^https://'),
  p256dh     text not null,
  auth       text not null,
  user_agent text check (user_agent is null or char_length(user_agent) <= 300),
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- =====================================================================
-- Helpers
-- =====================================================================
create or replace function private.is_announcement_author(p_announcement uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.announcements a where a.id = p_announcement and a.author_id = auth.uid());
$$;

create or replace function private.can_read_announcement(p_club uuid, p_announcement uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_member(p_club) and (
    private.is_announcement_author(p_announcement)
    or private.has_permission(p_club, 'comms.send.all')
    or exists (
      select 1 from public.announcement_targets t
       where t.announcement_id = p_announcement
         and (
           t.kind = 'club'
           or (t.kind = 'role' and private.has_role(p_club, array[t.role_key]))
           or (t.kind = 'group' and private.can_see_group(p_club, t.group_id))
           or (t.kind = 'player' and (private.is_family_of(t.player_id) or private.coaches_player(p_club, t.player_id)))
         )
    )
  );
$$;

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.announcements        enable row level security;
alter table public.announcement_targets enable row level security;
alter table public.push_subscriptions   enable row level security;

-- author_id is checked on the row itself: a lookup inside a helper
-- cannot see a row inserted by the same statement (insert … returning).
create policy "announcements: read when targeted" on public.announcements
  for select to authenticated
  using (
    private.has_module(club_id, 'comms')
    and private.is_member(club_id)
    and (author_id = (select auth.uid()) or private.can_read_announcement(club_id, id))
  );
create policy "announcements: senders create" on public.announcements
  for insert to authenticated
  with check (
    private.has_module(club_id, 'comms')
    and author_id = (select auth.uid())
    and (private.has_permission(club_id, 'comms.send.all') or private.has_permission(club_id, 'comms.send.assigned'))
  );
create policy "announcements: author or managers delete" on public.announcements
  for delete to authenticated
  using (
    private.has_module(club_id, 'comms')
    and (author_id = (select auth.uid()) or private.has_permission(club_id, 'comms.send.all'))
  );

create policy "announcement_targets: read with the announcement" on public.announcement_targets
  for select to authenticated
  using (private.has_module(club_id, 'comms') and private.can_read_announcement(club_id, announcement_id));
-- Club-wide and role targets need comms.send.all; coaches may target
-- only their own groups or players they coach.
create policy "announcement_targets: author adds allowed targets" on public.announcement_targets
  for insert to authenticated
  with check (
    private.has_module(club_id, 'comms')
    and private.is_announcement_author(announcement_id)
    and (
      private.has_permission(club_id, 'comms.send.all')
      or (kind = 'group' and private.has_permission(club_id, 'comms.send.assigned') and private.coaches_group(club_id, group_id))
      or (kind = 'player' and private.has_permission(club_id, 'comms.send.assigned') and private.coaches_player(club_id, player_id))
    )
  );

-- =====================================================================
-- Posting an announcement and its targets atomically. SECURITY INVOKER:
-- the policies above decide what the caller may send and to whom.
-- p_targets: [{"kind":"club"} | {"kind":"role","role_key":"guardian"} |
--             {"kind":"group","group_id":"…"} | {"kind":"player","player_id":"…"}]
-- =====================================================================
create or replace function public.post_announcement(
  p_club    uuid,
  p_title   text,
  p_body    text,
  p_targets jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if jsonb_typeof(p_targets) <> 'array' or jsonb_array_length(p_targets) = 0 then
    raise exception 'an announcement needs at least one target' using errcode = '22023';
  end if;

  insert into public.announcements (club_id, author_id, title, body)
  values (p_club, auth.uid(), p_title, p_body)
  returning id into v_id;

  insert into public.announcement_targets (club_id, announcement_id, kind, role_key, group_id, player_id)
  select p_club, v_id,
         (t ->> 'kind')::public.announcement_target_kind,
         t ->> 'role_key',
         (t ->> 'group_id')::uuid,
         (t ->> 'player_id')::uuid
    from jsonb_array_elements(p_targets) as t;

  return v_id;
end;
$$;

create policy "push_subscriptions: own" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

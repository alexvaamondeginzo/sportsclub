-- =====================================================================
-- Encuestas y votaciones.
--   Una encuesta va siempre dentro de un aviso: así hereda a quién va
--   (todo el club, un rol, unos grupos o unos jugadores), el aviso al
--   móvil y el correo. Quien puede leer el aviso puede votar.
--   * Una opción o varias; anónima (solo recuentos) o con nombres (la ve
--     quien envió el aviso y la directiva); con fecha de cierre o abierta
--     hasta que el autor la cierre.
--   * Cada cuenta vota una vez y puede cambiar su voto mientras siga
--     abierta. Los recuentos los ve quien ya ha votado, todos cuando se
--     cierra y siempre quien la creó o la directiva.
--   * Los votos no se leen ni escriben directamente: solo por funciones.
-- =====================================================================

create table public.announcement_polls (
  announcement_id uuid primary key,
  club_id         uuid not null,
  question        text not null check (char_length(btrim(question)) between 1 and 200),
  multiple        boolean not null default false,
  anonymous       boolean not null default true,
  closes_at       timestamptz,
  created_at      timestamptz not null default now(),
  foreign key (club_id, announcement_id) references public.announcements (club_id, id) on delete cascade
);

create table public.poll_options (
  id              uuid primary key default gen_random_uuid(),
  club_id         uuid not null references public.clubs (id) on delete cascade,
  announcement_id uuid not null references public.announcement_polls (announcement_id) on delete cascade,
  position        smallint not null check (position between 1 and 10),
  label           text not null check (char_length(btrim(label)) between 1 and 100),
  unique (announcement_id, position),
  unique (announcement_id, id)
);

create table public.poll_votes (
  club_id         uuid not null references public.clubs (id) on delete cascade,
  announcement_id uuid not null,
  option_id       uuid not null,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  voted_at        timestamptz not null default now(),
  primary key (option_id, user_id),
  foreign key (announcement_id, option_id) references public.poll_options (announcement_id, id) on delete cascade
);
create index poll_votes_voter_idx on public.poll_votes (announcement_id, user_id);

create trigger announcement_polls_prevent_club_change before update of club_id on public.announcement_polls
  for each row execute function private.prevent_club_change();
create trigger poll_options_prevent_club_change before update of club_id on public.poll_options
  for each row execute function private.prevent_club_change();
create trigger poll_votes_prevent_club_change before update of club_id on public.poll_votes
  for each row execute function private.prevent_club_change();

alter table public.announcement_polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;

create policy "announcement_polls: read with the announcement" on public.announcement_polls
  for select to authenticated
  using (private.has_module(club_id, 'comms') and private.can_read_announcement(club_id, announcement_id));
create policy "poll_options: read with the announcement" on public.poll_options
  for select to authenticated
  using (private.has_module(club_id, 'comms') and private.can_read_announcement(club_id, announcement_id));
create policy "poll_votes: own" on public.poll_votes
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.announcement_polls, public.poll_options, public.poll_votes from public, anon, authenticated;
grant select on public.announcement_polls, public.poll_options, public.poll_votes to authenticated;
grant all on public.announcement_polls, public.poll_options, public.poll_votes to service_role;

-- ---------------------------------------------------------------------
-- Crear y cerrar (solo quien envió el aviso)
-- ---------------------------------------------------------------------
create or replace function public.add_poll(
  p_announcement uuid,
  p_question     text,
  p_options      text[],
  p_multiple     boolean default false,
  p_anonymous    boolean default true,
  p_closes_at    timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club    uuid;
  v_options text[];
begin
  select a.club_id into v_club from public.announcements a where a.id = p_announcement and a.author_id = auth.uid();
  if v_club is null or not private.has_module(v_club, 'comms') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.announcement_polls p where p.announcement_id = p_announcement) then
    raise exception 'this announcement already has a poll' using errcode = '23505';
  end if;
  select array_agg(o order by n) into v_options
    from (select distinct on (lower(btrim(x))) btrim(x) as o, n
            from unnest(p_options) with ordinality u(x, n)
           where btrim(coalesce(x, '')) <> ''
           order by lower(btrim(x)), n) d;
  if coalesce(array_length(v_options, 1), 0) not between 2 and 10 then
    raise exception 'a poll needs between 2 and 10 different options' using errcode = '22023';
  end if;
  if p_closes_at is not null and p_closes_at <= now() then
    raise exception 'the closing time has to be in the future' using errcode = '22023';
  end if;
  insert into public.announcement_polls (announcement_id, club_id, question, multiple, anonymous, closes_at)
  values (p_announcement, v_club, btrim(p_question), coalesce(p_multiple, false), coalesce(p_anonymous, true), p_closes_at);
  insert into public.poll_options (club_id, announcement_id, position, label)
  select v_club, p_announcement, n, o from unnest(v_options) with ordinality u(o, n);
end;
$$;

create or replace function public.close_poll(p_announcement uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid;
begin
  select p.club_id into v_club from public.announcement_polls p where p.announcement_id = p_announcement;
  if v_club is null or not (private.is_announcement_author(p_announcement) or private.has_permission(v_club, 'comms.send.all')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.announcement_polls set closes_at = now()
   where announcement_id = p_announcement and (closes_at is null or closes_at > now());
end;
$$;

-- ---------------------------------------------------------------------
-- Votar (quien puede leer el aviso; se puede cambiar mientras siga abierta)
-- ---------------------------------------------------------------------
create or replace function public.vote_poll(p_announcement uuid, p_options uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_poll  public.announcement_polls;
  v_count integer;
  v_valid integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v_poll from public.announcement_polls p where p.announcement_id = p_announcement;
  if v_poll.announcement_id is null
     or not private.has_module(v_poll.club_id, 'comms')
     or not private.can_read_announcement(v_poll.club_id, p_announcement) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_poll.closes_at is not null and v_poll.closes_at <= now() then
    raise exception 'this poll is closed' using errcode = '22023';
  end if;
  select count(distinct x) into v_count from unnest(p_options) x where x is not null;
  select count(*) into v_valid from public.poll_options o where o.announcement_id = p_announcement and o.id = any (p_options);
  if v_count = 0 or v_valid <> v_count or (not v_poll.multiple and v_count > 1) then
    raise exception 'choose valid options' using errcode = '22023';
  end if;
  delete from public.poll_votes v where v.announcement_id = p_announcement and v.user_id = auth.uid();
  insert into public.poll_votes (club_id, announcement_id, option_id, user_id)
  select v_poll.club_id, p_announcement, o.id, auth.uid()
    from public.poll_options o where o.announcement_id = p_announcement and o.id = any (p_options);
end;
$$;

-- ---------------------------------------------------------------------
-- Resultados
-- ---------------------------------------------------------------------
-- One row per option. Counts are null until the caller may see them
-- (after voting, when closed, or always for the author and managers).
create or replace function public.poll_results(p_announcement uuid)
returns table (
  option_id   uuid,
  "position"  smallint,
  label       text,
  votes       integer,
  mine        boolean,
  voters      integer,
  audience    integer,
  closed      boolean,
  can_see     boolean,
  can_manage  boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_poll    public.announcement_polls;
  v_manage  boolean;
  v_voted   boolean;
  v_closed  boolean;
  v_see     boolean;
  v_voters  integer;
  v_aud     integer;
begin
  select * into v_poll from public.announcement_polls p where p.announcement_id = p_announcement;
  if v_poll.announcement_id is null
     or not private.has_module(v_poll.club_id, 'comms')
     or not private.can_read_announcement(v_poll.club_id, p_announcement) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  v_manage := private.is_announcement_author(p_announcement) or private.has_permission(v_poll.club_id, 'comms.send.all');
  v_voted := exists (select 1 from public.poll_votes v where v.announcement_id = p_announcement and v.user_id = auth.uid());
  v_closed := v_poll.closes_at is not null and v_poll.closes_at <= now();
  v_see := v_manage or v_voted or v_closed;
  select count(distinct v.user_id)::integer into v_voters from public.poll_votes v where v.announcement_id = p_announcement;
  if v_manage then
    select count(distinct a.user_id)::integer into v_aud from private.announcement_audience(p_announcement) a;
  end if;
  return query
    select o.id, o.position, o.label,
           case when v_see then (select count(*)::integer from public.poll_votes v where v.option_id = o.id) end,
           exists (select 1 from public.poll_votes v where v.option_id = o.id and v.user_id = auth.uid()),
           case when v_see then v_voters end,
           v_aud,
           v_closed,
           v_see,
           v_manage
      from public.poll_options o
     where o.announcement_id = p_announcement
     order by o.position;
end;
$$;

-- Who voted what, for polls with names: only the author and managers.
create or replace function public.poll_voters(p_announcement uuid)
returns table (option_id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_poll public.announcement_polls;
begin
  select * into v_poll from public.announcement_polls p where p.announcement_id = p_announcement;
  if v_poll.announcement_id is null
     or v_poll.anonymous
     or not private.has_module(v_poll.club_id, 'comms')
     or not (private.is_announcement_author(p_announcement) or private.has_permission(v_poll.club_id, 'comms.send.all')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select v.option_id, coalesce(nullif(pr.full_name, ''), 'Sin nombre')
      from public.poll_votes v
      join public.profiles pr on pr.id = v.user_id
     where v.announcement_id = p_announcement
     order by pr.full_name;
end;
$$;

revoke execute on function public.add_poll(uuid, text, text[], boolean, boolean, timestamptz) from public, anon;
revoke execute on function public.close_poll(uuid) from public, anon;
revoke execute on function public.vote_poll(uuid, uuid[]) from public, anon;
revoke execute on function public.poll_results(uuid) from public, anon;
revoke execute on function public.poll_voters(uuid) from public, anon;
grant execute on function public.add_poll(uuid, text, text[], boolean, boolean, timestamptz) to authenticated, service_role;
grant execute on function public.close_poll(uuid) to authenticated, service_role;
grant execute on function public.vote_poll(uuid, uuid[]) to authenticated, service_role;
grant execute on function public.poll_results(uuid) to authenticated, service_role;
grant execute on function public.poll_voters(uuid) to authenticated, service_role;

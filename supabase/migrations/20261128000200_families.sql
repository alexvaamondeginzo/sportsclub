-- =====================================================================
-- Fase 3 (familias):
--   1. Avisos al móvil: cada persona guarda las suscripciones de sus
--      dispositivos; funciones (solo servidor) que dicen a quién avisar.
--   2. Calendario: un enlace secreto por persona y club (solo se guarda
--      el hash) que devuelve sus entrenamientos y partidos.
--   3. Inscripción online: la familia rellena un formulario público, la
--      directiva aprueba y entonces se crean la ficha, las autorizaciones
--      y la invitación de la familia.
--   4. Carnet digital: una versión por jugador; el QR lleva una firma del
--      servidor y renovar el carnet anula los anteriores.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Push subscriptions
-- ---------------------------------------------------------------------
alter table public.push_subscriptions add column last_used_at timestamptz;

-- (The «own» policy exists since the comms migration.)

-- At most 10 devices per person: a new one pushes out the oldest, so no
-- account can make the server send the same notification hundreds of times.
create or replace function private.push_subscriptions_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.push_subscriptions
   where user_id = new.user_id
     and id in (select id from public.push_subscriptions where user_id = new.user_id order by created_at desc offset 9);
  return new;
end;
$$;
create trigger push_subscriptions_cap before insert on public.push_subscriptions
  for each row execute function private.push_subscriptions_cap();
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

-- People who follow a player: their guardians who receive communications
-- and the player's own account.
create or replace function private.player_followers(p_player uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select pg.user_id from public.player_guardians pg
    join public.club_members m on m.club_id = pg.club_id and m.user_id = pg.user_id and m.role = 'guardian' and m.status = 'active'
    join public.clubs c on c.id = pg.club_id and c.status in ('trial', 'active')
   where pg.player_id = p_player and pg.receives_comms
  union
  select p.user_id from public.players p
    join public.club_members m on m.club_id = p.club_id and m.user_id = p.user_id and m.role = 'player' and m.status = 'active'
    join public.clubs c on c.id = p.club_id and c.status in ('trial', 'active')
   where p.id = p_player and p.user_id is not null;
$$;

-- A session changed or was cancelled: everyone following an active player of the group.
create or replace function public.session_push_recipients(p_session uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct f.user_id
    from public.training_sessions s
    join public.group_players gp on gp.group_id = s.group_id
    join public.players p on p.id = gp.player_id and p.status in ('trial', 'active')
    cross join lateral private.player_followers(p.id) f
   where s.id = p_session;
$$;

-- New call-ups for a game: whoever follows each of those players, with the player's first name.
create or replace function public.callup_push_recipients(p_game uuid, p_players uuid[])
returns table (user_id uuid, first_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.user_id, p.first_name
    from public.game_players gp
    join public.players p on p.id = gp.player_id and p.status in ('trial', 'active')
    cross join lateral private.player_followers(p.id) f
   where gp.game_id = p_game and gp.player_id = any (p_players);
$$;

revoke execute on function public.session_push_recipients(uuid) from public, anon, authenticated;
revoke execute on function public.callup_push_recipients(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.session_push_recipients(uuid) to service_role;
grant execute on function public.callup_push_recipients(uuid, uuid[]) to service_role;

-- ---------------------------------------------------------------------
-- 2. Calendar feeds
-- ---------------------------------------------------------------------
create table public.calendar_feeds (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  token_hash   text not null unique,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  unique (club_id, user_id)
);
create trigger calendar_feeds_prevent_club_change before update of club_id on public.calendar_feeds
  for each row execute function private.prevent_club_change();

alter table public.calendar_feeds enable row level security;
create policy "calendar_feeds: own read" on public.calendar_feeds
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "calendar_feeds: own delete" on public.calendar_feeds
  for delete to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.calendar_feeds from public, anon, authenticated;
grant select, delete on public.calendar_feeds to authenticated;
grant all on public.calendar_feeds to service_role;

-- A new secret link (the previous one stops working). Only the hash is kept.
create or replace function public.rotate_calendar_feed(p_club uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  if auth.uid() is null or not private.is_member(p_club) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.calendar_feeds (club_id, user_id, token_hash)
  values (p_club, auth.uid(), encode(extensions.digest(v_token, 'sha256'), 'hex'))
  on conflict (club_id, user_id) do update set token_hash = excluded.token_hash, created_at = now(), last_used_at = null;
  return v_token;
end;
$$;

-- The events of a feed (server only, called with the token from the URL):
-- training of the groups of the person's players or the groups they coach,
-- and games of those groups or where one of their players is called up.
-- From 30 days ago to 6 months ahead. Players appear by first name only.
create or replace function public.calendar_feed_events(p_token text)
returns table (club_name text, timezone text, uid text, title text, starts_at timestamptz, ends_at timestamptz,
               location text, cancelled boolean, updated_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_feed public.calendar_feeds;
  v_club public.clubs;
  v_name text;
begin
  if p_token !~ '^[0-9a-f]{64}$' then
    return;
  end if;
  select * into v_feed from public.calendar_feeds where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found then
    return;
  end if;
  select * into v_club from public.clubs where id = v_feed.club_id and status in ('trial', 'active');
  if not found or not exists (select 1 from public.club_members where club_id = v_feed.club_id and user_id = v_feed.user_id and status = 'active') then
    return;
  end if;
  select coalesce(b.display_name, v_club.name) into v_name from public.club_branding b where b.club_id = v_club.id;
  v_name := coalesce(v_name, v_club.name);
  update public.calendar_feeds set last_used_at = now()
   where id = v_feed.id and (last_used_at is null or last_used_at < now() - interval '1 hour');

  return query
  with mine as (
    select p.id, p.first_name from public.players p
     where p.club_id = v_club.id and p.status <> 'left'
       and ((p.user_id = v_feed.user_id
             and exists (select 1 from public.club_members cm where cm.club_id = v_club.id and cm.user_id = v_feed.user_id
                           and cm.role = 'player' and cm.status = 'active'))
            or (exists (select 1 from public.player_guardians pg where pg.player_id = p.id and pg.user_id = v_feed.user_id)
                and exists (select 1 from public.club_members cm where cm.club_id = v_club.id and cm.user_id = v_feed.user_id
                              and cm.role = 'guardian' and cm.status = 'active')))
  ), my_groups as (
    select gp.group_id, string_agg(m.first_name, ', ' order by m.first_name) as names
      from public.group_players gp join mine m on m.id = gp.player_id
     group by gp.group_id
    union
    select gc.group_id, null
      from public.group_coaches gc join public.club_members cm on cm.id = gc.member_id
     where gc.club_id = v_club.id and cm.user_id = v_feed.user_id and cm.status = 'active'
  ), groups_ as (
    select group_id, max(names) as names from my_groups group by group_id
  )
  select v_name, v_club.timezone, 'session-' || s.id::text,
         'Entrenamiento · ' || g.name || coalesce(' (' || gr.names || ')', ''),
         s.starts_at, s.ends_at,
         nullif(concat_ws(' · ', v.name, ct.name), ''),
         s.status = 'cancelled', s.updated_at
    from public.training_sessions s
    join groups_ gr on gr.group_id = s.group_id
    join public.groups g on g.id = s.group_id
    left join public.venues v on v.id = s.venue_id
    left join public.courts ct on ct.id = s.court_id
   where s.club_id = v_club.id
     and s.starts_at >= now() - interval '30 days' and s.starts_at < now() + interval '6 months'
  union all
  select v_name, v_club.timezone, 'game-' || ga.id::text,
         case when ga.is_home then 'Partido: ' || v_name || ' – ' || ga.opponent else 'Partido: ' || ga.opponent || ' – ' || v_name end
           || coalesce(' (convocatoria: ' || (select string_agg(m.first_name, ', ' order by m.first_name)
                                               from public.game_players gp join mine m on m.id = gp.player_id
                                              where gp.game_id = ga.id) || ')', ''),
         ga.starts_at, ga.starts_at + interval '2 hours', ga.place, ga.status::text = 'cancelled', ga.updated_at
    from public.games ga
   where ga.club_id = v_club.id and private.has_module(v_club.id, 'competitions')
     and ga.starts_at >= now() - interval '30 days' and ga.starts_at < now() + interval '6 months'
     and (ga.group_id in (select group_id from groups_)
          or exists (select 1 from public.game_players gp join mine m on m.id = gp.player_id where gp.game_id = ga.id));
end;
$$;

revoke execute on function public.rotate_calendar_feed(uuid) from public, anon;
grant execute on function public.rotate_calendar_feed(uuid) to authenticated, service_role;
revoke execute on function public.calendar_feed_events(text) from public, anon, authenticated;
grant execute on function public.calendar_feed_events(text) to service_role;

-- ---------------------------------------------------------------------
-- 3. Online registration
-- ---------------------------------------------------------------------
alter table public.clubs
  add column registrations_open boolean not null default false,
  add column registration_note  text check (registration_note is null or char_length(registration_note) <= 1000);
-- The board opens or closes the form (policy «clubs: admins update settings»).
grant update (registrations_open, registration_note) on public.clubs to authenticated;

create table public.registration_requests (
  id             uuid primary key default gen_random_uuid(),
  club_id        uuid not null references public.clubs (id) on delete cascade,
  -- Names are names: no digits, links or markup (they go into an e-mail).
  first_name     text not null check (char_length(btrim(first_name)) between 1 and 80 and first_name !~ '[0-9<>@/:\\\r\n]'),
  last_name      text not null check (char_length(btrim(last_name)) between 1 and 120 and last_name !~ '[0-9<>@/:\\\r\n]'),
  birth_date     date not null check (birth_date > date '1900-01-01' and birth_date <= current_date),
  sex            text check (sex is null or sex in ('female', 'male', 'other')),
  municipality   text check (municipality is null or char_length(btrim(municipality)) between 2 and 80),
  group_id       uuid,
  -- «guardian»: a mother, father or tutor registers a child; «self»: an adult registers themselves.
  applicant      text not null default 'guardian' check (applicant in ('guardian', 'self')),
  contact_name   text not null check (char_length(btrim(contact_name)) between 2 and 120 and contact_name !~ '[0-9<>@/:\\\r\n]'),
  contact_email  text not null check (contact_email = lower(btrim(contact_email)) and contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 254),
  contact_phone  text check (contact_phone is null or contact_phone ~ '^[0-9 +()-]{6,20}$'),
  relationship   public.guardian_relationship,
  -- Consents accepted in the form (data processing is required to send it).
  consent_data   boolean not null check (consent_data),
  consent_image  boolean not null default false,
  consent_travel boolean not null default false,
  consent_version text not null check (char_length(consent_version) between 1 and 40),
  message        text check (message is null or char_length(message) <= 500),
  lang           text not null default 'es' check (lang in ('es', 'en')),
  status         text not null default 'new' check (status in ('new', 'approved', 'rejected')),
  player_id      uuid,
  handled_by     uuid references public.profiles (id) on delete set null,
  handled_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (club_id, id),
  foreign key (club_id, group_id) references public.groups (club_id, id) on delete set null (group_id),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete set null (player_id),
  -- A minor is always registered by a guardian.
  check (applicant = 'guardian' or birth_date <= current_date - interval '18 years'),
  check ((applicant = 'guardian') = (relationship is not null))
);
create index registration_requests_club_idx on public.registration_requests (club_id, created_at desc);
create trigger registration_requests_set_updated_at before update on public.registration_requests
  for each row execute function private.set_updated_at();
create trigger registration_requests_prevent_club_change before update of club_id on public.registration_requests
  for each row execute function private.prevent_club_change();

alter table public.registration_requests enable row level security;
create policy "registration_requests: player managers read" on public.registration_requests
  for select to authenticated
  using (private.has_module(club_id, 'players') and private.has_permission(club_id, 'players.write'));
create policy "registration_requests: player managers delete" on public.registration_requests
  for delete to authenticated
  using (private.has_module(club_id, 'players') and private.has_permission(club_id, 'players.write'));
revoke all on public.registration_requests from public, anon, authenticated;
-- No direct updates: a request only moves through approve_registration / reject_registration.
grant select, delete on public.registration_requests to authenticated;
grant all on public.registration_requests to service_role;

-- What the public form needs to show (server only): the club and its active groups.
create or replace function public.registration_form(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'club_id', c.id,
    'name', coalesce(b.display_name, c.name),
    'note', c.registration_note,
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by g.name)
                          from public.groups g where g.club_id = c.id and g.active), '[]'::jsonb))
    from public.clubs c left join public.club_branding b on b.club_id = c.id
   where c.slug = p_slug and c.status in ('trial', 'active') and c.registrations_open;
$$;

-- Called by the server (service role) with a hash of the sender's address.
create or replace function public.submit_registration(
  p_slug text, p_ip_hash text, p_first_name text, p_last_name text, p_birth_date date, p_sex text, p_municipality text,
  p_group uuid, p_applicant text, p_contact_name text, p_contact_email text, p_contact_phone text,
  p_relationship public.guardian_relationship, p_consent_image boolean, p_consent_travel boolean,
  p_consent_version text, p_message text, p_lang text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club  uuid;
  v_start timestamptz := date_trunc('hour', now());
  v_hits  integer;
  v_id    uuid;
begin
  select id into v_club from public.clubs where slug = p_slug and status in ('trial', 'active') and registrations_open;
  if v_club is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_ip_hash !~ '^[0-9a-f]{16,64}$' then
    raise exception 'invalid request' using errcode = '22023';
  end if;
  -- 5 per hour from one address, 120 per hour for one club.
  insert into private.rate_limit_hits as h (bucket, window_start, hits) values ('reg:' || p_ip_hash, v_start, 1)
  on conflict (bucket, window_start) do update set hits = h.hits + 1 returning hits into v_hits;
  if v_hits > 5 then raise exception 'rate limited' using errcode = 'PT429'; end if;
  insert into private.rate_limit_hits as h (bucket, window_start, hits) values ('regclub:' || v_club::text, v_start, 1)
  on conflict (bucket, window_start) do update set hits = h.hits + 1 returning hits into v_hits;
  if v_hits > 120 then raise exception 'rate limited' using errcode = 'PT429'; end if;
  -- And at most 3 a day for one e-mail address (each one sends it a confirmation).
  if (select count(*) from public.registration_requests
       where contact_email = lower(btrim(p_contact_email)) and created_at > now() - interval '1 day') >= 3 then
    raise exception 'rate limited' using errcode = 'PT429';
  end if;

  if p_group is not null and not exists (select 1 from public.groups where id = p_group and club_id = v_club and active) then
    raise exception 'group not available' using errcode = '22023';
  end if;

  insert into public.registration_requests (club_id, first_name, last_name, birth_date, sex, municipality, group_id, applicant,
                                            contact_name, contact_email, contact_phone, relationship, consent_data,
                                            consent_image, consent_travel, consent_version, message, lang)
  values (v_club, btrim(p_first_name), btrim(p_last_name), p_birth_date, p_sex, nullif(btrim(coalesce(p_municipality, '')), ''),
          p_group, p_applicant, btrim(p_contact_name), lower(btrim(p_contact_email)), nullif(btrim(coalesce(p_contact_phone, '')), ''),
          case when p_applicant = 'guardian' then coalesce(p_relationship, 'legal_guardian') end, true,
          coalesce(p_consent_image, false), coalesce(p_consent_travel, false), p_consent_version,
          nullif(btrim(coalesce(p_message, '')), ''), p_lang)
  returning id into v_id;
  return v_id;
end;
$$;

-- The board approves: the player's file, the group, the consents given in
-- the form and the invitation for the family (or the adult player). Returns
-- the invitation token for the e-mail; nothing is half-done if it fails.
create or replace function public.approve_registration(p_request uuid, p_group uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req    public.registration_requests;
  v_player uuid;
  v_group  uuid;
  v_token  text;
begin
  select * into v_req from public.registration_requests where id = p_request for update;
  if not found or not (private.has_module(v_req.club_id, 'players') and private.has_permission(v_req.club_id, 'players.write')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if v_req.status <> 'new' then
    raise exception 'this request was already handled' using errcode = '22023';
  end if;
  v_group := coalesce(p_group, v_req.group_id);
  if v_group is not null and not exists (select 1 from public.groups where id = v_group and club_id = v_req.club_id) then
    raise exception 'group not available' using errcode = '22023';
  end if;

  insert into public.players (club_id, first_name, last_name, birth_date, sex, municipality, contact_email, contact_phone, status)
  values (v_req.club_id, v_req.first_name, v_req.last_name, v_req.birth_date, v_req.sex, v_req.municipality,
          v_req.contact_email, v_req.contact_phone, 'active')
  returning id into v_player;

  if v_group is not null then
    insert into public.group_players (club_id, group_id, player_id) values (v_req.club_id, v_group, v_player)
    on conflict do nothing;
  end if;

  insert into public.consents (club_id, player_id, kind, document_version, method, granted_at)
  select v_req.club_id, v_player, k.kind, v_req.consent_version, 'online', v_req.created_at
    from (values ('data_processing'::public.consent_kind, true),
                 ('image_rights'::public.consent_kind, v_req.consent_image),
                 ('travel'::public.consent_kind, v_req.consent_travel)) as k(kind, given)
   where k.given;

  v_token := public.invite_family(v_req.club_id, v_player, v_req.contact_email,
                                  case when v_req.applicant = 'self' then 'player' else 'guardian' end,
                                  coalesce(v_req.relationship, 'legal_guardian'), true, true);

  -- The free-text message is not kept once the file exists.
  update public.registration_requests
     set status = 'approved', player_id = v_player, handled_by = auth.uid(), handled_at = now(), message = null
   where id = v_req.id;

  return jsonb_build_object('player_id', v_player, 'token', v_token, 'email', v_req.contact_email,
                            'lang', v_req.lang, 'role', case when v_req.applicant = 'self' then 'player' else 'guardian' end);
end;
$$;

revoke execute on function public.registration_form(text) from public, anon, authenticated;
grant execute on function public.registration_form(text) to service_role;
revoke execute on function public.submit_registration(text, text, text, text, date, text, text, uuid, text, text, text, text,
                                                      public.guardian_relationship, boolean, boolean, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_registration(text, text, text, text, date, text, text, uuid, text, text, text, text,
                                                     public.guardian_relationship, boolean, boolean, text, text, text) to service_role;
create or replace function public.reject_registration(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.registration_requests;
begin
  select * into v_req from public.registration_requests where id = p_request for update;
  if not found or not (private.has_module(v_req.club_id, 'players') and private.has_permission(v_req.club_id, 'players.write')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if v_req.status <> 'new' then
    raise exception 'this request was already handled' using errcode = '22023';
  end if;
  update public.registration_requests set status = 'rejected', handled_by = auth.uid(), handled_at = now() where id = v_req.id;
end;
$$;

-- Requests are not kept forever (they hold a minor's details): the daily
-- job removes handled ones after 30 days and unanswered ones after 90.
create or replace function public.purge_registration_requests()
returns integer
language sql
security definer
set search_path = ''
as $$
  with gone as (
    delete from public.registration_requests
     where (status <> 'new' and coalesce(handled_at, updated_at) < now() - interval '30 days')
        or (status = 'new' and created_at < now() - interval '90 days')
    returning 1
  )
  select count(*)::integer from gone;
$$;

revoke execute on function public.approve_registration(uuid, uuid) from public, anon;
grant execute on function public.approve_registration(uuid, uuid) to authenticated, service_role;
revoke execute on function public.reject_registration(uuid) from public, anon;
grant execute on function public.reject_registration(uuid) to authenticated, service_role;
revoke execute on function public.purge_registration_requests() from public, anon, authenticated;
grant execute on function public.purge_registration_requests() to service_role;

-- ---------------------------------------------------------------------
-- 4. Digital player card
-- ---------------------------------------------------------------------
create table public.player_cards (
  club_id    uuid not null,
  player_id  uuid primary key,
  version    integer not null default 1 check (version between 1 and 100000),
  issued_at  timestamptz not null default now(),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);
create trigger player_cards_prevent_club_change before update of club_id on public.player_cards
  for each row execute function private.prevent_club_change();

alter table public.player_cards enable row level security;
create policy "player_cards: who can see the player" on public.player_cards
  for select to authenticated
  using (private.can_see_player(club_id, player_id));
revoke all on public.player_cards from public, anon, authenticated;
grant select on public.player_cards to authenticated;
grant all on public.player_cards to service_role;

-- Who may hold or renew a card: the player themselves, a guardian who
-- manages them, or someone who edits players.
create or replace function private.can_manage_card(p_player uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.players p where p.id = p_player and p.user_id = auth.uid() and private.is_member(p.club_id))
      or private.is_guardian_of(p_player, true)
      or exists (select 1 from public.players p where p.id = p_player and private.has_permission(p.club_id, 'players.write'));
$$;

-- Issues the card, or renews it: the previous QR codes stop working.
create or replace function public.renew_player_card(p_player uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club    uuid;
  v_version integer;
begin
  select club_id into v_club from public.players where id = p_player and status <> 'left';
  if v_club is null or not private.can_manage_card(p_player) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  insert into public.player_cards (club_id, player_id) values (v_club, p_player)
  on conflict (player_id) do update set version = public.player_cards.version + 1, issued_at = now()
  returning version into v_version;
  return v_version;
end;
$$;

-- What a scanned card shows (server only, after checking the signature):
-- valid or not, first name and first surname, club, category and season.
create or replace function public.verify_player_card(p_player uuid, p_version integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'valid', pc.version = p_version and p.status in ('trial', 'active') and c.status in ('trial', 'active'),
    'renewed', pc.version <> p_version,
    'first_name', p.first_name,
    'last_name', split_part(btrim(p.last_name), ' ', 1),
    'club', coalesce(b.display_name, c.name),
    'slug', c.slug,
    'category', (select cat.name from public.categories cat where cat.id = p.category_id),
    'season', (select s.name from public.seasons s where s.club_id = c.id and s.is_current limit 1))
    from public.player_cards pc
    join public.players p on p.id = pc.player_id
    join public.clubs c on c.id = p.club_id
    left join public.club_branding b on b.club_id = c.id
   where pc.player_id = p_player;
$$;

revoke execute on function public.renew_player_card(uuid) from public, anon;
grant execute on function public.renew_player_card(uuid) to authenticated, service_role;
revoke execute on function public.verify_player_card(uuid, integer) from public, anon, authenticated;
grant execute on function public.verify_player_card(uuid, integer) to service_role;

-- ---------------------------------------------------------------------
-- 5. Rate limit: one more known action («push_change»: notifying phones
--    of session changes and call-ups). Same function, longer list.
-- ---------------------------------------------------------------------
create or replace function public.rate_limit(p_action text, p_max integer, p_window integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_start timestamptz;
  v_hits  integer;
begin
  if v_user is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  -- Known actions only: random names would let anyone fill the table.
  if p_action <> all (array['invite', 'announce', 'book', 'enter_tournament', 'import_players', 'export',
                            'export_my_data', 'delete_account', 'password_check', 'volcano', 'volcano_burst', 'push_change'])
     or p_max not between 1 and 10000 or p_window not between 10 and 86400 then
    raise exception 'invalid rate limit' using errcode = '22023';
  end if;
  v_start := to_timestamp(floor(extract(epoch from now()) / p_window) * p_window);
  insert into private.rate_limit_hits as h (bucket, window_start, hits)
  values (p_action || ':' || v_user::text, v_start, 1)
  on conflict (bucket, window_start) do update set hits = h.hits + 1
  returning hits into v_hits;
  return v_hits <= p_max;
end;
$$;

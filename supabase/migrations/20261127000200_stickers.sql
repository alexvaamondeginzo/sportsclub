-- =====================================================================
-- MAGMA Cromos (módulo "stickers"): un álbum digital ligado al Fantasy.
--
--   Cada semana, al cerrarse la jornada (lunes 00:00, hora de Canarias),
--   cada jugador del Fantasy que jugó tiene un sobre. Su calidad depende de
--   los puntos de esa jornada dentro de su liga (deporte + categoría):
--     1 · Magma        el 5 % mejor        6 cromos
--     2 · Lava         el 15 % siguiente   5 cromos
--     3 · Roca         el 60 % central     5 cromos
--     4 · Ceniza       el 15 % siguiente   4 cromos
--     5 · Arena        el 5 % final        3 cromos
--   Mejor sobre = más cromos y más probabilidad de cromos raros.
--
--   Cromos: clubes, jugadores (del Fantasy) y estadios (instalaciones
--   municipales), más los especiales que añada MAGMA. Un jugador solo sale
--   con foto y nombre si su familia lo ha autorizado (consentimiento
--   «stickers»); si no, con su alias y sin foto.
--
--   Las fotos de los jugadores se guardan en un bucket privado
--   («player-photos»); la app las sube y las firma en el servidor.
-- =====================================================================

insert into public.modules (key, name, description, is_available, sort) values
  ('stickers', 'Cromos', 'Álbum de cromos digitales con sobres semanales según el Fantasy', true, 67)
on conflict (key) do update set name = excluded.name, description = excluded.description, is_available = true;
insert into public.plan_modules (plan_key, module_key) values ('base', 'stickers') on conflict do nothing;
insert into public.club_modules (club_id, module_key, enabled, source)
select s.club_id, 'stickers', true, 'plan' from public.club_subscriptions s where s.plan_key = 'base'
on conflict (club_id, module_key) do nothing;

-- Foto del jugador (ruta en el bucket privado player-photos).
alter table public.players add column if not exists photo_path text
  check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('player-photos', 'player-photos', false, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------
-- Cromos
-- ---------------------------------------------------------------------
create table public.sticker_cards (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('club', 'player', 'stadium', 'special')),
  -- Deporte del álbum; null = sale en todos (estadios y especiales generales).
  sport       text,
  -- Catálogo común a todos los clubes (no es una tabla de un club): of_club_id es el club del cromo.
  of_club_id  uuid references public.clubs (id) on delete cascade,
  player_id   uuid references public.players (id) on delete cascade,
  facility_id uuid references public.facilities (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 80),
  subtitle    text check (subtitle is null or char_length(subtitle) <= 120),
  rarity      text not null default 'common' check (rarity in ('common', 'rare', 'epic', 'legendary')),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  check ((kind = 'club' and of_club_id is not null)
         or (kind = 'player' and player_id is not null)
         or (kind = 'stadium' and facility_id is not null)
         or kind = 'special')
);
create unique index sticker_cards_club_idx on public.sticker_cards (of_club_id) where kind = 'club';
create unique index sticker_cards_player_idx on public.sticker_cards (player_id) where kind = 'player';
create unique index sticker_cards_facility_idx on public.sticker_cards (facility_id) where kind = 'stadium';
create index sticker_cards_sport_idx on public.sticker_cards (sport, rarity) where active;

create table public.sticker_packs (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null,
  player_id  uuid not null,
  week_start date not null,
  tier       smallint not null check (tier between 1 and 5),
  points     integer not null,
  rank       integer not null,
  of_players integer not null,
  opened_at  timestamptz not null default now(),
  unique (player_id, week_start),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);

create trigger sticker_packs_prevent_club_change before update of club_id on public.sticker_packs
  for each row execute function private.prevent_club_change();

create table public.sticker_pack_cards (
  club_id uuid not null references public.clubs (id) on delete cascade,
  pack_id uuid not null references public.sticker_packs (id) on delete cascade,
  slot    smallint not null,
  card_id uuid not null references public.sticker_cards (id) on delete cascade,
  is_new  boolean not null,
  primary key (pack_id, slot)
);

create trigger sticker_pack_cards_prevent_club_change before update of club_id on public.sticker_pack_cards
  for each row execute function private.prevent_club_change();

create table public.sticker_collection (
  club_id   uuid not null references public.clubs (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  card_id   uuid not null references public.sticker_cards (id) on delete cascade,
  copies    integer not null default 1 check (copies >= 1),
  first_at  timestamptz not null default now(),
  primary key (player_id, card_id)
);

create trigger sticker_collection_prevent_club_change before update of club_id on public.sticker_collection
  for each row execute function private.prevent_club_change();

alter table public.sticker_cards enable row level security;
alter table public.sticker_packs enable row level security;
alter table public.sticker_pack_cards enable row level security;
alter table public.sticker_collection enable row level security;

-- El catálogo lo lee cualquiera con sesión (alias y club, lo mismo que ya enseña el Fantasy);
-- nombres y fotos solo salen por sticker_album, con el consentimiento. Cada uno ve sus sobres y su colección.
create policy "sticker_cards: signed-in users read" on public.sticker_cards
  for select to authenticated using (active);
create policy "sticker_packs: who can see the player" on public.sticker_packs
  for select to authenticated using (private.can_see_player(club_id, player_id));
create policy "sticker_pack_cards: with their pack" on public.sticker_pack_cards
  for select to authenticated using (exists (select 1 from public.sticker_packs p where p.id = pack_id and private.can_see_player(p.club_id, p.player_id)));
create policy "sticker_collection: who can see the player" on public.sticker_collection
  for select to authenticated using (private.can_see_player(club_id, player_id));

revoke all on public.sticker_cards, public.sticker_packs, public.sticker_pack_cards, public.sticker_collection from anon, authenticated;
grant select on public.sticker_cards, public.sticker_packs, public.sticker_pack_cards, public.sticker_collection to authenticated;
grant all on public.sticker_cards, public.sticker_packs, public.sticker_pack_cards, public.sticker_collection to service_role;

-- ---------------------------------------------------------------------
-- Funciones
-- ---------------------------------------------------------------------

-- Keep the album up to date for a sport: one card per club, per Fantasy player and per municipal facility.
create or replace function private.sticker_sync(p_sport text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sticker_cards (kind, sport, of_club_id, title, subtitle, rarity)
  select 'club', c.sport, c.id, coalesce(b.display_name, c.name), null, 'rare'
    from public.clubs c
    left join public.club_branding b on b.club_id = c.id
   where c.sport = p_sport and c.status in ('trial', 'active') and private.has_module(c.id, 'stickers')
  on conflict do nothing;

  insert into public.sticker_cards (kind, sport, of_club_id, player_id, title, subtitle, rarity)
  select 'player', c.sport, c.id, fp.player_id, fp.alias, coalesce(b.display_name, c.name), 'common'
    from public.fantasy_profiles fp
    join public.clubs c on c.id = fp.club_id and c.sport = p_sport and c.status in ('trial', 'active')
    left join public.club_branding b on b.club_id = c.id
   where private.has_module(c.id, 'stickers')
  on conflict do nothing;

  insert into public.sticker_cards (kind, sport, facility_id, title, subtitle, rarity)
  select 'stadium', null, f.id, f.name, f.municipality, 'epic'
    from public.facilities f
  on conflict do nothing;
end;
$$;

-- Tier from the place in the week's table: 5 % / 15 % / 60 % / 15 % / 5 %.
create or replace function private.sticker_tier(p_rank integer, p_of integer)
returns smallint
language sql
immutable
set search_path = ''
as $$
  select case
    when (p_rank - 1)::numeric / greatest(p_of, 1) < 0.05 then 1
    when (p_rank - 1)::numeric / greatest(p_of, 1) < 0.20 then 2
    when (p_rank - 1)::numeric / greatest(p_of, 1) < 0.80 then 3
    when (p_rank - 1)::numeric / greatest(p_of, 1) < 0.95 then 4
    else 5
  end::smallint;
$$;

/**
 * Open (or show again) this week's pack for one of my players.
 * The pack is for the last closed jornada; it can only be opened once.
 * Errors: P0002 no pack this week (the player did not play or is not in the Fantasy).
 */
create or replace function public.sticker_open_pack(p_player uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_until    timestamptz := private.fantasy_cutoff();
  v_from     timestamptz := v_until - interval '7 days';
  v_week     date := (v_from at time zone 'Atlantic/Canary')::date;
  v_pack     uuid;
  v_club     uuid;
  v_sport    text;
  v_category text;
  v_points   integer;
  v_rank     integer;
  v_of       integer;
  v_tier     smallint;
  v_count    integer;
  v_roll     numeric;
  v_rarity   text;
  v_card     uuid;
  v_new      boolean;
  -- Rarity odds per tier: legendary, epic, rare (the rest common).
  v_odds     numeric[][] := array[[0.10, 0.30, 0.40], [0.04, 0.20, 0.40], [0.01, 0.08, 0.31], [0.005, 0.05, 0.25], [0.0, 0.03, 0.20]];
begin
  if not private.is_family_of(p_player, true) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select id into v_pack from public.sticker_packs where player_id = p_player and week_start = v_week;
  if v_pack is not null then
    return v_pack;
  end if;

  select p.club_id, c.sport into v_club, v_sport
    from public.players p join public.clubs c on c.id = p.club_id where p.id = p_player;
  if not private.has_module(v_club, 'stickers') then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  -- The week's table of the player's league.
  with week as (
    select l.player_id, l.category, sum((l.breakdown ->> 'total')::integer)::integer as pts
      from private.fantasy_lines(v_until) l
     where l.starts_at >= v_from and l.sport = v_sport
     group by l.player_id, l.category
  ), mine as (select category from week where player_id = p_player limit 1),
  ranked as (
    select w.player_id, w.pts, rank() over (order by w.pts desc) as r, count(*) over () as n
      from week w, mine where lower(coalesce(w.category, '')) = lower(coalesce(mine.category, ''))
  )
  select pts, r, n into v_points, v_rank, v_of from ranked where player_id = p_player;
  if v_rank is null then
    raise exception 'no pack this week' using errcode = 'P0002';
  end if;

  v_tier := private.sticker_tier(v_rank, v_of);
  v_count := (array[6, 5, 5, 4, 3])[v_tier];
  perform private.sticker_sync(v_sport);

  insert into public.sticker_packs (club_id, player_id, week_start, tier, points, rank, of_players)
  values (v_club, p_player, v_week, v_tier, v_points, v_rank, v_of)
  returning id into v_pack;

  for i in 1..v_count loop
    v_roll := random();
    v_rarity := case
      when v_roll < v_odds[v_tier][1] then 'legendary'
      when v_roll < v_odds[v_tier][1] + v_odds[v_tier][2] then 'epic'
      when v_roll < v_odds[v_tier][1] + v_odds[v_tier][2] + v_odds[v_tier][3] then 'rare'
      else 'common' end;
    select id into v_card from public.sticker_cards
     where active and (sport = v_sport or sport is null) and rarity = v_rarity
     order by random() limit 1;
    if v_card is null then  -- nothing of that rarity yet: any card
      select id into v_card from public.sticker_cards
       where active and (sport = v_sport or sport is null) order by random() limit 1;
    end if;
    exit when v_card is null;
    v_new := not exists (select 1 from public.sticker_collection where player_id = p_player and card_id = v_card);
    insert into public.sticker_pack_cards (club_id, pack_id, slot, card_id, is_new) values (v_club, v_pack, i, v_card, v_new);
    insert into public.sticker_collection (club_id, player_id, card_id) values (v_club, p_player, v_card)
    on conflict (player_id, card_id) do update set copies = public.sticker_collection.copies + 1;
  end loop;
  return v_pack;
end;
$$;

/**
 * The album of a sport, for one of my players: every card with how many
 * copies they have. Players show photo and name only with the family's
 * consent; otherwise alias and no photo.
 */
create or replace function public.sticker_album(p_player uuid)
returns table (card_id uuid, kind text, title text, subtitle text, rarity text, club_id uuid, player_id uuid,
               photo_path text, logo_path text, color text, copies integer)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select p.id, c.sport from public.players p join public.clubs c on c.id = p.club_id
     where p.id = p_player and private.can_see_player(p.club_id, p.id)
  )
  select k.id, k.kind,
         case when k.kind = 'player' and ok.consented then pl.first_name || ' ' || left(coalesce(pl.last_name, ''), 1) || '.' else k.title end,
         k.subtitle, k.rarity, k.of_club_id, k.player_id,
         case when k.kind = 'player' and ok.consented then pl.photo_path end,
         b.logo_path,
         coalesce(b.primary_color, '#ff6a1a'),
         coalesce(col.copies, 0)
    from me
    join public.sticker_cards k on k.active and (k.sport = me.sport or k.sport is null)
    left join public.players pl on pl.id = k.player_id
    left join public.club_branding b on b.club_id = k.of_club_id
    left join public.sticker_collection col on col.player_id = me.id and col.card_id = k.id
    cross join lateral (
      select exists (select 1 from public.consents x
                      where x.player_id = k.player_id and x.kind = 'stickers' and x.revoked_at is null) as consented
    ) ok
   order by case k.kind when 'club' then 1 when 'stadium' then 2 when 'player' then 3 else 4 end, k.title;
$$;

revoke all on function public.sticker_open_pack(uuid), public.sticker_album(uuid) from public, anon;
grant execute on function public.sticker_open_pack(uuid), public.sticker_album(uuid) to authenticated;
revoke all on function private.sticker_sync(text) from public, anon, authenticated;

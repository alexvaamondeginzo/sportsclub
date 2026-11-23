-- Natación as a sport, and each sport's own categories.
--
--   1. clubs.sport admits 'natacion'.
--   2. private.sport_categories(sport): the usual categories of each sport
--      in Spain (by age; federations count it by year of birth and
--      season, so clubs can edit them).
--   3. A club whose sport is set and has no categories yet gets them
--      (new clubs, and the first time the sport is chosen).
--   4. load_sport_categories(club): «Cargar categorías» in club settings
--      adds the ones that are missing, never touching the club's own.

-- 1.
alter table public.clubs drop constraint clubs_sport_check;
alter table public.clubs add constraint clubs_sport_check
  check (sport is null or sport in ('futbol', 'futbol_sala', 'baloncesto', 'voleibol', 'rugby',
                                    'badminton', 'padel', 'tenis', 'atletismo', 'gimnasia', 'natacion'));

-- 2.
create or replace function private.sport_categories(p_sport text)
returns table (name text, min_age smallint, max_age smallint, sort smallint)
language sql
immutable
set search_path = ''
as $$
  select c.name, c.min_age::smallint, c.max_age::smallint, c.sort::smallint
    from (values
      ('futbol', 'Prebenjamín', 6, 7, 1), ('futbol', 'Benjamín', 8, 9, 2), ('futbol', 'Alevín', 10, 11, 3),
      ('futbol', 'Infantil', 12, 13, 4), ('futbol', 'Cadete', 14, 15, 5), ('futbol', 'Juvenil', 16, 18, 6),
      ('futbol', 'Sénior', 19, null, 7),
      ('futbol_sala', 'Prebenjamín', 6, 7, 1), ('futbol_sala', 'Benjamín', 8, 9, 2), ('futbol_sala', 'Alevín', 10, 11, 3),
      ('futbol_sala', 'Infantil', 12, 13, 4), ('futbol_sala', 'Cadete', 14, 15, 5), ('futbol_sala', 'Juvenil', 16, 18, 6),
      ('futbol_sala', 'Sénior', 19, null, 7),
      ('baloncesto', 'Babybasket', 6, 7, 1), ('baloncesto', 'Premini', 8, 9, 2), ('baloncesto', 'Mini', 10, 11, 3),
      ('baloncesto', 'Infantil', 12, 13, 4), ('baloncesto', 'Cadete', 14, 15, 5), ('baloncesto', 'Júnior', 16, 17, 6),
      ('baloncesto', 'Sénior', 18, null, 7),
      ('voleibol', 'Benjamín', 8, 9, 1), ('voleibol', 'Alevín', 10, 11, 2), ('voleibol', 'Infantil', 12, 13, 3),
      ('voleibol', 'Cadete', 14, 15, 4), ('voleibol', 'Juvenil', 16, 17, 5), ('voleibol', 'Júnior', 18, 19, 6),
      ('voleibol', 'Sénior', 20, null, 7),
      ('rugby', 'Sub-6', 4, 5, 1), ('rugby', 'Sub-8', 6, 7, 2), ('rugby', 'Sub-10', 8, 9, 3), ('rugby', 'Sub-12', 10, 11, 4),
      ('rugby', 'Sub-14', 12, 13, 5), ('rugby', 'Sub-16', 14, 15, 6), ('rugby', 'Sub-18', 16, 17, 7), ('rugby', 'Sénior', 18, null, 8),
      ('badminton', 'Sub-11', 6, 10, 1), ('badminton', 'Sub-13', 11, 12, 2), ('badminton', 'Sub-15', 13, 14, 3),
      ('badminton', 'Sub-17', 15, 16, 4), ('badminton', 'Sub-19', 17, 18, 5), ('badminton', 'Absoluto', 19, null, 6),
      ('padel', 'Benjamín', 6, 10, 1), ('padel', 'Alevín', 11, 12, 2), ('padel', 'Infantil', 13, 14, 3),
      ('padel', 'Cadete', 15, 16, 4), ('padel', 'Júnior', 17, 18, 5), ('padel', 'Absoluto', 19, null, 6),
      ('padel', 'Veteranos', 35, null, 7),
      ('tenis', 'Benjamín', 6, 9, 1), ('tenis', 'Alevín', 10, 11, 2), ('tenis', 'Infantil', 12, 13, 3),
      ('tenis', 'Cadete', 14, 15, 4), ('tenis', 'Júnior', 16, 17, 5), ('tenis', 'Absoluto', 18, null, 6),
      ('tenis', 'Veteranos', 35, null, 7),
      ('atletismo', 'Sub-8', 5, 7, 1), ('atletismo', 'Sub-10', 8, 9, 2), ('atletismo', 'Sub-12', 10, 11, 3),
      ('atletismo', 'Sub-14', 12, 13, 4), ('atletismo', 'Sub-16', 14, 15, 5), ('atletismo', 'Sub-18', 16, 17, 6),
      ('atletismo', 'Sub-20', 18, 19, 7), ('atletismo', 'Sub-23', 20, 22, 8), ('atletismo', 'Sénior', 23, null, 9),
      ('atletismo', 'Máster', 35, null, 10),
      ('gimnasia', 'Prebenjamín', 6, 7, 1), ('gimnasia', 'Benjamín', 8, 9, 2), ('gimnasia', 'Alevín', 10, 11, 3),
      ('gimnasia', 'Infantil', 12, 13, 4), ('gimnasia', 'Júnior', 14, 15, 5), ('gimnasia', 'Sénior', 16, null, 6),
      ('natacion', 'Prebenjamín', 6, 8, 1), ('natacion', 'Benjamín', 9, 10, 2), ('natacion', 'Alevín', 11, 12, 3),
      ('natacion', 'Infantil', 13, 14, 4), ('natacion', 'Júnior', 15, 17, 5), ('natacion', 'Absoluto', 18, null, 6),
      ('natacion', 'Máster', 25, null, 7)
    ) as c(sport, name, min_age, max_age, sort)
   where c.sport = p_sport
   order by c.sort;
$$;

-- 3. + 4.
create or replace function private.add_sport_categories(p_club uuid, p_sport text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  insert into public.categories (club_id, name, min_age, max_age, sort)
  select p_club, s.name, s.min_age, s.max_age, s.sort
    from private.sport_categories(p_sport) s
   where not exists (select 1 from public.categories c where c.club_id = p_club and lower(c.name) = lower(s.name))
  on conflict (club_id, name) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke execute on function private.add_sport_categories(uuid, text) from public, anon, authenticated;

create or replace function private.clubs_sport_categories()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sport is not null
     and (tg_op = 'INSERT' or new.sport is distinct from old.sport)
     and not exists (select 1 from public.categories where club_id = new.id) then
    perform private.add_sport_categories(new.id, new.sport);
  end if;
  return new;
end;
$$;

create trigger clubs_sport_categories
  after insert or update of sport on public.clubs
  for each row execute function private.clubs_sport_categories();

create or replace function public.load_sport_categories(p_club uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sport text;
begin
  if not private.has_permission(p_club, 'club.manage') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  select sport into v_sport from public.clubs where id = p_club;
  if v_sport is null then
    raise exception 'choose the sport first' using errcode = '22023';
  end if;
  return private.add_sport_categories(p_club, v_sport);
end;
$$;
revoke execute on function public.load_sport_categories(uuid) from public, anon;
grant execute on function public.load_sport_categories(uuid) to authenticated, service_role;

-- Clubs that already chose their sport and still have no categories get them now.
select private.add_sport_categories(c.id, c.sport)
  from public.clubs c
 where c.sport is not null
   and not exists (select 1 from public.categories k where k.club_id = c.id);

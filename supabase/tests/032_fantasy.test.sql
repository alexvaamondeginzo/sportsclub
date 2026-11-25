-- MAGMA Fantasy: puntos por partido, perfil del jugador y liga entre clubes (migración 20261126000100).
begin;
set search_path = public, tap;
select plan(20);
select tests.seed();

-- --------------------------------------------------------------- puntos
select is((private.fantasy_breakdown('futbol', 'fwd', 70, 1, 0, 0, 3) ->> 'total')::int, 4,
          'forward: goal +3, 70 min +2, 3 conceded -1');
select is((private.fantasy_breakdown('futbol', 'gk', 90, 0, 0, 0, 0) ->> 'total')::int, 7,
          'goalkeeper: clean sheet +5 and full game +2');
select is((private.fantasy_breakdown('futbol', 'def', 30, 1, 0, 0, 4) ->> 'total')::int, 1,
          'defender: goal +6, under 60 min +1, 4 conceded -6');
select is((private.fantasy_breakdown('futbol', 'mid', 0, 0, 0, 0, 0) ->> 'total')::int, 0,
          'not playing scores nothing, not even a clean sheet');
select is((private.fantasy_breakdown('futbol', 'mid', 60, 0, 2, 1, 1) ->> 'cards')::int, -2, 'double yellow: -2 in all');
select is((private.fantasy_breakdown('futbol', 'mid', 60, 0, 1, 1, 1) ->> 'cards')::int, -4, 'yellow then straight red: -1 -3');
select is((private.fantasy_breakdown('futbol_sala', 'fwd', 20, 0, 0, 0, 1) ->> 'minutes')::int, 2, 'futsal: 20 minutes is a full game');

-- --------------------------------------------------------------- perfil
update public.clubs set sport = 'futbol' where id in (tests.id('club_a'), tests.id('club_b'));
insert into public.categories (club_id, name) values (tests.id('club_b'), 'Sub-13');
update public.players set category_id = (select id from public.categories where club_id = tests.id('club_b') and name = 'Sub-13')
 where id = tests.id('kid_b1');

select tests.login_as('guardian_a');
select lives_ok($$
  insert into public.fantasy_profiles (player_id, club_id, alias, dorsal) values (tests.id('kid_a1'), tests.id('club_a'), 'LP10', 10)
$$, 'a family signs their child up with an alias');
select lives_ok($$
  insert into public.fantasy_positions (club_id, player_id, position) values (tests.id('club_a'), tests.id('kid_a1'), 'fwd')
$$, 'and chooses the position');
select throws_ok($$
  insert into public.fantasy_positions (club_id, player_id, position) values (tests.id('club_a'), tests.id('kid_a1'), 'gk')
$$, 'P0001', null, 'the position can only change once every 30 days');
select throws_ok($$
  insert into public.fantasy_profiles (player_id, club_id, alias) values (tests.id('adult_a'), tests.id('club_a'), 'otra')
$$, '42501', null, 'nobody else''s player');
select tests.logout();

select tests.login_as('player_a');
select throws_ok($$
  insert into public.fantasy_profiles (player_id, club_id, alias) values (tests.id('adult_a'), tests.id('club_a'), 'lp10')
$$, '23505', null, 'aliases are unique, whatever the case');
select tests.logout();

-- A rival in another club, same sport and category.
insert into public.fantasy_profiles (player_id, club_id, alias) values (tests.id('kid_b1'), tests.id('club_b'), 'Rayo7');
insert into public.fantasy_positions (club_id, player_id, position) values (tests.id('club_b'), tests.id('kid_b1'), 'gk');
-- Positions chosen well before the games.
update public.fantasy_positions set valid_from = now() - interval '60 days';

-- Last week's games (closed jornada) and one this week (still open).
insert into public.games (id, club_id, opponent, starts_at, status, score_for, score_against) values
  ('00000000-0000-0000-0000-0000000fa001', tests.id('club_a'), 'CD Rival', private.fantasy_cutoff() - interval '2 days', 'played', 2, 1),
  ('00000000-0000-0000-0000-0000000fa002', tests.id('club_a'), 'UD Otro', private.fantasy_cutoff() + interval '1 hour', 'played', 1, 0),
  ('00000000-0000-0000-0000-0000000fb001', tests.id('club_b'), 'CF Sur', private.fantasy_cutoff() - interval '3 days', 'played', 0, 0);
insert into public.game_players (club_id, game_id, player_id, minutes, goals) values
  (tests.id('club_a'), '00000000-0000-0000-0000-0000000fa001', tests.id('kid_a1'), 70, 2),
  (tests.id('club_a'), '00000000-0000-0000-0000-0000000fa002', tests.id('kid_a1'), 70, 1),
  (tests.id('club_b'), '00000000-0000-0000-0000-0000000fb001', tests.id('kid_b1'), 90, 0);

-- --------------------------------------------------------------- liga
select tests.login_as('guardian_a');
select ok(exists (select 1 from public.fantasy_my_leagues() where sport = 'futbol' and category = 'Sub-13'), 'the family sees their league');
select is((select count(*) from public.fantasy_standings('futbol', 'Sub-13')), 2::bigint, 'the table brings players from both clubs');
select is((select points from public.fantasy_standings('futbol', 'Sub-13') where alias = 'LP10'), 8,
          'only the closed jornada counts: 2 goals +6, 70 min +2');
select is((select club from public.fantasy_standings('futbol', 'Sub-13') where alias = 'Rayo7'), 'Pádel Sur',
          'rivals show their alias and club');
select ok((select mine from public.fantasy_standings('futbol', 'Sub-13') where alias = 'LP10'), 'and the family spots their child');
select is((select count(*) from public.fantasy_player_games(tests.id('kid_a1'))), 2::bigint,
          'the player''s own list includes the jornada in progress');
select is((select count(*) from public.fantasy_player_games(tests.id('kid_b1'))), 0::bigint, 'but not other clubs'' players');
select tests.logout();

select tests.login_as('admin_b');
select is((select count(*) from public.fantasy_profiles), 1::bigint, 'another club cannot read profiles directly');
select tests.logout();

select * from finish();
rollback;

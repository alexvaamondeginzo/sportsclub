-- MAGMA Cromos: sobres semanales según la jornada del Fantasy y álbum (migración 20261127000200).
begin;
set search_path = public, tap;
select plan(17);
select tests.seed();

select is(array[private.sticker_tier(1, 100), private.sticker_tier(5, 100), private.sticker_tier(6, 100), private.sticker_tier(20, 100),
                 private.sticker_tier(21, 100), private.sticker_tier(80, 100), private.sticker_tier(81, 100), private.sticker_tier(95, 100),
                 private.sticker_tier(96, 100)],
          array[1, 1, 2, 2, 3, 3, 4, 4, 5]::smallint[], 'packs: 5 % / 15 % / 60 % / 15 % / 5 %');
select is(private.sticker_tier(1, 1), 1::smallint, 'alone in the league: best pack');

-- Same setting as the Fantasy test: football, Sub-13 in both clubs.
update public.clubs set sport = 'futbol' where id in (tests.id('club_a'), tests.id('club_b'));
insert into public.categories (club_id, name) values (tests.id('club_b'), 'Sub-13');
update public.players set category_id = (select id from public.categories where club_id = tests.id('club_b') and name = 'Sub-13')
 where id = tests.id('kid_b1');
insert into public.fantasy_profiles (player_id, club_id, alias) values
  (tests.id('kid_a1'), tests.id('club_a'), 'LP10'), (tests.id('kid_b1'), tests.id('club_b'), 'Rayo7');
insert into public.fantasy_positions (club_id, player_id, position) values
  (tests.id('club_a'), tests.id('kid_a1'), 'fwd'), (tests.id('club_b'), tests.id('kid_b1'), 'gk');
update public.fantasy_positions set valid_from = now() - interval '60 days';
insert into public.games (id, club_id, opponent, starts_at, status, score_for, score_against) values
  ('00000000-0000-0000-0000-0000000fa001', tests.id('club_a'), 'CD Rival', private.fantasy_cutoff() - interval '2 days', 'played', 3, 0),
  ('00000000-0000-0000-0000-0000000fb001', tests.id('club_b'), 'CF Sur', private.fantasy_cutoff() - interval '3 days', 'played', 0, 4);
insert into public.game_players (club_id, game_id, player_id, minutes, goals) values
  (tests.id('club_a'), '00000000-0000-0000-0000-0000000fa001', tests.id('kid_a1'), 70, 3),
  (tests.id('club_b'), '00000000-0000-0000-0000-0000000fb001', tests.id('kid_b1'), 90, 0);
with i as (insert into public.institutions (name, slug) values ('Cabildo de prueba', 'cabildo-prueba') returning id)
insert into public.facilities (institution_id, name, municipality) select id, 'Ciudad Deportiva Lanzarote', 'Arrecife' from i;

select tests.login_as('guardian_a');
select isnt(public.sticker_open_pack(tests.id('kid_a1')), null, 'a family opens the week''s pack');
select is((select tier from public.sticker_packs where player_id = tests.id('kid_a1')), 1::smallint, 'top of the week: best pack');
select is((select count(*) from public.sticker_pack_cards), 6::bigint, 'with 6 stickers');
select is((select sum(copies) from public.sticker_collection where player_id = tests.id('kid_a1')), 6::bigint, 'that go into the album');
select is(public.sticker_open_pack(tests.id('kid_a1')),
          (select id from public.sticker_packs where player_id = tests.id('kid_a1')), 'opening again shows the same pack');
select is((select count(*) from public.sticker_pack_cards), 6::bigint, 'without new stickers');
select throws_ok($$ select public.sticker_open_pack(tests.id('kid_b1')) $$, '42501', null, 'not someone else''s player');
select ok(exists (select 1 from public.sticker_album(tests.id('kid_a1')) where kind = 'club'), 'the album has the clubs');
select ok(exists (select 1 from public.sticker_album(tests.id('kid_a1')) where kind = 'stadium'), 'the stadiums');
select is((select title from public.sticker_album(tests.id('kid_a1')) where player_id = tests.id('kid_b1')), 'Rayo7',
          'and players of other clubs, by alias without consent');
select is((select photo_path from public.sticker_album(tests.id('kid_a1')) where player_id = tests.id('kid_b1')), null::text, 'and no photo');
select tests.logout();

select tests.login_as('guardian_b');
select isnt(public.sticker_open_pack(tests.id('kid_b1')), null, 'the last of the week also gets a pack');
select is((select tier from public.sticker_packs where player_id = tests.id('kid_b1')), 3::smallint,
          '2nd of 2 is in the middle 60 %: the middle pack');
select tests.logout();

-- With the family's consent the sticker shows the name.
insert into public.consents (club_id, player_id, kind, document_version) values (tests.id('club_b'), tests.id('kid_b1'), 'stickers', 'v1');
select tests.login_as('guardian_a');
select isnt((select title from public.sticker_album(tests.id('kid_a1')) where player_id = tests.id('kid_b1')), 'Rayo7',
            'with consent: name and initial');
select is((select count(*) from public.sticker_album(tests.id('kid_b1'))), 0::bigint, 'nobody sees another family''s album');
select tests.logout();

select * from finish();
rollback;

-- Fase 2: instituciones, vínculo con clubes, panel agregado, instalaciones
-- municipales, centros educativos y Juegos Escolares (migration 20261126000200).
begin;
set search_path = public, tap;
select plan(73);
select tests.seed();

select tests.create_user('inst_admin');
select tests.create_user('inst_b');
select tests.create_user('teacher');
select tests.create_user('staffer');
update auth.users set email_confirmed_at = now()
 where id in (tests.id('inst_admin'), tests.id('inst_b'), tests.id('teacher'), tests.id('staffer'), tests.id('outsider'));

create temp table f (k text primary key, v text) on commit drop;
grant all on f to authenticated;
insert into f values
  ('club_a_players', (select count(*)::text from public.players where club_id = tests.id('club_a')
                         and (status <> 'left' or left_on is not null) and joined_on <= current_date)),
  ('kid_name', (select first_name from public.players where id = tests.id('kid_a1'))),
  ('from', (date_trunc('month', current_date) - interval '11 months')::date::text),
  ('to', (date_trunc('month', current_date) + interval '1 month - 1 day')::date::text);

-- ------------------------------------------------------------------ 1. alta por la plataforma
select tests.login_as('admin_a');
select throws_ok($$ select public.create_institution('Cabildo de Prueba', 'cabildo', 'island_council', 'inst_admin@test.local') $$,
                 '42501', null, 'only the platform creates institutions');
select tests.logout();

select tests.login_as('platform');
insert into f select 'tok_admin', public.create_institution('Cabildo de Prueba', 'cabildo', 'island_council', 'inst_admin@test.local', 'Cabildo');
insert into f select 'tok_b', public.create_institution('Ayuntamiento de Prueba', 'ayto', 'municipality', 'inst_b@test.local');
select is((select count(*)::int from public.platform_institutions()), 2, 'the platform lists them');
select tests.logout();

insert into f values ('cabildo', (select id::text from public.institutions where slug = 'cabildo')),
                     ('ayto', (select id::text from public.institutions where slug = 'ayto'));

select tests.login_as('outsider');
select is((select count(*)::int from public.institutions), 2, 'any signed-in user can find an active institution');
select throws_ok($$ select public.accept_institution_invitation((select v from f where k = 'tok_admin')) $$,
                 '42501', null, 'an invitation cannot be used from another account');
select throws_ok($$ select * from public.platform_institutions() $$, '42501', null, 'nor list them as the platform');
select tests.logout();

select tests.login_as('inst_admin');
select is((public.accept_institution_invitation((select v from f where k = 'tok_admin')) ->> 'slug'), 'cabildo',
          'the invited person joins the institution');
select is((select role from public.institution_members where user_id = tests.id('inst_admin')), 'admin', 'as its admin');
select throws_ok($$ select public.accept_institution_invitation((select v from f where k = 'tok_admin')) $$,
                 '22023', null, 'an invitation works only once');
select is((select count(*)::int from public.my_institution_places()), 1, 'the institution appears among their places');
select tests.logout();

select tests.login_as('inst_b');
select lives_ok($$ select public.accept_institution_invitation((select v from f where k = 'tok_b')) $$, 'the town hall joins its own');
select tests.logout();

select tests.login_as('platform');
select throws_ok($$ select public.institution_invite((select v::uuid from f where k = 'cabildo'), 'platform@test.local', 'admin') $$,
                 '42501', null, 'the platform cannot invite itself into an institution that has an admin');
select tests.logout();

-- ------------------------------------------------------------------ 2. vínculo del club
select tests.login_as('inst_admin');
select is((public.institution_report((select v::uuid from f where k = 'cabildo'), (select v::date from f where k = 'from'), (select v::date from f where k = 'to')) ->> 'clubs_count')::int, 0,
          'before any club links, the panel is empty');
select tests.logout();

select tests.login_as('coach_a');
select throws_ok($$ insert into public.club_institution_links (club_id, institution_id, linked_by)
                    values (tests.id('club_a'), (select v::uuid from f where k = 'cabildo'), tests.id('coach_a')) $$,
                 '42501', null, 'a coach cannot link the club');
select tests.logout();

select tests.login_as('admin_a');
select lives_ok($$ insert into public.club_institution_links (club_id, institution_id, linked_by)
                   values (tests.id('club_a'), (select v::uuid from f where k = 'cabildo'), tests.id('admin_a')) $$,
                'the board links the club to the institution');
update public.players set adapted = true where id = tests.id('kid_a1');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*)::int from public.club_institution_links), 0, 'families do not see the link');
select tests.logout();

-- ------------------------------------------------------------------ 3. panel agregado
select tests.login_as('inst_admin');
insert into f select 'report', public.institution_report((select v::uuid from f where k = 'cabildo'), (select v::date from f where k = 'from'), (select v::date from f where k = 'to'))::text;
select is(((select v::jsonb from f where k = 'report') ->> 'clubs_count')::int, 1, 'the panel counts the linked club');
select is(((select v::jsonb from f where k = 'report') -> 'players' ->> 'total')::int, (select v::int from f where k = 'club_a_players'),
          'and its players');
select is(((select v::jsonb from f where k = 'report') -> 'players' ->> 'adapted')::int, -1, 'a single adapted player shows as «less than 3»');
select ok(position((select v from f where k = 'kid_name') in (select v from f where k = 'report')) = 0, 'no player name appears anywhere');
select ok(not ((select v::jsonb from f where k = 'report') -> 'players' ? 'other'), '«other» is never shown apart from «not stated»');
select throws_ok($$ select public.institution_report((select v::uuid from f where k = 'cabildo'), current_date, current_date) $$,
                 '22023', null, 'only whole months: no one-day windows');
select is((select count(*)::int from public.institution_clubs((select v::uuid from f where k = 'cabildo'))), 1, 'it sees the club''s name');
select is((select count(*)::int from public.players), 0, 'but none of its players directly');
select tests.logout();

select tests.login_as('inst_b');
select throws_ok($$ select public.institution_report((select v::uuid from f where k = 'cabildo'), (select v::date from f where k = 'from'), (select v::date from f where k = 'to')) $$,
                 '42501', null, 'another institution cannot open the panel');
select throws_ok($$ select * from public.institution_clubs((select v::uuid from f where k = 'cabildo')) $$,
                 '42501', null, 'nor list its clubs');
select tests.logout();

select tests.login_as('admin_a');
select throws_ok($$ select public.institution_report((select v::uuid from f where k = 'cabildo'), (select v::date from f where k = 'from'), (select v::date from f where k = 'to')) $$,
                 '42501', null, 'nor a club''s board');
select tests.logout();

-- ------------------------------------------------------------------ 4. instalaciones
select tests.login_as('inst_admin');
insert into public.facilities (institution_id, name, opens_at, closes_at)
values ((select v::uuid from f where k = 'cabildo'), 'Pabellón Insular', '08:00', '22:00');
insert into public.facility_spaces (facility_id, institution_id, name)
select id, institution_id, 'Pista 1' from public.facilities where name = 'Pabellón Insular';
insert into f select 'space', id::text from public.facility_spaces where name = 'Pista 1';
select lives_ok($$ insert into public.facility_slots (institution_id, space_id, assigned_club, weekday, starts_at, ends_at)
                   values ((select v::uuid from f where k = 'cabildo'), (select v::uuid from f where k = 'space'), tests.id('club_a'), 1, '17:00', '19:00') $$,
                'the institution gives a weekly slot to a linked club');
select throws_ok($$ insert into public.facility_slots (institution_id, space_id, assigned_club, weekday, starts_at, ends_at)
                    values ((select v::uuid from f where k = 'cabildo'), (select v::uuid from f where k = 'space'), tests.id('club_b'), 2, '17:00', '19:00') $$,
                 '23514', null, 'not to a club that is not linked');
select throws_ok($$ insert into public.facility_slots (institution_id, space_id, label, weekday, starts_at, ends_at)
                    values ((select v::uuid from f where k = 'cabildo'), (select v::uuid from f where k = 'space'), 'Mantenimiento', 1, '18:00', '20:00') $$,
                 '23P01', null, 'two slots never overlap');
select throws_ok($$ insert into public.facility_slots (institution_id, space_id, label, weekday, starts_at, ends_at)
                    values ((select v::uuid from f where k = 'cabildo'), (select v::uuid from f where k = 'space'), 'Escuela', 3, '21:00', '23:00') $$,
                 '23514', null, 'and stay inside the opening hours');
select lives_ok($$ insert into public.facility_slots (institution_id, space_id, label, weekday, starts_at, ends_at)
                   values ((select v::uuid from f where k = 'cabildo'), (select v::uuid from f where k = 'space'), 'Mantenimiento', 1, '19:00', '20:00') $$,
                'a slot can be a named use instead of a club');
select tests.logout();

select tests.login_as('coach_a');
select is((select count(*)::int from public.facility_slots), 1, 'the club sees its own slot, not the others');
select is((select name from public.facilities), 'Pabellón Insular', 'and the facility where it trains');
select throws_ok($$ insert into public.facility_slots (institution_id, space_id, assigned_club, weekday, starts_at, ends_at)
                    values ((select v::uuid from f where k = 'cabildo'), (select v::uuid from f where k = 'space'), tests.id('club_a'), 4, '10:00', '11:00') $$,
                 '42501', null, 'but cannot give itself slots');
select tests.logout();

select tests.login_as('admin_b');
select is((select count(*)::int from public.facility_slots), 0, 'another club sees no slots');
select is((select count(*)::int from public.facilities), 0, 'nor the facility');
select tests.logout();

-- ------------------------------------------------------------------ 5. centros y cuentas
select tests.login_as('inst_admin');
insert into public.schools (institution_id, name, municipality) values ((select v::uuid from f where k = 'cabildo'), 'CEIP Prueba', 'Teguise');
insert into public.schools (institution_id, name) values ((select v::uuid from f where k = 'cabildo'), 'IES Otro');
insert into f select 'school', id::text from public.schools where name = 'CEIP Prueba';
insert into f select 'school2', id::text from public.schools where name = 'IES Otro';
insert into f select 'tok_teacher', public.institution_invite((select v::uuid from f where k = 'cabildo'), 'Teacher@test.local', 'school', (select v::uuid from f where k = 'school'));
insert into f select 'tok_staff', public.institution_invite((select v::uuid from f where k = 'cabildo'), 'staffer@test.local', 'staff');
select tests.logout();

select tests.login_as('teacher');
select is((public.accept_institution_invitation((select v from f where k = 'tok_teacher')) ->> 'kind'), 'school', 'the teacher joins the school''s account');
select is((select count(*)::int from public.schools), 2, 'and sees the schools taking part');
select throws_ok($$ select public.institution_invite((select v::uuid from f where k = 'cabildo'), 'x@test.local', 'staff') $$,
                 '42501', null, 'a school cannot invite to the institution''s team');
select throws_ok($$ select * from public.institution_people((select v::uuid from f where k = 'cabildo')) $$,
                 '42501', null, 'nor read its people');
select tests.logout();

select tests.login_as('staffer');
select is((public.accept_institution_invitation((select v from f where k = 'tok_staff')) ->> 'kind'), 'institution', 'a technician joins the team');
select throws_ok($$ select public.institution_invite((select v::uuid from f where k = 'cabildo'), 'y@test.local', 'admin') $$,
                 '42501', null, 'only admins invite to the team');
select tests.logout();

select tests.login_as('outsider');
select is((select count(*)::int from public.schools), 0, 'outsiders see no schools');
select tests.logout();

-- ------------------------------------------------------------------ 6. Juegos Escolares
select tests.login_as('inst_admin');
insert into public.school_editions (institution_id, name, starts_on, ends_on, registration_closes_on)
values ((select v::uuid from f where k = 'cabildo'), 'Juegos Escolares 2026/27', current_date, current_date + 180, current_date + 10);
insert into f select 'edition', id::text from public.school_editions;
insert into public.school_competitions (edition_id, institution_id, sport, category, gender)
values ((select v::uuid from f where k = 'edition'), (select v::uuid from f where k = 'cabildo'), 'futbol_sala', 'alevin', 'mixed');
insert into f select 'comp', id::text from public.school_competitions;
select tests.logout();

select tests.login_as('teacher');
select is((select count(*)::int from public.school_editions), 0, 'a draft edition is not visible to schools');
select tests.logout();

select tests.login_as('inst_admin');
update public.school_editions set status = 'open';
select tests.logout();

select tests.login_as('teacher');
select is((select count(*)::int from public.school_competitions), 1, 'once open, schools see its competitions');
select lives_ok($$ insert into public.school_teams (competition_id, institution_id, school_id, name, female_count, male_count, created_by)
                   values ((select v::uuid from f where k = 'comp'), (select v::uuid from f where k = 'cabildo'), (select v::uuid from f where k = 'school'),
                           'CEIP Prueba A', 5, 6, tests.id('teacher')) $$,
                'the school enters a team');
select throws_ok($$ insert into public.school_teams (competition_id, institution_id, school_id, name, status, created_by)
                    values ((select v::uuid from f where k = 'comp'), (select v::uuid from f where k = 'cabildo'), (select v::uuid from f where k = 'school'),
                            'CEIP Prueba B', 'accepted', tests.id('teacher')) $$,
                 '42501', null, 'but cannot accept it itself');
select throws_ok($$ insert into public.school_teams (competition_id, institution_id, school_id, name, created_by)
                    values ((select v::uuid from f where k = 'comp'), (select v::uuid from f where k = 'cabildo'), (select v::uuid from f where k = 'school2'),
                            'IES Otro A', tests.id('teacher')) $$,
                 '42501', null, 'nor enter a team for another school');
select tests.logout();

select tests.login_as('admin_a');
select lives_ok($$ insert into public.school_teams (competition_id, institution_id, entrant_club, name, female_count, male_count, created_by)
                   values ((select v::uuid from f where k = 'comp'), (select v::uuid from f where k = 'cabildo'), tests.id('club_a'),
                           'Club A Escolar', 4, 7, tests.id('admin_a')) $$,
                'a linked club enters a team too');
select tests.logout();

select tests.login_as('staffer');
update public.institution_members set role = 'admin' where user_id = tests.id('staffer');
select tests.logout();
select is((select role from public.institution_members where user_id = tests.id('staffer')), 'staff', 'staff cannot make themselves admin');

select tests.login_as('inst_b');
select throws_ok($$ insert into public.school_teams (competition_id, institution_id, school_id, name, created_by)
                    values ((select v::uuid from f where k = 'comp'), (select v::uuid from f where k = 'ayto'), (select v::uuid from f where k = 'school'),
                            'Intruso', tests.id('inst_b')) $$,
                 '42501', null, 'another institution cannot add teams to this competition');
select tests.logout();

select tests.login_as('admin_b');
select throws_ok($$ insert into public.school_teams (competition_id, institution_id, entrant_club, name, created_by)
                    values ((select v::uuid from f where k = 'comp'), (select v::uuid from f where k = 'cabildo'), tests.id('club_b'),
                            'Club B Escolar', tests.id('admin_b')) $$,
                 '23514', null, 'a club that is not linked cannot');
select tests.logout();

select tests.login_as('teacher');
select is((select count(*)::int from public.school_teams), 2, 'participants see every team entered');
select throws_ok($$ update public.school_teams set status = 'accepted' where name = 'CEIP Prueba A' $$,
                 '42501', null, 'accepting is the institution''s job');
select tests.logout();
select is((select status from public.school_teams where name = 'CEIP Prueba A'), 'pending', 'a school cannot accept its own team');

select tests.login_as('inst_admin');
select throws_ok($$ insert into public.school_matches (competition_id, institution_id, home_team, away_team)
                    select (select v::uuid from f where k = 'comp'), (select v::uuid from f where k = 'cabildo'),
                           (select id from public.school_teams where name = 'CEIP Prueba A'), (select id from public.school_teams where name = 'Club A Escolar') $$,
                 '23514', null, 'a match needs both teams accepted');
update public.school_teams set status = 'accepted';
select lives_ok($$ insert into public.school_matches (competition_id, institution_id, home_team, away_team, starts_at, space_id)
                   select (select v::uuid from f where k = 'comp'), (select v::uuid from f where k = 'cabildo'),
                          (select id from public.school_teams where name = 'CEIP Prueba A'), (select id from public.school_teams where name = 'Club A Escolar'),
                          now() + interval '3 days', (select v::uuid from f where k = 'space') $$,
                'the institution schedules the match at its facility');
select throws_ok($$ update public.school_matches set status = 'played' $$, '23514', null, 'a played match needs its score');
select lives_ok($$ update public.school_matches set status = 'played', home_score = 3, away_score = 2 $$, 'and records the result');
select tests.logout();

select tests.login_as('teacher');
select is((select name from public.facility_spaces), 'Pista 1', 'a school sees the space where its match is played');
select is((select count(*)::int from public.facility_slots), 0, 'but none of the facility''s slots');
update public.school_matches set home_score = 9;
select tests.logout();
select is((select home_score::int from public.school_matches), 3, 'schools cannot change results');

-- Registration closes; a school can still withdraw, then nothing more.
update public.school_editions set registration_closes_on = current_date - 1;
select tests.login_as('teacher');
select throws_ok($$ insert into public.school_teams (competition_id, institution_id, school_id, name, created_by)
                    values ((select v::uuid from f where k = 'comp'), (select v::uuid from f where k = 'cabildo'), (select v::uuid from f where k = 'school'),
                            'CEIP Prueba C', tests.id('teacher')) $$,
                 '23514', null, 'after the deadline no more teams');
select lives_ok($$ update public.school_teams set status = 'withdrawn' where name = 'CEIP Prueba A' $$, 'but a school can withdraw');
select throws_ok($$ update public.school_teams set status = 'pending', name = 'Otra vez' where name = 'CEIP Prueba A' $$,
                 '42501', null, 'and a withdrawn team stays withdrawn');
select tests.logout();

-- ------------------------------------------------------------------ 7. equipo y desvinculación
select tests.login_as('staffer');
select throws_ok($$ update public.institution_members set user_id = tests.id('outsider') where user_id = tests.id('staffer') $$,
                 '42501', null, 'nobody can swap the person of a membership');
select throws_ok($$ update public.facilities set institution_id = (select v::uuid from f where k = 'ayto') $$,
                 '42501', null, 'nor move a facility to another institution');
select tests.logout();
select tests.login_as('inst_admin');
select throws_ok($$ update public.institution_invitations set role = 'admin', school_id = null where role = 'school' $$,
                 '42501', null, 'an invitation cannot be turned into another one');
select throws_ok($$ update public.institution_members set role = 'staff' where user_id = tests.id('inst_admin') $$,
                 '23514', null, 'the last admin cannot step down');
delete from public.institution_members where user_id = tests.id('inst_admin');
select tests.logout();
select is((select count(*)::int from public.institution_members where user_id = tests.id('inst_admin')), 1, 'nor remove themselves');

select tests.login_as('admin_a');
delete from public.club_institution_links where club_id = tests.id('club_a');
select tests.logout();
select is((select count(*)::int from public.facility_slots where assigned_club = tests.id('club_a')), 0, 'unlinking frees the club''s slots');
select is((select status from public.school_teams where entrant_club = tests.id('club_a')), 'withdrawn', 'and withdraws its school games teams');

select tests.login_as('inst_admin');
select is(((public.institution_report((select v::uuid from f where k = 'cabildo'), (select v::date from f where k = 'from'), (select v::date from f where k = 'to'))) ->> 'clubs_count')::int, 0,
          'and the club leaves the panel');
select tests.logout();

select * from finish();
rollback;

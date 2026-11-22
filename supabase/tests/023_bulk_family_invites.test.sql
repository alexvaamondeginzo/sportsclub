-- J1: invite every family at once (migration 20261123000100).
begin;
set search_path = public, tap;
select plan(11);
select tests.seed();

-- Two siblings sharing an e-mail, an adult, one without e-mail, one already invited, one inactive.
insert into public.players (id, club_id, first_name, last_name, birth_date, contact_email, status) values
  ('00000000-0000-4000-8000-00000000b101', tests.id('club_a'), 'Ana',   'Ruiz', current_date - interval '10 years', 'Familia.Ruiz@test.local', 'active'),
  ('00000000-0000-4000-8000-00000000b102', tests.id('club_a'), 'Pablo', 'Ruiz', current_date - interval '8 years',  'familia.ruiz@test.local', 'active'),
  ('00000000-0000-4000-8000-00000000b103', tests.id('club_a'), 'Marta', 'Gil',  current_date - interval '30 years', 'marta@test.local',        'active'),
  ('00000000-0000-4000-8000-00000000b104', tests.id('club_a'), 'Leo',   'Sanz', null,                               null,                      'active'),
  ('00000000-0000-4000-8000-00000000b105', tests.id('club_a'), 'Iker',  'Paz',  current_date - interval '9 years',  'paz@test.local',          'active'),
  ('00000000-0000-4000-8000-00000000b106', tests.id('club_a'), 'Noa',   'Vela', current_date - interval '9 years',  'vela@test.local',         'inactive');
insert into public.invitations (club_id, email, role, player_ids, token_hash)
  values (tests.id('club_a'), 'paz@test.local', 'guardian', array['00000000-0000-4000-8000-00000000b105'::uuid], 'already-open');

select tests.login_as('coach_a');
select throws_ok($$ select * from public.invite_pending_families(tests.id('club_a')) $$, '42501', null,
                 'a coach without players.write cannot invite in bulk');
select tests.logout();

select tests.login_as('admin_b');
select throws_ok($$ select * from public.invite_pending_families(tests.id('club_a')) $$, '42501', null,
                 'another club cannot invite our families');
select tests.logout();

select tests.login_as('admin_a');
create temp table dry as select * from public.invite_pending_families(tests.id('club_a'), true);
select ok((select bool_and(token is null) from dry), 'a dry run returns no tokens');
select is((select count(*) from public.invitations where email in ('familia.ruiz@test.local', 'marta@test.local')), 0::bigint,
          'and writes nothing');

create temp table run as select * from public.invite_pending_families(tests.id('club_a'));
select results_eq(
  $$ select role, player_count from run where email = 'familia.ruiz@test.local' $$,
  $$ values ('guardian'::text, 2) $$,
  'siblings sharing an e-mail get one guardian invitation for both'
);
select results_eq(
  $$ select role, player_count from run where email = 'marta@test.local' $$,
  $$ values ('player'::text, 1) $$,
  'an adult is invited as the player themselves'
);
select ok(not exists (select 1 from run where email in ('paz@test.local', 'vela@test.local')),
          'players with an open invitation or inactive are skipped');
select ok((select bool_and(length(token) = 64) from run), 'each invitation comes with a token');
select is((select player_ids from public.invitations where email = 'familia.ruiz@test.local'),
          array['00000000-0000-4000-8000-00000000b101', '00000000-0000-4000-8000-00000000b102']::uuid[],
          'the invitation covers both siblings');
select ok((select bool_and(p.club_id = tests.id('club_a'))
             from run r join public.invitations i on i.email = r.email
             cross join lateral unnest(i.player_ids) x(pid) join public.players p on p.id = x.pid),
          'only players of the club are included');
select is((select count(*) from public.invite_pending_families(tests.id('club_a'))
            where email in ('familia.ruiz@test.local', 'marta@test.local')), 0::bigint,
          'running it again invites nobody twice');
select tests.logout();

select * from finish();
rollback;

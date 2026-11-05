-- Tenant isolation: nobody sees, changes or links data across clubs.
begin;
set search_path = public, tap;
select plan(16);
select tests.seed();

-- Sanity: the generic check is not vacuous (admin A does see club A data).
select tests.login_as('admin_a');
select isnt_empty(
  $$ select * from tests.visible_rows_of_club(tests.id('club_a')) $$,
  'admin A sees club A data (control)'
);
select is_empty(
  $$ select * from tests.visible_rows_of_club(tests.id('club_b')) $$,
  'admin A sees no row of club B in any table or view'
);
select tests.logout();

select tests.login_as('admin_b');
select is_empty(
  $$ select * from tests.visible_rows_of_club(tests.id('club_a')) $$,
  'admin B sees no row of club A in any table or view'
);
select tests.logout();

select tests.login_as('guardian_b');
select is_empty(
  $$ select * from tests.visible_rows_of_club(tests.id('club_a')) $$,
  'guardian B sees no row of club A'
);
select tests.logout();

select tests.login_as('outsider');
select is_empty(
  $$ select * from tests.visible_rows_of_club(tests.id('club_a'))
     union all select * from tests.visible_rows_of_club(tests.id('club_b')) $$,
  'a user with no membership sees nothing of either club'
);
select tests.logout();

-- Writes across clubs
select tests.login_as('admin_b');
select throws_ok(
  $$ insert into public.players (club_id, first_name, last_name) values (tests.id('club_a'), 'Intruso', 'B') $$,
  '42501', null,
  'admin B cannot create a player in club A'
);
select lives_ok(
  $$ update public.players set first_name = 'Hackeado' where id = tests.id('kid_a1') $$,
  'admin B update on a club A player runs…'
);
select throws_ok(
  $$ delete from public.charges where club_id = tests.id('club_a') $$,
  '42501', null,
  'charges are never deleted, in any club (they are cancelled)'
);
select throws_ok(
  $$ select public.create_invitation(tests.id('club_a'), 'x@test.local', 'admin') $$,
  '42501', null,
  'admin B cannot invite anyone into club A'
);
select throws_ok(
  $$ select public.generate_monthly_charges(tests.id('club_a'), date '2026-11-01') $$,
  '42501', null,
  'admin B cannot generate charges for club A'
);
select tests.logout();

select is((select first_name from public.players where id = tests.id('kid_a1')), 'Lucía',
  '…but the club A player is unchanged');
select is((select count(*) from public.charges where club_id = tests.id('club_a')), 2::bigint,
  '…and the club A charges still exist');

-- The database itself refuses cross-club links, even for the owner.
select throws_ok(
  $$ insert into public.group_players (club_id, group_id, player_id)
     values (tests.id('club_a'), tests.id('group_a1'), tests.id('kid_b1')) $$,
  '23503', null,
  'a club B player cannot be put in a club A group (composite foreign key)'
);
select throws_ok(
  $$ insert into public.attendance (club_id, session_id, player_id, status)
     values (tests.id('club_b'), tests.id('session_a1'), tests.id('kid_b1'), 'present') $$,
  '23503', null,
  'attendance cannot mix a club A session with a club B player'
);

-- Someone who is admin of both clubs still cannot move a row between them.
insert into public.club_members (club_id, user_id, role) values (tests.id('club_b'), tests.id('admin_a'), 'admin');
select tests.login_as('admin_a');
select throws_ok(
  $$ update public.players set club_id = tests.id('club_b') where id = tests.id('kid_a2') $$,
  '42501', 'club_id cannot be changed',
  'rows never move to another club, even for a two-club admin'
);
select tests.logout();

-- A forged club_id in a write is rejected by RLS, not trusted.
select tests.login_as('coach_a');
select throws_ok(
  $$ insert into public.training_sessions (club_id, group_id, starts_at, ends_at)
     values (tests.id('club_b'), tests.id('group_b1'), now() + interval '1 day', now() + interval '1 day 1 hour') $$,
  '42501', null,
  'a coach cannot create sessions in another club by sending its club_id'
);
select tests.logout();

select * from finish();
rollback;

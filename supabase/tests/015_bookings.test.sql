-- Phase 10b: court bookings (migration 1800).
begin;
set search_path = public, tap;
select plan(28);
select tests.seed();

-- Local time in the club (Europe/Madrid), n days from today.
create or replace function pg_temp.at(n integer, t text) returns timestamptz
language sql as $$ select ((current_date + n) + t::time) at time zone 'Europe/Madrid' $$;

insert into public.venues (club_id, name) values (tests.id('club_a'), 'Polideportivo') returning id \gset v_
insert into public.courts (club_id, venue_id, name) values (tests.id('club_a'), :'v_id', 'Pista 1') returning id \gset c1_
insert into public.courts (club_id, venue_id, name) values (tests.id('club_a'), :'v_id', 'Pista 2') returning id \gset c2_
create temp table t (k text primary key, v uuid);
insert into t values ('c1', :'c1_id'), ('c2', :'c2_id');
grant all on t to authenticated;
grant execute on function pg_temp.at(integer, text) to authenticated;

-- ---------------------------------------------------------------- module
-- The plan includes it; switched off by hand to test the module gate.
delete from public.club_modules where club_id = tests.id('club_a') and module_key = 'bookings';
select tests.login_as('guardian_a');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '10:00'), 60) $$,
                 '42501', null, 'without the module nobody can book');
select tests.logout();
insert into public.club_modules (club_id, module_key) values (tests.id('club_a'), 'bookings');

-- ---------------------------------------------------------------- members within the rules
select tests.login_as('guardian_a');
insert into t select 'g1', public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '10:00'), 60);
select ok((select v from t where k = 'g1') is not null, 'a family books a court');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '07:00'), 60) $$,
                 '22023', 'outside opening hours', 'not before opening');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '22:30'), 60) $$,
                 '22023', null, 'nor ending after closing');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '11:15'), 60) $$,
                 '22023', 'bookings start on the slot grid', 'only on the slot grid');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '12:00'), 120) $$,
                 '22023', 'invalid booking length', 'not longer than the club allows');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(10, '10:00'), 60) $$,
                 '22023', 'too far ahead', 'not too far ahead');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(-1, '10:00'), 60) $$,
                 '22023', 'bookings must be in the future', 'not in the past');
insert into t select 'g2', public.book_court(tests.id('club_a'), (select v from t where k = 'c2'), pg_temp.at(2, '10:00'), 60);
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c2'), pg_temp.at(3, '10:00'), 60) $$,
                 '22023', 'too many active bookings', 'no more than the club''s limit at once');
select throws_ok($$ insert into public.court_bookings (club_id, court_id, starts_at, ends_at)
                    values (tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '15:00'), pg_temp.at(1, '16:00')) $$,
                 '42501', null, 'nobody writes bookings directly (only through the rules)');
select tests.logout();

select tests.login_as('player_a');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '10:00'), 60) $$,
                 '23P01', 'the court is busy', 'two bookings never overlap');
select lives_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '11:00'), 60) $$,
                'right after is fine');
select tests.logout();

-- ---------------------------------------------------------------- training blocks the court
update public.training_sessions
   set court_id = (select v from t where k = 'c2'), starts_at = pg_temp.at(1, '18:00'), ends_at = pg_temp.at(1, '19:30')
 where id = tests.id('session_a1');
select tests.login_as('player_a');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c2'), pg_temp.at(1, '19:00'), 60) $$,
                 '23P01', 'the court is busy', 'a training session on the court blocks it');

-- ---------------------------------------------------------------- what each one sees
select is((select count(*) from public.court_day(tests.id('club_a'), current_date + 1)), 3::bigint, 'the day shows bookings and training');
select is((select label from public.court_day(tests.id('club_a'), current_date + 1) where starts_at = pg_temp.at(1, '10:00')), 'Reservada',
          'other people''s bookings show as occupied');
select ok((select booker is null and booking_id is null from public.court_day(tests.id('club_a'), current_date + 1) where starts_at = pg_temp.at(1, '10:00')),
          'without who booked it');
select is((select count(*) from public.court_bookings), 1::bigint, 'and only your own bookings are readable directly');
select tests.logout();

select tests.login_as('admin_a');
select is((select booker from public.court_day(tests.id('club_a'), current_date + 1) where starts_at = pg_temp.at(1, '10:00')),
          (select coalesce(nullif(full_name, ''), 'Miembro') from public.profiles where id = tests.id('guardian_a')), 'managers see who booked');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '14:00'), 120, 'block') $$,
                 '22023', 'a club booking needs a title', 'a block needs a reason');
select lives_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '14:00'), 180, 'block', 'Mantenimiento') $$,
                'managers block a court, beyond the member rules');
select tests.logout();

select tests.login_as('guardian_a');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(1, '20:00'), 60, 'block', 'x') $$,
                 '42501', null, 'members cannot block courts');
-- ---------------------------------------------------------------- cancelling
select throws_ok($$ select public.cancel_booking((select b.id from public.court_day(tests.id('club_a'), current_date + 1) d
                                                   join public.court_bookings b on false limit 1)) $$,
                 '42501', null, 'cancelling needs a booking you can see');
select lives_ok($$ select public.cancel_booking((select v from t where k = 'g1')) $$, 'a family cancels their own booking');
select tests.logout();

update public.booking_settings set cancel_hours = 72 where club_id = tests.id('club_a');
select tests.login_as('guardian_a');
select throws_ok($$ select public.cancel_booking((select v from t where k = 'g2')) $$, '22023', 'too late to cancel', 'but not after the club''s deadline');
select tests.logout();

select tests.login_as('player_a');
select throws_ok($$ select public.cancel_booking((select v from t where k = 'g2')) $$, '42501', null, 'nor someone else''s');
select tests.logout();

select tests.login_as('admin_a');
select lives_ok($$ select public.cancel_booking((select v from t where k = 'g2')) $$, 'the club cancels any booking');
select tests.logout();

-- ---------------------------------------------------------------- rules belong to the club
select tests.login_as('coach_a');
update public.booking_settings set max_active = 20 where club_id = tests.id('club_a');
select tests.logout();
select is((select max_active from public.booking_settings where club_id = tests.id('club_a')), 2, 'coaches cannot change the rules');

update public.booking_settings set members_can_book = false where club_id = tests.id('club_a');
select tests.login_as('guardian_a');
select throws_ok($$ select public.book_court(tests.id('club_a'), (select v from t where k = 'c1'), pg_temp.at(2, '10:00'), 60) $$,
                 '42501', 'bookings are made by the club', 'when the club takes all bookings itself, members cannot book');
select tests.logout();

select * from finish();
rollback;

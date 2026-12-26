-- Panel de la directiva: evolución mes a mes (migración 20261226000100).
begin;
set search_path = public, tap;
select plan(7);
select tests.seed();

-- A session earlier this month (or yesterday, early in the month) with the register taken:
-- Lucía (kid_a1) missed it, Ana (adult_a) came.
insert into public.training_sessions (club_id, group_id, starts_at, ends_at)
values (tests.id('club_a'), tests.id('group_a1'), now() - interval '1 hour', now() - interval '30 minutes');
insert into public.attendance (club_id, session_id, player_id, status)
select s.club_id, s.id, p.player, p.status::public.attendance_status
  from public.training_sessions s
 cross join (values (tests.id('kid_a1'), 'absent'), (tests.id('adult_a'), 'present')) p(player, status)
 where s.group_id = tests.id('group_a1') and s.starts_at > now() - interval '2 hours' and s.starts_at < now();

select tests.login_as('admin_a');
select is((select count(*)::integer from public.club_evolution(tests.id('club_a'))), 12, 'twelve months, the current one included');
select is((select players from public.club_evolution(tests.id('club_a')) order by month desc limit 1), 3,
          'the current month counts today''s active players');
select ok((select attended < expected from public.club_evolution(tests.id('club_a')) order by month desc limit 1),
          'attendance counts who came out of the registers taken');
select ok((select billed_cents is not null from public.club_evolution(tests.id('club_a')) order by month desc limit 1),
          'with Pagos on, what was billed and collected is there');
select tests.logout();

select tests.login_as('coach_a');
select throws_ok($$ select * from public.club_evolution(tests.id('club_a')) $$, '42501', null, 'coaches do not see the board''s panel');
select tests.logout();
select tests.login_as('guardian_a');
select throws_ok($$ select * from public.club_evolution(tests.id('club_a')) $$, '42501', null, 'nor do families');
select tests.logout();
select tests.login_as('admin_b');
select throws_ok($$ select * from public.club_evolution(tests.id('club_a')) $$, '42501', null, 'nor another club');
select tests.logout();

select * from finish();
rollback;

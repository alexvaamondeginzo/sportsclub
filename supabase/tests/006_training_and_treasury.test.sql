-- Session generation, charge generation, payments and balances.
begin;
set search_path = public, tap;
select plan(15);
select tests.seed();

-- --------------------------------------------------------------- training
select tests.login_as('coach_a2');
select is(public.generate_sessions(tests.id('club_a'), date '2026-11-02', date '2026-11-30'), 0,
  'a coach generates nothing for groups they do not coach');
select tests.logout();

select tests.login_as('coach_a');
select is(public.generate_sessions(tests.id('club_a'), date '2026-11-02', date '2026-11-30'), 4,
  'the group''s coach generates the 4 Tuesdays of the range');
select is(public.generate_sessions(tests.id('club_a'), date '2026-11-02', date '2026-11-30'), 0,
  'running it again adds nothing (idempotent)');
select is(
  (select min(starts_at) from public.training_sessions where schedule_id = tests.id('sched_a1')),
  '2026-11-03 17:00:00+00'::timestamptz,
  '18:00 in Madrid (winter time) is stored as 17:00 UTC'
);
select throws_ok($$ select public.generate_sessions(tests.id('club_a'), date '2026-11-01', date '2027-06-01') $$,
  '22023', null, 'ranges longer than 120 days are rejected');
select tests.logout();

-- -------------------------------------------------------------- treasury
select tests.login_as('admin_a');
select is(public.generate_monthly_charges(tests.id('club_a'), date '2026-11-15'), 3,
  'monthly charges are generated for the 3 active players with a plan');
select is(public.generate_monthly_charges(tests.id('club_a'), date '2026-11-01'), 0,
  'generating the same month again adds nothing');
select is(
  (select amount_cents from public.charges where player_id = tests.id('kid_a2') and period = date '2026-11-01'),
  1500, 'a player''s custom amount is respected');

insert into public.payments (club_id, charge_id, amount_cents, method, recorded_by)
values (tests.id('club_a'), tests.id('charge_a1'), 1000, 'cash', tests.id('admin_a'));
select is((select status::text from public.charges where id = tests.id('charge_a1')), 'partially_paid',
  'a partial payment marks the charge partially paid');

insert into public.payments (club_id, charge_id, amount_cents, method, recorded_by)
values (tests.id('club_a'), tests.id('charge_a1'), 2000, 'bank_transfer', tests.id('admin_a'));
select is((select status::text from public.charges where id = tests.id('charge_a1')), 'paid',
  'paying the rest marks it paid');

update public.charges set status = 'cancelled' where id = tests.id('charge_a2');
select throws_ok(
  $$ insert into public.payments (club_id, charge_id, amount_cents, method, recorded_by)
     values (tests.id('club_a'), tests.id('charge_a2'), 1500, 'cash', tests.id('admin_a')) $$,
  '22023', null, 'no payments on cancelled charges');

select is(
  (select balance_cents from public.player_balances where player_id = tests.id('kid_a1')),
  3000::bigint, 'balance = November charge still pending (October is paid)');
select tests.logout();

select tests.login_as('guardian_a');
select results_eq($$ select player_id from public.player_balances $$, array[tests.id('kid_a1')],
  'a guardian sees only their child''s balance');
select is((select count(*) from public.payments), 2::bigint, 'and their child''s payments');
select tests.logout();

select tests.login_as('coach_a');
select is_empty($$ select id from public.payments $$, 'coaches never see payments');
select tests.logout();

select * from finish();
rollback;

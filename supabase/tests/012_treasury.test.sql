-- Phase 8: treasury (migration 1500).
begin;
set search_path = public, tap;
select plan(33);
select tests.seed();

-- ---------------------------------------------------------------- settings
select tests.login_as('guardian_a');
select is((select count(*) from public.treasury_settings), 1::bigint, 'families read their club''s treasury settings (bank details)');
select tests.logout();

select tests.login_as('coach_a');
update public.treasury_settings set iban = 'ES9121000418450200051332' where club_id = tests.id('club_a');
select tests.logout();
select is((select iban from public.treasury_settings where club_id = tests.id('club_a')), null, 'a coach cannot change them');

select tests.login_as('admin_a');
select lives_ok($$ update public.treasury_settings set iban = 'ES9121000418450200051332', due_day = 10, legal_name = 'Club A'
                   where club_id = tests.id('club_a') $$, 'the admin sets the bank details and the due day');
select throws_ok($$ update public.treasury_settings set iban = 'not an iban' where club_id = tests.id('club_a') $$,
                 '23514', null, 'an invalid IBAN is rejected');

-- ---------------------------------------------------------------- summary before anything is paid
select is((select overdue_players from public.treasury_summary(tests.id('club_a'), date '2026-10-01', date '2026-10-31')), 2::bigint,
          'the dashboard counts players with overdue charges');
select is((select due_cents from public.treasury_summary(tests.id('club_a'), date '2026-10-01', date '2026-10-31')), 4500::bigint,
          'and what was due in the period');

-- ---------------------------------------------------------------- generation
select is(public.generate_charges(tests.id('club_a'), date '2026-11-15'), 3, 'monthly charges for the 3 players with the plan');
select is((select due_on from public.charges where player_id = tests.id('kid_a1') and period = date '2026-11-01'),
          date '2026-11-10', 'due on the club''s due day');
select is(public.generate_charges(tests.id('club_a'), date '2026-11-28'), 0, 'generating the same period again adds nothing');

insert into public.fee_plans (club_id, name, periodicity, amount_cents) values (tests.id('club_a'), 'Trimestre', 'quarterly', 9000);
insert into public.fee_plans (club_id, name, periodicity, amount_cents) values (tests.id('club_a'), 'Licencia', 'yearly', 6000);
insert into public.fee_plans (club_id, name, periodicity, kind, amount_cents) values (tests.id('club_a'), 'Equipación', 'one_off', 'one_off', 4000);
insert into public.player_fee_plans (club_id, player_id, fee_plan_id, starts_on)
select tests.id('club_a'), tests.id('kid_a1'), id, date '2026-09-01' from public.fee_plans where name in ('Trimestre', 'Licencia');
insert into public.player_fee_plans (club_id, player_id, fee_plan_id, starts_on)
select tests.id('club_a'), tests.id('adult_a'), id, date '2026-11-20' from public.fee_plans where name = 'Equipación';

select public.generate_charges(tests.id('club_a'), date '2027-01-10');
select is((select period from public.charges c join public.fee_plans f on f.id = c.fee_plan_id
            where f.name = 'Trimestre' and c.period >= date '2026-12-01'),
          date '2026-12-01', 'quarters follow the season (December–February)');
select is((select description from public.charges c join public.fee_plans f on f.id = c.fee_plan_id where f.name = 'Licencia'),
          'Licencia temporada 2026/27', 'yearly fees are charged once per season');
select is((select count(*) from public.charges c join public.fee_plans f on f.id = c.fee_plan_id where f.name = 'Equipación'),
          1::bigint, 'a one-off fee is charged once its assignment has started');
select is(public.generate_charges(tests.id('club_a'), date '2027-01-20'), 0, 'and never twice');

update public.player_fee_plans set ends_on = date '2027-01-31' where player_id = tests.id('kid_a2');
select public.generate_charges(tests.id('club_a'), date '2027-02-05');
select is((select count(*) from public.charges where player_id = tests.id('kid_a2') and period = date '2027-02-01'), 0::bigint,
          'an ended assignment is not charged any more');
select tests.logout();

select tests.login_as('coach_a');
select throws_ok($$ select public.generate_charges(tests.id('club_a'), date '2026-11-15') $$, '42501', null, 'coaches cannot generate charges');
select tests.logout();
select tests.login_as('admin_b');
select throws_ok($$ select public.generate_charges(tests.id('club_a'), date '2026-11-15') $$, '42501', null, 'nor another club''s admin');
select tests.logout();

-- ---------------------------------------------------------------- status only through payments and functions
select tests.login_as('admin_a');
select throws_ok($$ update public.charges set status = 'paid' where id = tests.id('charge_a1') $$, '42501', null,
                 'a charge cannot be marked paid by hand');
select throws_ok($$ insert into public.charges (club_id, player_id, kind, description, amount_cents, due_on, status)
                    values (tests.id('club_a'), tests.id('kid_a1'), 'other', 'x', 100, current_date, 'paid') $$,
                 '42501', null, 'nor created as paid');

-- ---------------------------------------------------------------- payments
select throws_ok($$ insert into public.payments (club_id, charge_id, amount_cents, method, recorded_by)
                    values (tests.id('club_a'), tests.id('charge_a1'), 3001, 'cash', tests.id('admin_a')) $$,
                 '22023', null, 'a payment cannot exceed what is due');
insert into public.payments (club_id, charge_id, amount_cents, method, recorded_by)
values (tests.id('club_a'), tests.id('charge_a1'), 1000, 'cash', tests.id('admin_a'));
insert into public.payments (club_id, charge_id, amount_cents, method, recorded_by)
values (tests.id('club_a'), tests.id('charge_a2'), 500, 'bank_transfer', tests.id('admin_a'));
select is((select array_agg(receipt_number order by receipt_number) from public.payments where club_id = tests.id('club_a')),
          array[1, 2], 'each payment gets the club''s next receipt number');
select throws_ok($$ update public.payments set amount_cents = 3000 where charge_id = tests.id('charge_a1') $$, '42501', null,
                 'payments cannot be edited');

-- ---------------------------------------------------------------- waive, cancel, reopen
select throws_ok($$ select public.void_charge(tests.id('charge_a1'), 'cancelled', 'error') $$, '22023', null,
                 'a charge with payments cannot be cancelled');
select lives_ok($$ select public.void_charge(tests.id('charge_a1'), 'waived', 'Beca') $$, 'but the rest can be waived');
select is((select balance_cents from public.player_balances p
            where p.player_id = tests.id('kid_a1')) -
          (select coalesce(sum(amount_cents), 0) from public.charges where player_id = tests.id('kid_a1') and status = 'pending')::bigint,
          0::bigint, 'a waived charge only counts what was paid');
select lives_ok($$ select public.reopen_charge(tests.id('charge_a1')) $$, 'a waived charge can be reopened');
select is((select status::text from public.charges where id = tests.id('charge_a1')), 'partially_paid', 'with its payments');
delete from public.payments where charge_id = tests.id('charge_a1');
select is((select status::text from public.charges where id = tests.id('charge_a1')), 'pending', 'deleting a payment reopens the debt');

-- ---------------------------------------------------------------- bulk one-off charges
select is(public.create_charges(tests.id('club_a'), array[tests.id('kid_a1'), tests.id('kid_a2')], 'Torneo de Navidad',
                                'competition_entry', 1200, date '2026-12-15'), 2, 'one charge to several players at once');
select throws_ok($$ select public.create_charges(tests.id('club_a'), array[tests.id('kid_b1')], 'x', 'other', 100, current_date) $$,
                 '22023', null, 'never to players of another club');
select tests.logout();

-- ---------------------------------------------------------------- who sees what
select tests.login_as('guardian_a');
select ok((select bool_and(player_id = tests.id('kid_a1')) from public.club_charges(tests.id('club_a'), date '2026-01-01', date '2027-12-31')),
          'a family sees only their child''s charges');
select throws_ok($$ select public.void_charge(tests.id('charge_a1'), 'waived', 'x') $$, '42501', null, 'and cannot waive them');
select tests.logout();

select tests.login_as('coach_a');
select is_empty($$ select * from public.treasury_debtors(tests.id('club_a')) $$, 'coaches see no debtors');
select tests.logout();

-- ---------------------------------------------------------------- daily job
select tests.login_as('admin_a');
select throws_ok($$ select public.cron_generate_charges() $$, '42501', null, 'the daily job is not callable by users');
select tests.logout();

select * from finish();
rollback;

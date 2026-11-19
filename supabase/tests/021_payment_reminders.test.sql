-- Automation A: payment reminders and the Monday summary (migration 20261121000100).
begin;
set search_path = public, tap;
select plan(13);
select tests.seed();

-- Due dates relative to today in each club's time zone.
create temp table today_in as
  select c.id as club_id, (now() at time zone c.timezone)::date as d from public.clubs c;

update public.charges set due_on = (select d from today_in where club_id = tests.id('club_a')) + 2  where id = tests.id('charge_a1');
update public.charges set due_on = (select d from today_in where club_id = tests.id('club_a')) - 5  where id = tests.id('charge_a2');
update public.charges set due_on = (select d from today_in where club_id = tests.id('club_b')) - 12 where id = tests.id('charge_b1');
-- A partial payment: the reminder asks only for what is left.
insert into public.payments (club_id, charge_id, amount_cents, method) values (tests.id('club_a'), tests.id('charge_a1'), 1000, 'cash');

create temp table run1 as select * from public.cron_payment_reminders();

select results_eq(
  $$ select user_id, stage, amount_due_cents from run1 where charge_id = tests.id('charge_a1') $$,
  $$ values (tests.id('guardian_a'), 'before_3'::text, 2000) $$,
  'three days before, the family linked to the player gets a heads-up for what is left to pay'
);
select is((select stage from private.charge_reminders where charge_id = tests.id('charge_a2')), 'after_3',
          'a late charge is marked even when nobody linked can receive it');
select ok(not exists (select 1 from run1 where charge_id = tests.id('charge_a2')), 'and no e-mail goes out for it');
select results_eq(
  $$ select user_id, stage from run1 where charge_id = tests.id('charge_b1') $$,
  $$ values (tests.id('guardian_b'), 'after_10'::text) $$,
  'ten days late, the last reminder'
);
select ok((select bool_and(email is not null and club_name is not null) from run1), 'with address and club name');

select is((select count(*) from public.cron_payment_reminders()), 0::bigint, 'running it again sends nothing');

-- Stages only move forward.
update public.charges set due_on = (select d from today_in where club_id = tests.id('club_b')) + 2 where id = tests.id('charge_b1');
select is((select count(*) from public.cron_payment_reminders() where charge_id = tests.id('charge_b1')), 0::bigint,
          'after the last reminder, an earlier one is never sent');

-- Paid charges and clubs with reminders off get nothing.
insert into public.payments (club_id, charge_id, amount_cents, method) values (tests.id('club_a'), tests.id('charge_a1'), 2000, 'cash');
delete from private.charge_reminders where charge_id = tests.id('charge_a1');
select is((select count(*) from public.cron_payment_reminders() where charge_id = tests.id('charge_a1')), 0::bigint,
          'a paid charge gets no reminder');

update public.treasury_settings set payment_reminders = false where club_id = tests.id('club_a');
update public.charges set due_on = (select d from today_in where club_id = tests.id('club_a')) - 12 where id = tests.id('charge_a2');
select is((select count(*) from public.cron_payment_reminders() where club_id = tests.id('club_a')), 0::bigint,
          'a club with reminders off sends none');
update public.treasury_settings set payment_reminders = true where club_id = tests.id('club_a');

-- The summary only reaches people who manage payments (it runs on Mondays, club time).
create temp table digest as select * from public.cron_treasury_digest();
select is((select count(*) from digest d
            where not exists (select 1 from public.club_members m
                               where m.club_id = d.club_id and m.user_id = d.user_id
                                 and (m.role = 'admin' or exists (select 1 from public.club_role_permissions crp
                                                                   where crp.club_id = m.club_id and crp.role_key = m.role
                                                                     and crp.permission_key = 'treasury.write')))),
          0::bigint, 'the weekly summary goes only to admins and treasury managers');

select tests.login_as('admin_a');
select throws_ok($$ select * from public.cron_payment_reminders() $$, '42501', null, 'only the server runs the reminders');
select throws_ok($$ select * from private.charge_reminders $$, '42501', null, 'nobody reads the reminder log from the app');
select lives_ok($$ update public.treasury_settings set payment_reminders = false where club_id = tests.id('club_a') $$,
                'the admin can turn reminders off');
select tests.logout();

select * from finish();
rollback;

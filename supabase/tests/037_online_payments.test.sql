-- Pago online con Stripe Connect (migración 20261201000100).
begin;
set search_path = public, tap;
select plan(20);
select tests.seed();

-- The server (service role) stores the club's account and the checkout sessions.
insert into public.club_payment_accounts (club_id, stripe_account_id, card_payments)
values (tests.id('club_a'), 'acct_1TestClubA', 'active');
insert into public.online_payments (id, club_id, charge_id, amount_cents, stripe_account_id, stripe_session_id, created_by)
values ('00000000-0000-0000-0000-00000000ee01', tests.id('club_a'), tests.id('charge_a1'), 3000, 'acct_1TestClubA', 'cs_test_a1', tests.id('guardian_a')),
       ('00000000-0000-0000-0000-00000000ee02', tests.id('club_a'), tests.id('charge_a2'), 1500, 'acct_1TestClubA', 'cs_test_a2', null);

-- ---------------------------------------------------------------- quién ve qué
select tests.login_as('admin_a');
select is((select card_payments from public.club_payment_accounts), 'active', 'the board sees its Stripe account');
select is((select count(*)::int from public.online_payments), 2, 'and every online payment');
select lives_ok($$ update public.clubs set online_payments_enabled = true where id = tests.id('club_a') $$, 'the board turns online payments on');
select tests.logout();
select ok((select online_payments_enabled from public.clubs where id = tests.id('club_a')), 'and it is saved');

select tests.login_as('guardian_a');
select is((select count(*)::int from public.club_payment_accounts), 0, 'families do not see the club''s account');
select is((select count(*)::int from public.online_payments), 1, 'a family sees only the payments of their child''s charges');
select throws_ok($$
  insert into public.online_payments (club_id, charge_id, amount_cents, stripe_account_id, stripe_session_id)
  values (tests.id('club_a'), tests.id('charge_a1'), 3000, 'acct_1TestClubA', 'cs_test_fake')
$$, '42501', null, 'nobody creates payments from the browser');
select throws_ok($$ select public.record_online_payment('cs_test_a1', 'acct_1TestClubA', 3000, 'pi_1') $$, '42501', null,
                 'nor confirms them');
select tests.logout();

select tests.login_as('coach_a');
update public.clubs set online_payments_enabled = false where id = tests.id('club_a');
select is((select count(*)::int from public.online_payments), 0, 'coaches never see treasury');
select tests.logout();
select ok((select online_payments_enabled from public.clubs where id = tests.id('club_a')), 'nor switch online payments');

select tests.login_as('admin_b');
select is((select count(*)::int from public.online_payments), 0, 'other clubs see nothing');
select tests.logout();

-- ---------------------------------------------------------------- confirmación (webhook, as the server)
select is(public.record_online_payment('cs_test_nope', 'acct_1TestClubA', 3000, 'pi_1'), 'unknown', 'an unknown session does nothing');
select is(public.record_online_payment('cs_test_a1', 'acct_1Other', 3000, 'pi_1'), 'mismatch', 'nor one from another account');
select is(public.record_online_payment('cs_test_a1', 'acct_1TestClubA', 100, 'pi_1'), 'mismatch', 'nor a different amount');
select is(public.record_online_payment('cs_test_a1', 'acct_1TestClubA', 3000, 'pi_1'), 'recorded', 'a paid session becomes a payment');
select is(public.record_online_payment('cs_test_a1', 'acct_1TestClubA', 3000, 'pi_1'), 'duplicate', 'only once, even if Stripe repeats it');

select is((select status::text from public.charges where id = tests.id('charge_a1')), 'paid', 'the charge is paid');
select is((select count(*)::int from public.payments where charge_id = tests.id('charge_a1') and method = 'online' and reference = 'cs_test_a1'), 1,
          'with one online payment in the cash book');

update public.charges set status = 'waived' where id = tests.id('charge_a2');
select is(public.record_online_payment('cs_test_a2', 'acct_1TestClubA', 1500, 'pi_2'), 'charge_closed', 'a waived charge is not paid twice');
select is((select status from public.online_payments where id = '00000000-0000-0000-0000-00000000ee02'), 'paid_on_closed', 'it is marked to refund');

select * from finish();
rollback;

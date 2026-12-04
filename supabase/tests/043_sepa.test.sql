-- Domiciliación SEPA (migración 20261208000100).
begin;
set search_path = public, tap;
select plan(20);
select tests.seed();

-- ---------------------------------------------------------------- mandatos
select tests.login_as('guardian_a');
select throws_ok($$ select public.save_sepa_mandate(tests.id('kid_a1'), 'Marta Pérez', 'ES9121000418450200051332') $$, '22023', null,
                 'without a creditor identifier the club does not take mandates');
select tests.logout();

select tests.login_as('admin_a');
select lives_ok($$ update public.treasury_settings set sepa_creditor_id = 'ES12ZZZB12345678', iban = 'ES7921000813610123456789', legal_name = 'Club Tenis Norte'
                   where club_id = tests.id('club_a') $$, 'the admin sets the SEPA creditor identifier');
select throws_ok($$ update public.treasury_settings set sepa_creditor_id = 'not-an-id' where club_id = tests.id('club_a') $$, '23514', null,
                 'a malformed identifier is rejected');
select tests.logout();

select tests.login_as('guardian_a');
select lives_ok($$ select public.save_sepa_mandate(tests.id('kid_a1'), 'Marta Pérez', 'es91 2100 0418 4502 0005 1332') $$,
                'the family signs a mandate in the app');
select is((select iban || ' · ' || signed_online from public.sepa_mandates where player_id = tests.id('kid_a1') and status = 'active'),
          'ES9121000418450200051332 · true', 'stored without spaces, marked as signed online');
select ok((select reference ~ '^MAGMA-\d{6}-[0-9A-F]{10}$' from public.sepa_mandates where player_id = tests.id('kid_a1')), 'with its own reference');
select throws_ok($$ select public.save_sepa_mandate(tests.id('kid_a2'), 'X', 'ES9121000418450200051332') $$, '42501', null,
                 'not for someone else''s child');
select tests.logout();

select tests.login_as('coach_a');
select is((select count(*)::integer from public.sepa_mandates), 0, 'coaches never see bank details');
select tests.logout();

select tests.login_as('admin_a');
select lives_ok($$ select public.save_sepa_mandate(tests.id('kid_a2'), 'Juan Rey', 'ES7921000813610123456789', 'PAPEL-0001', date '2026-09-15') $$,
                'the club records a mandate signed on paper, with its reference and date');
select throws_ok($$ insert into public.sepa_mandates (club_id, player_id, debtor_name, iban, reference, signed_on)
                    values (tests.id('club_a'), tests.id('adult_a'), 'Ana', 'ES7921000813610123456789', 'X', current_date) $$,
                 '42501', null, 'mandates are never written directly');

-- ---------------------------------------------------------------- remesas
select throws_ok($$ select public.create_sepa_batch(tests.id('club_a'), current_date, current_date) $$, '22023', null,
                 'the collection date has to be a couple of days ahead');
select lives_ok($$ select public.create_sepa_batch(tests.id('club_a'), current_date + 5, current_date) $$,
                'the admin creates a batch with the charges due so far');
select is((select count(*)::integer from public.sepa_batch_items), 2, 'both children with a mandate are in it');
select is((select string_agg(sequence, ',') from public.sepa_batch_items), 'FRST,FRST', 'first collection of each mandate');
select throws_ok($$ select public.create_sepa_batch(tests.id('club_a'), current_date + 5, current_date) $$, '22023', null,
                 'a charge already in a batch is not added twice');
select tests.logout();
select tests.put('batch', (select id from public.sepa_batches limit 1));
select tests.login_as('admin_a');

select is(public.collect_sepa_batch(tests.id('batch'), current_date + 5), 2, 'when the bank collects it, every charge gets its payment');
select is((select string_agg(distinct c.status::text, ',') from public.charges c join public.sepa_batch_items i on i.charge_id = c.id), 'paid',
          'and is paid');
select is((select method::text from public.payments where charge_id = tests.id('charge_a1')), 'direct_debit', 'by direct debit');
select public.return_sepa_item(tests.id('batch'), tests.id('charge_a1'));
select is((select status::text from public.charges where id = tests.id('charge_a1')), 'pending', 'a returned charge is pending again');
select tests.logout();

select tests.login_as('guardian_a');
select throws_ok($$ select public.create_sepa_batch(tests.id('club_a'), current_date + 5, current_date) $$, '42501', null,
                 'families cannot create batches');
select tests.logout();

select * from finish();
rollback;

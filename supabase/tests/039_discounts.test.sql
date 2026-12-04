-- Descuentos automáticos y pago a plazos (migración 20261204000100).
begin;
set search_path = public, tap;
select plan(24);
select tests.seed();

-- Family: Mateo (2013) and Lucía (2014) share guardian_a; Nora (2016)
-- has no guardian account but the same contact e-mail as Mateo.
insert into public.player_guardians (club_id, player_id, user_id, relationship)
values (tests.id('club_a'), tests.id('kid_a2'), tests.id('guardian_a'), 'mother');
update public.players set contact_email = 'familia.rey@example.com' where id = tests.id('kid_a2');
insert into public.players (club_id, first_name, last_name, birth_date, contact_email)
values (tests.id('club_a'), 'Nora', 'Rey', date '2016-05-01', 'Familia.Rey@example.com');
select tests.put('kid_a3', (select id from public.players where first_name = 'Nora'));

-- ---------------------------------------------------------------- reglas
select tests.login_as('coach_a');
update public.treasury_settings set sibling_second_pct = 50 where club_id = tests.id('club_a');
select tests.logout();
select is((select sibling_second_pct from public.treasury_settings where club_id = tests.id('club_a')), 0,
          'a coach cannot change the discount rules');

select tests.login_as('admin_a');
select lives_ok($$ update public.treasury_settings set sibling_second_pct = 10, sibling_third_pct = 20, large_family_pct = 15
                   where club_id = tests.id('club_a') $$, 'the admin sets the discount rules');
select throws_ok($$ update public.treasury_settings set large_family_pct = 120 where club_id = tests.id('club_a') $$,
                 '23514', null, 'a discount above 100 % is rejected');

-- ---------------------------------------------------------------- hermanos
select is((select family_rank from public.club_discount_preview(tests.id('club_a')) where player_id = tests.id('kid_a2')), 1,
          'the eldest sibling is first');
select is((select family_size from public.club_discount_preview(tests.id('club_a')) where player_id = tests.id('kid_a3')), 3,
          'a sibling linked only by the contact e-mail joins the family (through the shared guardian)');
select is((select pct from public.club_discount_preview(tests.id('club_a')) where player_id = tests.id('kid_a1')), 10,
          'the second sibling gets the second-sibling discount');
select is((select pct from public.club_discount_preview(tests.id('club_a')) where player_id = tests.id('kid_a3')), 20,
          'the third gets the third-sibling discount');
select is((select pct from public.club_discount_preview(tests.id('club_a')) where player_id = tests.id('adult_a')), 0,
          'a player without siblings pays in full');

insert into public.fee_plans (club_id, name, amount_cents) values (tests.id('club_a'), 'Escuela', 4000);
insert into public.fee_plans (club_id, name, amount_cents, discounts_apply) values (tests.id('club_a'), 'Seguro', 1000, false);
insert into public.player_fee_plans (club_id, player_id, fee_plan_id, starts_on)
select tests.id('club_a'), p.id, f.id, date '2026-09-01'
  from public.players p cross join public.fee_plans f
 where p.id in (tests.id('kid_a1'), tests.id('kid_a2'), tests.id('kid_a3')) and f.name in ('Escuela', 'Seguro');

select public.generate_charges(tests.id('club_a'), date '2026-12-03');
select is((select c.amount_cents from public.charges c join public.fee_plans f on f.id = c.fee_plan_id
            where f.name = 'Escuela' and c.player_id = tests.id('kid_a2') and c.period = date '2026-12-01'), 4000,
          'the eldest is charged the full fee');
select is((select c.amount_cents from public.charges c join public.fee_plans f on f.id = c.fee_plan_id
            where f.name = 'Escuela' and c.player_id = tests.id('kid_a1') and c.period = date '2026-12-01'), 3600,
          'the second sibling is charged 10 % less');
select is((select discount_cents || ' · ' || discount_reason from public.charges c join public.fee_plans f on f.id = c.fee_plan_id
            where f.name = 'Escuela' and c.player_id = tests.id('kid_a1') and c.period = date '2026-12-01'),
          '400 · Descuento hermanos (−10 %)', 'and the receipt says why');
select is((select c.amount_cents from public.charges c join public.fee_plans f on f.id = c.fee_plan_id
            where f.name = 'Escuela' and c.player_id = tests.id('kid_a3') and c.period = date '2026-12-01'), 3200,
          'the third sibling is charged 20 % less');
select is((select c.amount_cents from public.charges c join public.fee_plans f on f.id = c.fee_plan_id
            where f.name = 'Seguro' and c.player_id = tests.id('kid_a3') and c.period = date '2026-12-01'), 1000,
          'a fee that does not admit discounts is charged in full');
select is((select amount_cents from public.charges c
            where c.fee_plan_id = tests.id('fee_a') and c.player_id = tests.id('kid_a2') and c.period = date '2026-12-01'), 1500,
          'an amount set by hand on the player wins over the rules');

-- ---------------------------------------------------------------- familia numerosa
update public.players set large_family = true where id = tests.id('kid_a1');
select is((select pct || ' · ' || reason from public.club_discount_preview(tests.id('club_a')) where player_id = tests.id('kid_a1')),
          '15 · Descuento familia numerosa (−15 %)', 'discounts do not add up: the biggest one applies');
update public.players set large_family_until = date '2026-01-31' where id = tests.id('kid_a1');
select is((select pct from public.club_discount_preview(tests.id('club_a')) where player_id = tests.id('kid_a1')), 10,
          'an expired large-family title stops counting');

-- ---------------------------------------------------------------- plazos
insert into public.fee_plans (club_id, name, periodicity, kind, amount_cents, installments, discounts_apply)
values (tests.id('club_a'), 'Matrícula', 'one_off', 'one_off', 10000, 3, false);
insert into public.player_fee_plans (club_id, player_id, fee_plan_id, starts_on)
select tests.id('club_a'), tests.id('adult_a'), id, date '2026-12-01' from public.fee_plans where name = 'Matrícula';
select public.generate_charges(tests.id('club_a'), date '2026-12-03');
select is((select string_agg(c.amount_cents::text, ',' order by c.installment) from public.charges c join public.fee_plans f on f.id = c.fee_plan_id
            where f.name = 'Matrícula'), '3334,3333,3333', 'a one-off fee in 3 instalments: the first carries the leftover cents');
select is((select string_agg(to_char(c.due_on, 'YYYY-MM-DD'), ',' order by c.installment) from public.charges c join public.fee_plans f on f.id = c.fee_plan_id
            where f.name = 'Matrícula'), '2026-12-01,2027-01-01,2027-02-01', 'a month apart');
select is((select c.description from public.charges c join public.fee_plans f on f.id = c.fee_plan_id where f.name = 'Matrícula' and c.installment = 2),
          'Matrícula (plazo 2/3)', 'each instalment says which one it is');

insert into public.fee_plans (club_id, name, periodicity, amount_cents, installments, discounts_apply)
values (tests.id('club_a'), 'Temporada', 'yearly', 30000, 1, false);
insert into public.player_fee_plans (club_id, player_id, fee_plan_id, starts_on, installments)
select tests.id('club_a'), tests.id('adult_a'), id, date '2026-09-01', 10 from public.fee_plans where name = 'Temporada';
select public.generate_charges(tests.id('club_a'), date '2026-12-03');
select is((select count(*)::integer from public.charges c join public.fee_plans f on f.id = c.fee_plan_id where f.name = 'Temporada'), 10,
          'a player can pay the season fee in 10 instalments');
select is((select max(c.due_on) from public.charges c join public.fee_plans f on f.id = c.fee_plan_id where f.name = 'Temporada'),
          date '2027-06-05', 'from the start of the season, on the club''s due day');
select is(public.generate_charges(tests.id('club_a'), date '2026-12-20'), 0, 'generating again adds nothing');
select tests.logout();

-- ---------------------------------------------------------------- quién ve qué
select tests.login_as('guardian_a');
select throws_ok($$ select * from public.club_discount_preview(tests.id('club_a')) $$, '42501', null,
                 'families cannot see the family map of the club');
select tests.logout();
select tests.login_as('admin_b');
select throws_ok($$ select * from public.club_discount_preview(tests.id('club_a')) $$, '42501', null,
                 'nor can another club');
select tests.logout();

select * from finish();
rollback;

-- Equipaciones y tienda (migración 20261207000100).
begin;
set search_path = public, tap;
select plan(18);
select tests.seed();

-- ---------------------------------------------------------------- prendas
select tests.login_as('coach_a');
select throws_ok($$ insert into public.shop_products (club_id, name, price_cents) values (tests.id('club_a'), 'Camiseta', 2500) $$,
                 '42501', null, 'a coach cannot add items to the shop');
select tests.logout();

select tests.login_as('admin_a');
select lives_ok($$ insert into public.shop_products (club_id, name, price_cents, sizes, personalization)
                   values (tests.id('club_a'), 'Camiseta oficial', 2500, array['8', '10', '12', 'S', 'M'], true) $$,
                'the admin adds a shirt with sizes and name printing');
insert into public.shop_products (club_id, name, price_cents) values (tests.id('club_a'), 'Mochila', 1800);
select tests.logout();
select tests.put('shirt', (select id from public.shop_products where name = 'Camiseta oficial'));
select tests.put('bag', (select id from public.shop_products where name = 'Mochila'));

select tests.login_as('guardian_a');
select is((select count(*)::integer from public.shop_products), 2, 'families see the club''s shop');
select throws_ok($$ select public.place_order(tests.id('kid_a1'), tests.id('shirt'), null) $$, '22023', null,
                 'an item with sizes needs one');
select throws_ok($$ select public.place_order(tests.id('kid_a1'), tests.id('shirt'), 'XXL') $$, '22023', null,
                 'and it has to be one of its sizes');
select lives_ok($$ select public.place_order(tests.id('kid_a1'), tests.id('shirt'), '10', 2, 'LUCÍA 7') $$,
                'the family orders two shirts with a name for their child');
select tests.logout();
select tests.put('order1', (select id from public.shop_orders where product_id = tests.id('shirt')));
select tests.login_as('guardian_a');
select is((select c.amount_cents || ' · ' || c.description from public.charges c join public.shop_orders o on o.charge_id = c.id where o.id = tests.id('order1')),
          '5000 · Camiseta oficial · talla 10 · 2 uds.', 'the order creates its charge');
select throws_ok($$ select public.place_order(tests.id('kid_a2'), tests.id('bag')) $$, '42501', null,
                 'not for someone else''s child');
select lives_ok($$ select public.place_order(tests.id('kid_a1'), tests.id('bag'), 'M', 1, 'nombre') $$,
                'an item without sizes ignores size and printing');
select tests.logout();
select tests.put('order2', (select id from public.shop_orders where product_id = tests.id('bag')));
select tests.login_as('guardian_a');
select is((select coalesce(size, '-') || ' · ' || coalesce(personalization, '-') from public.shop_orders where id = tests.id('order2')), '- · -',
          'so they are not stored');
select throws_ok($$ insert into public.shop_orders (club_id, player_id, product_id, unit_price_cents) values (tests.id('club_a'), tests.id('kid_a1'), tests.id('bag'), 1) $$,
                 '42501', null, 'orders are never written directly');
select lives_ok($$ select public.set_order_status(tests.id('order2'), 'cancelled') $$, 'the family cancels an order before it goes to the supplier');
select is((select c.status::text from public.charges c join public.shop_orders o on o.charge_id = c.id where o.id = tests.id('order2')), 'cancelled',
          'and its charge is cancelled');
select throws_ok($$ select public.set_order_status(tests.id('order1'), 'delivered') $$, '42501', null, 'families do not change the status');
select tests.logout();

-- ---------------------------------------------------------------- quien lleva los pagos
select tests.login_as('admin_a');
select is((select product_name || ' · ' || size || ' · ' || personalization || ' · ' || quantity from public.shop_supplier_list(tests.id('club_a'))),
          'Camiseta oficial · 10 · LUCÍA 7 · 2', 'the supplier list groups what to ask for');
select public.set_order_status(tests.id('order1'), 'with_supplier');
select is((select count(*)::integer from public.shop_supplier_list(tests.id('club_a'))), 0, 'orders already with the supplier leave the list');
select tests.logout();

select tests.login_as('guardian_a');
select throws_ok($$ select public.set_order_status(tests.id('order1'), 'cancelled') $$, '42501', null,
                 'once with the supplier, only the club can cancel it');
select tests.logout();

select tests.login_as('admin_b');
select throws_ok($$ select * from public.shop_supplier_list(tests.id('club_a')) $$, '42501', null, 'another club sees nothing');
select tests.logout();

select * from finish();
rollback;

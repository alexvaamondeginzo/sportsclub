-- GNZ for VIP Clubs: requests from the public home (migration 20261122000100).
begin;
set search_path = public, tap;
select plan(9);
select tests.seed();

select isnt(
  public.submit_vip_lead('aaaaaaaaaaaaaaaa', 'CD Ejemplo', 'Fútbol', 'Arrecife', 'Ana Pérez', 'Ana@Example.com', '34600111222'),
  null, 'the server stores a request');
select is((select email from public.vip_leads where club_name = 'CD Ejemplo'), 'ana@example.com', 'the e-mail is kept in lower case');

select throws_ok($$ select public.submit_vip_lead('aaaaaaaaaaaaaaaa', 'CD Ejemplo', 'Fútbol', 'Arrecife', 'Ana', 'ana@example.com', '600 111 222') $$,
                 '23514', null, 'the phone must be digits with the country code');
select throws_ok($$ select public.submit_vip_lead('not-a-hash', 'CD Ejemplo', 'Fútbol', 'Arrecife', 'Ana', 'ana@example.com', '34600111222') $$,
                 '22023', null, 'the address hash must look like one');

-- Five an hour from one connection.
select public.submit_vip_lead('bbbbbbbbbbbbbbbb', 'Club ' || n, 'Tenis', 'Teguise', 'Luis', 'luis@example.com', '34600111333') from generate_series(1, 5) n;
select throws_ok($$ select public.submit_vip_lead('bbbbbbbbbbbbbbbb', 'Club 6', 'Tenis', 'Teguise', 'Luis', 'luis@example.com', '34600111333') $$,
                 'PT429', null, 'the sixth request in an hour from the same connection is refused');

select tests.login_as('admin_a');
select throws_ok($$ select public.submit_vip_lead('cccccccccccccccc', 'X', 'Y', 'Z', 'W', 'w@example.com', '34600111444') $$,
                 '42501', null, 'users cannot call it directly');
select is_empty($$ select id from public.vip_leads $$, 'a club admin cannot read the requests');

select tests.login_as('platform');
select is((select count(*) from public.vip_leads), 6::bigint, 'the platform admin reads them');
select lives_ok($$ update public.vip_leads set status = 'contacted', notes = 'Escrito por WhatsApp' where club_name = 'CD Ejemplo' $$,
                'and follows them up');
select tests.logout();

select * from finish();
rollback;

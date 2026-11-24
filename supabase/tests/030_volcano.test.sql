-- Volcano: módulo, conversaciones privadas de cada persona, límite de uso y limpieza (migración 20261125000100).
begin;
set search_path = public, tap;
select plan(33);
select tests.seed();

select ok(exists (select 1 from public.club_modules where club_id = tests.id('club_a') and module_key = 'volcano' and enabled),
          'every club on the plan gets Volcano');
select ok(exists (select 1 from public.plan_modules where plan_key = 'base' and module_key = 'volcano'),
          'and new clubs get it with the plan');

-- ---------------------------------------------------------------- dueño
select tests.login_as('guardian_a');
select lives_ok($$
  insert into public.volcano_chats (id, club_id, title, messages)
  values ('00000000-0000-0000-0000-0000000000c1', tests.id('club_a'), '¿Cuándo juega?', '[{"id":"m1","role":"user","parts":[{"type":"text","text":"hola"}]}]')
$$, 'a family member starts a conversation in their club');
select is((select user_id from public.volcano_chats where id = '00000000-0000-0000-0000-0000000000c1'), tests.id('guardian_a'),
          'it is theirs');
select lives_ok($$
  update public.volcano_chats set messages = '[]', title = 'Otra' where id = '00000000-0000-0000-0000-0000000000c1'
$$, 'they can update it');
select throws_ok($$
  insert into public.volcano_chats (club_id, title) values (tests.id('club_b'), 'x')
$$, '42501', null, 'but not start one in a club they do not belong to');
select throws_ok($$
  insert into public.volcano_chats (club_id, title) values (null, 'x')
$$, '42501', null, 'nor in the platform console');
select throws_ok($$
  insert into public.volcano_chats (user_id, club_id, title) values (tests.id('admin_a'), tests.id('club_a'), 'x')
$$, '42501', null, 'nor in someone else''s name');
select throws_ok($$
  update public.volcano_chats set club_id = tests.id('club_b') where id = '00000000-0000-0000-0000-0000000000c1'
$$, '42501', null, 'a conversation cannot move to another club');
select tests.logout();

-- --------------------------------------------------------- nadie más la ve
select tests.login_as('admin_a');
select is((select count(*) from public.volcano_chats), 0::bigint, 'the club admin cannot read a family''s conversation');
update public.volcano_chats set title = 'hack' where id = '00000000-0000-0000-0000-0000000000c1';
delete from public.volcano_chats where id = '00000000-0000-0000-0000-0000000000c1';
select tests.logout();

select tests.login_as('coach_a');
select is((select count(*) from public.volcano_chats), 0::bigint, 'nor their coach');
select tests.logout();

select tests.login_as('platform');
select is((select count(*) from public.volcano_chats), 0::bigint, 'nor the platform');
select lives_ok($$
  insert into public.volcano_chats (club_id, title) values (null, 'Consola')
$$, 'the platform has its own Volcano in the console');
select tests.logout();

select is((select title from public.volcano_chats where id = '00000000-0000-0000-0000-0000000000c1'), 'Otra',
          'others could neither change nor delete it');

-- ----------------------------------------------------- módulo apagado
update public.club_modules set enabled = false where club_id = tests.id('club_a') and module_key = 'volcano';
select tests.login_as('guardian_a');
select throws_ok($$
  insert into public.volcano_chats (club_id, title) values (tests.id('club_a'), 'x')
$$, '42501', null, 'with the module off nobody starts new conversations');
select is((select count(*) from public.volcano_chats), 1::bigint, 'but each person still sees theirs');
select lives_ok($$
  delete from public.volcano_chats where id = '00000000-0000-0000-0000-0000000000c1'
$$, 'and can delete them');
select is((select count(*) from public.volcano_chats), 0::bigint, 'gone');
select tests.logout();
update public.club_modules set enabled = true where club_id = tests.id('club_a') and module_key = 'volcano';

-- ------------------------------------------------------------- límites
select tests.login_as('player_a');
select ok(public.rate_limit('volcano', 2, 86400) and public.rate_limit('volcano', 2, 86400), 'two messages are allowed');
select ok(not public.rate_limit('volcano', 2, 86400), 'the third over the daily limit is not');
insert into public.volcano_chats (club_id, title) values (tests.id('club_a'), 'Mis datos');
select ok(public.export_my_data()->'volcano_chats' @> '[{"title":"Mis datos"}]', '«Descargar mis datos» includes the conversations');
select tests.logout();

-- ---------------------------------------------------------------------
-- Lo que Volcano lee con la sesión de cada persona (las mismas consultas
-- que hacen sus herramientas): una familia nunca obtiene datos de otros.
-- ---------------------------------------------------------------------
insert into public.charges (club_id, player_id, kind, description, amount_cents, due_on)
values (tests.id('club_a'), tests.id('kid_a1'), 'membership_fee', 'Cuota Lucía', 3000, current_date - 5),
       (tests.id('club_a'), tests.id('kid_a2'), 'membership_fee', 'Cuota Mateo', 3000, current_date - 5);
insert into public.training_sessions (id, club_id, group_id, starts_at, ends_at)
values ('00000000-0000-0000-0000-0000000000d2', tests.id('club_a'), tests.id('group_a2'), now() + interval '1 day', now() + interval '1 day 90 minutes');

select tests.login_as('guardian_a');
select is((select count(*) from public.club_player_list(tests.id('club_a'))), 1::bigint,
          'find_players: a family only finds their own child');
select is((select count(*) from public.club_charges(tests.id('club_a'), '2000-01-01', '2100-12-31') where player_id <> tests.id('kid_a1')), 0::bigint,
          'payments: a family only sees their own child''s charges');
select throws_ok($$ select * from public.player_family(tests.id('club_a'), tests.id('kid_a2')) $$, '42501', null,
                 'player_profile: no family contacts of another child');
select is((select count(*) from public.players where id = tests.id('kid_a2')), 0::bigint,
          'player_profile: another child''s file is invisible');
select throws_ok($$ select * from public.session_roster('00000000-0000-0000-0000-0000000000d2') $$, '42501', null,
                 'session_details: no roster of a group they are not in');
select is((select count(*) from public.treasury_debtors(tests.id('club_a')) where player_id <> tests.id('kid_a1')), 0::bigint,
          'treasury_overview: a family never sees other families'' debts');
select throws_ok($$ select * from public.club_member_list(tests.id('club_a')) $$, '42501', null,
                 'members: only the club''s administration');
select is((select count(*) from public.player_notes), 0::bigint, 'player_profile: no coaches'' notes for families');
select tests.logout();

select tests.login_as('coach_a');
select is((select count(*) from public.club_player_list(tests.id('club_a'))), 2::bigint,
          'find_players: a coach finds the players of their groups only');
select tests.logout();

select tests.login_as('guardian_b');
select is((select count(*) from public.club_player_list(tests.id('club_a'))) + (select count(*) from public.games where club_id = tests.id('club_a')),
          0::bigint, 'nothing at all from another club');
select tests.logout();

-- ------------------------------------------------------------ limpieza
insert into public.volcano_chats (user_id, club_id, title) values (tests.id('player_a'), tests.id('club_a'), 'vieja');
alter table public.volcano_chats disable trigger volcano_chats_set_updated_at;
update public.volcano_chats set updated_at = now() - interval '31 days' where title = 'vieja';
alter table public.volcano_chats enable trigger volcano_chats_set_updated_at;
select ok(public.cron_cleanup() >= 1, 'the daily cleanup runs');
select is((select count(*) from public.volcano_chats where title = 'vieja'), 0::bigint,
          'and deletes conversations unused for 30 days');

select * from finish();
rollback;

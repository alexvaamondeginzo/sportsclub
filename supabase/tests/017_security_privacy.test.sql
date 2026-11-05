-- Phase 11: rate limits, data rights and the audit fixes (migrations 2000–2100).
begin;
set search_path = public, tap;
select plan(35);
select tests.seed();

-- ---------------------------------------------------------------- rate limits
select tests.login_anon();
select throws_ok($$ select public.rate_limit('invite', 3, 60) $$, '42501', null, 'anonymous visitors have no counters');
select tests.logout();
select tests.login_as('coach_a');
select is((select array_agg(public.rate_limit('export', 3, 60)) from generate_series(1, 4)), array[true, true, true, false],
          'a limit allows up to its maximum, then refuses');
select is(public.rate_limit('book', 3, 60), true, 'each action has its own counter');
select throws_ok($$ select public.rate_limit('anything_i_like', 3, 60) $$, '22023', null, 'only known actions are counted');
select throws_ok($$ select public.rate_limit('export', 0, 60) $$, '22023', null, 'and only sensible limits');
select tests.logout();
select tests.login_as('admin_a');
select is(public.rate_limit('export', 3, 60), true, 'counters are per person');
select throws_ok($$ select public.cron_cleanup() $$, '42501', null, 'cleanup is for the scheduled job only');
select tests.logout();

-- ---------------------------------------------------------------- download my data
select tests.login_as('guardian_a');
select is(jsonb_array_length(public.export_my_data() -> 'players'), 1, 'a guardian gets their child''s record');
select is(public.export_my_data() -> 'players' -> 0 -> 'player' ->> 'first_name', 'Lucía', 'with the player''s details');
select ok(public.export_my_data() -> 'players' -> 0 -> 'charges' -> 0 ->> 'description' = 'Cuota 10/2026', 'and charges');
select is(public.export_my_data() -> 'account' ->> 'email', 'guardian_a@test.local', 'and their own account');
select tests.logout();
select tests.login_as('guardian_b');
select is(public.export_my_data() -> 'players' -> 0 -> 'player' ->> 'first_name', 'Bruno', 'never another family''s players');
select tests.logout();

-- ---------------------------------------------------------------- delete my account
select tests.login_as('admin_a');
select is((select array_agg(kind) from public.account_deletion_blockers()), array['sole_admin'], 'the only admin of a club is blocked');
select throws_ok($$ select public.prepare_account_deletion() $$, '22023', null, 'and cannot prepare the deletion');
select tests.logout();
select tests.login_as('platform');
select is((select array_agg(kind) from public.account_deletion_blockers()), array['sole_platform_admin'], 'nor the only platform admin');
select tests.logout();
select tests.login_as('admin_a');
select public.create_invitation(tests.id('club_a'), 'coach_a2@test.local', 'assistant');
select tests.logout();
select tests.login_as('coach_a2');
select is((select count(*) from public.account_deletion_blockers()), 0::bigint, 'a coach has nothing blocking');
select lives_ok($$ select public.prepare_account_deletion() $$, 'and can prepare the deletion');
select tests.logout();
select is((select count(*) from public.invitations where email = 'coach_a2@test.local'), 0::bigint, 'invitations to their e-mail are gone');

-- ---------------------------------------------------------------- leaving a club ends family links
select tests.login_as('admin_a');
select public.remove_member(tests.id('club_a'), tests.id('guardian_a'));
select tests.logout();
select is((select count(*) from public.player_guardians where user_id = tests.id('guardian_a')), 0::bigint,
          'removing a guardian removes their links to players');
select tests.login_as('guardian_a');
select is(jsonb_array_length(public.export_my_data() -> 'players'), 0, 'and they no longer download the child''s record');
select tests.logout();

-- ---------------------------------------------------------------- suspension
select tests.login_as('admin_a');
select public.create_invitation(tests.id('club_a'), 'coach_a@test.local', 'coach') as tok \gset
select public.set_member_status(tests.id('club_a'), tests.id('coach_a'), 'suspended');
select tests.logout();
select is((select count(*) from public.invitations where email = 'coach_a@test.local' and revoked_at is null), 0::bigint,
          'suspending someone cancels their pending invitations');
select tests.login_as('admin_a');
select public.create_invitation(tests.id('club_a'), 'coach_a@test.local', 'guardian', array[tests.id('kid_a2')]) as tok2 \gset
select tests.logout();
select tests.login_as('coach_a');
select throws_ok(format($$ select public.accept_invitation(%L) $$, :'tok2'), '42501', null,
                 'a suspended member cannot come back through another invitation');
with u as (update public.club_members set status = 'active' where user_id = tests.id('coach_a') returning 1)
select is((select count(*) from u), 0::bigint, 'nor lift the suspension themselves');
select tests.logout();
update public.club_members set status = 'active' where user_id = tests.id('coach_a');

-- ---------------------------------------------------------------- revocations are final
insert into public.consents (club_id, player_id, kind, document_version, granted_by, method, revoked_at)
values (tests.id('club_a'), tests.id('kid_a2'), 'image_rights', 'v1', tests.id('admin_a'), 'paper', now());
select tests.login_as('admin_a');
select throws_ok($$ update public.consents set revoked_at = null where player_id = tests.id('kid_a2') $$, '22023', null,
                 'a revoked consent cannot be reinstated');
select throws_ok($$ update public.invitations set revoked_at = null where email = 'coach_a@test.local' $$, '22023', null,
                 'nor a revoked invitation');
select tests.logout();

-- ---------------------------------------------------------------- coach hours
select tests.login_as('coach_a');
select lives_ok($$ insert into public.coach_hours (club_id, member_id, worked_on, minutes, created_by)
                   values (tests.id('club_a'), tests.id('m_coach_a'), current_date, 60, tests.id('coach_a')) $$,
                'a coach adds their own hours');
select throws_ok($$ insert into public.coach_hours (club_id, member_id, worked_on, minutes)
                    values (tests.id('club_a'), tests.id('m_coach_a'), current_date, 60) $$,
                 '42501', null, 'but cannot make them look automatic');
with u as (update public.coach_hours set minutes = 1440 where member_id = tests.id('m_coach_a') returning 1)
select is((select count(*) from u), 0::bigint, 'nor change them afterwards');
insert into public.attendance (club_id, session_id, player_id, status, recorded_by)
values (tests.id('club_a'), tests.id('session_a1'), tests.id('kid_a1'), 'present', tests.id('coach_a'));
select tests.logout();
select is((select count(*) from public.coach_hours where session_id = tests.id('session_a1')), 0::bigint,
          'attendance taken days early credits no hours');

-- ---------------------------------------------------------------- tournaments, announcements
insert into public.club_modules (club_id, module_key) values (tests.id('club_a'), 'tournaments') on conflict do nothing;
insert into public.club_role_permissions (club_id, role_key, permission_key) values (tests.id('club_a'), 'coach', 'tournaments.manage')
on conflict do nothing;
select tests.login_as('coach_a');
select throws_ok($$ insert into public.tournaments (club_id, name, format, entry_fee_cents) values (tests.id('club_a'), 'Caro', 'knockout', 10000000) $$,
                 '42501', null, 'without treasury.write nobody sets an entry fee');
insert into public.tournaments (club_id, name, format, created_by) values (tests.id('club_a'), 'Gratis', 'knockout', tests.id('admin_a'));
select is((select created_by from public.tournaments where name = 'Gratis'), tests.id('coach_a'), 'the author is always who created it');
select throws_ok($$ insert into public.announcements (club_id, author_id, title, body, pinned)
                    values (tests.id('club_a'), tests.id('coach_a'), 'Fijado', 'x', true) $$,
                 '42501', null, 'coaches cannot pin announcements');
select tests.logout();

-- ---------------------------------------------------------------- self-invitations
insert into public.club_role_permissions (club_id, role_key, permission_key) values (tests.id('club_a'), 'coach', 'players.write')
on conflict do nothing;
select tests.login_as('coach_a');
select throws_ok($$ select public.invite_family(tests.id('club_a'), tests.id('kid_a2'), 'COACH_A@test.local', 'guardian') $$,
                 '42501', null, 'nobody invites themselves as a family member');
select tests.logout();

-- ---------------------------------------------------------------- receipts
select tests.login_as('admin_a');
insert into public.payments (club_id, charge_id, amount_cents, method, recorded_by)
values (tests.id('club_a'), tests.id('charge_a1'), 1000, 'cash', tests.id('admin_a')),
       (tests.id('club_a'), tests.id('charge_a1'), 1000, 'cash', tests.id('admin_a'));
delete from public.payments where receipt_number = 2 and club_id = tests.id('club_a');
insert into public.payments (club_id, charge_id, amount_cents, method, recorded_by)
values (tests.id('club_a'), tests.id('charge_a2'), 500, 'cash', tests.id('admin_a'));
select is((select array_agg(receipt_number order by receipt_number) from public.payments where club_id = tests.id('club_a')),
          array[1, 3], 'a deleted receipt''s number is never given again');
select tests.logout();

-- ---------------------------------------------------------------- limits inside the database
select tests.login_as('admin_a');
select throws_ok($$ select public.create_invitation(tests.id('club_a'), 'x' || g || '@test.local', 'coach') from generate_series(1, 201) g $$,
                 'PT429', null, 'scripts calling the API directly are limited too');
select tests.logout();

select * from finish();
rollback;

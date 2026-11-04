-- Phase 6: player CRM (migration 1300).
begin;
set search_path = public, tap;
select plan(31);
select tests.seed();
select tests.create_user('mum');

-- ---------------------------------------------------------------- family invitations
select tests.login_as('coach_a');
select throws_ok($$ select public.invite_family(tests.id('club_a'), tests.id('kid_a1'), 'x@test.local', 'guardian') $$,
                 '42501', null, 'a coach without players.write cannot invite families');
select tests.logout();

select tests.login_as('admin_b');
select throws_ok($$ select public.invite_family(tests.id('club_a'), tests.id('kid_a1'), 'x@test.local', 'guardian') $$,
                 '42501', null, 'another club cannot invite to our players');
select throws_ok($$ select public.invite_family(tests.id('club_b'), tests.id('kid_a1'), 'x@test.local', 'guardian') $$,
                 '22023', null, 'nor attach our players to its own club');
select tests.logout();

select tests.login_as('admin_a');
select throws_ok($$ select public.invite_family(tests.id('club_a'), tests.id('adult_a'), 'otra@test.local', 'player') $$,
                 '22023', null, 'a player who already has an account cannot be invited as player');
select throws_ok($$ select public.invite_family(tests.id('club_a'), tests.id('kid_a2'), 'mum@test.local', 'coach') $$,
                 '22023', null, 'only family roles are invited from a player record');
create temp table t_inv as
  select public.invite_family(tests.id('club_a'), tests.id('kid_a2'), 'MUM@test.local', 'guardian', 'mother', false, true) as token;
select is((select guardian_relationship from public.invitations where email = 'mum@test.local'), 'mother'::public.guardian_relationship,
          'the invitation carries the relationship');
select ok((select count(*) = 1 from public.player_family(tests.id('club_a'), tests.id('kid_a2')) where kind = 'invitation'),
          'the record shows the pending invitation');
create temp table t_inv2 as
  select public.invite_family(tests.id('club_a'), tests.id('kid_a2'), 'mum@test.local', 'guardian', 'mother', false, true) as token;
select is((select count(*) from public.invitations where email = 'mum@test.local' and revoked_at is null), 1::bigint,
          'inviting again replaces the pending link');
select tests.logout();
grant select on t_inv2 to authenticated;

select tests.login_as('mum');
select lives_ok($$ select public.accept_invitation((select token from t_inv2)) $$, 'the guardian accepts');
select is((select count(*) from public.players), 1::bigint, 'she sees exactly one player: her child');
select is((select id from public.players), tests.id('kid_a2'), 'the right one');
select is((select can_manage from public.player_guardians where user_id = tests.id('mum')), false,
          'with the options chosen in the invitation');
select throws_ok($$ insert into public.consents (club_id, player_id, kind, document_version, granted_by, method)
                    values (tests.id('club_a'), tests.id('kid_a2'), 'image_rights', 'v1', tests.id('mum'), 'app') $$,
                 '42501', null, 'a guardian who cannot manage cannot sign consents');
select ok(not exists (select 1 from public.player_family(tests.id('club_a'), tests.id('kid_a2')) where kind = 'invitation'),
          'families do not see pending invitations');
select throws_ok($$ select * from public.player_family(tests.id('club_a'), tests.id('kid_a1')) $$,
                 '42501', null, 'nor another child''s family');
select tests.logout();

-- ---------------------------------------------------------------- consents
-- a second guardian for kid_a1 (mum)
insert into public.club_members (club_id, user_id, role) values (tests.id('club_a'), tests.id('mum'), 'guardian') on conflict do nothing;
insert into public.player_guardians (club_id, player_id, user_id) values (tests.id('club_a'), tests.id('kid_a1'), tests.id('mum'));
select tests.login_as('guardian_a');
select is((select count(*) from public.player_family(tests.id('club_a'), tests.id('kid_a1')) where kind = 'guardian'), 1::bigint,
          'a guardian does not see the other guardian''s contact details');
select lives_ok($$ insert into public.consents (club_id, player_id, kind, document_version, granted_by, method)
                   values (tests.id('club_a'), tests.id('kid_a1'), 'image_rights', 'v1', tests.id('guardian_a'), 'app') $$,
                'a managing guardian accepts in the app');
select throws_ok($$ insert into public.consents (club_id, player_id, kind, document_version, granted_by, method)
                    values (tests.id('club_a'), tests.id('kid_a1'), 'image_rights', 'v1', tests.id('guardian_a'), 'app') $$,
                 '23505', null, 'only one active consent per kind');
select throws_ok($$ insert into public.consents (club_id, player_id, kind, document_version, granted_by, method)
                    values (tests.id('club_a'), tests.id('kid_a1'), 'communications', 'v1', tests.id('guardian_a'), 'paper') $$,
                 '42501', null, 'families cannot record paper forms');
select lives_ok($$ update public.consents set revoked_at = now() where player_id = tests.id('kid_a1') and kind = 'image_rights' $$,
                'and can revoke');
select lives_ok($$ insert into public.consents (club_id, player_id, kind, document_version, granted_by, method)
                   values (tests.id('club_a'), tests.id('kid_a1'), 'image_rights', 'v1', tests.id('guardian_a'), 'app') $$,
                'and grant again later');
select is((select count(*) from public.consents where player_id = tests.id('kid_a1') and kind = 'image_rights'), 2::bigint,
          'the history is kept');
select throws_ok($$ update public.consents set document_version = 'v2' where player_id = tests.id('kid_a1') $$,
                 '42501', null, 'a consent is never rewritten');
select tests.logout();

select tests.login_as('admin_a');
select lives_ok($$ insert into public.consents (club_id, player_id, kind, document_version, granted_by, method)
                   values (tests.id('club_a'), tests.id('kid_a2'), 'data_processing', 'v1', tests.id('admin_a'), 'paper') $$,
                'staff record a signed paper form');
select throws_ok($$ insert into public.consents (club_id, player_id, kind, document_version, granted_by, method)
                    values (tests.id('club_a'), tests.id('kid_a2'), 'communications', 'v1', tests.id('admin_a'), 'app') $$,
                 '42501', null, 'but cannot accept in the app on the family''s behalf');
select tests.logout();

-- ---------------------------------------------------------------- staff scopes
select tests.login_as('coach_a');
select is((select count(*) from public.club_player_list(tests.id('club_a'))), 2::bigint,
          'a coach lists only the players of their groups');
select throws_ok($$ select * from public.club_staff_members(tests.id('club_a')) $$, '42501', null,
                 'a coach cannot list staff for group assignment');
select tests.logout();

select tests.login_as('admin_a');
select lives_ok($$ select public.set_role_permission(tests.id('club_a'), 'coach', 'players.write', true) $$,
                'the club lets coaches manage players');
select tests.logout();
select tests.login_as('coach_a');
select lives_ok($$ select public.invite_family(tests.id('club_a'), tests.id('kid_a1'), 'papa@test.local', 'guardian') $$,
                'then a coach can invite a family');
select is((select count(*) from public.invitations where role not in ('guardian', 'player')), 0::bigint,
          'but still sees no staff invitations');
select tests.logout();

select tests.login_as('admin_a');
select is((select count(*) from public.club_player_list(tests.id('club_a'))), 3::bigint, 'the admin lists every player');
select tests.logout();

select * from finish();
rollback;

-- Phase 5: per-club permissions and member management (migration 1200).
begin;
set search_path = public, tap;
select plan(42);
select tests.seed();

-- ---------------------------------------------------------------- matrix
select is((select count(*) from public.club_role_permissions where club_id = tests.id('club_a')),
          (select count(*) from public.role_permissions),
          'existing clubs start with the default permissions');

insert into public.clubs (slug, name) values ('nuevo-club', 'Nuevo club');
select is((select count(*) from public.club_role_permissions crp join public.clubs c on c.id = crp.club_id
            where c.slug = 'nuevo-club'),
          (select count(*) from public.role_permissions),
          'a new club gets the default permissions');

select tests.login_as('coach_a');
select ok(not private.has_permission(tests.id('club_a'), 'treasury.read.all'), 'by default a coach cannot see the treasury');
select throws_ok($$ select public.set_role_permission(tests.id('club_a'), 'coach', 'treasury.read.all', true) $$,
                 '42501', null, 'a coach cannot change permissions');
select ok((select count(*) from public.club_permission_matrix(tests.id('club_a'))) > 0, 'members can read their club matrix');
select tests.logout();

select tests.login_as('admin_a');
select lives_ok($$ select public.set_role_permission(tests.id('club_a'), 'coach', 'treasury.read.all', true) $$,
                'an admin grants the treasury to coaches');
select throws_ok($$ select public.set_role_permission(tests.id('club_a'), 'coach', 'members.manage', true) $$,
                 '22023', null, 'member management cannot be granted to coaches');
select throws_ok($$ select public.set_role_permission(tests.id('club_a'), 'coach', 'audit.read', true) $$,
                 '22023', null, 'the audit log cannot be granted to coaches');
select throws_ok($$ select public.set_role_permission(tests.id('club_a'), 'admin', 'treasury.write', false) $$,
                 '22023', null, 'the admin role cannot be customised');
select throws_ok($$ select public.set_role_permission(tests.id('club_a'), 'guardian', 'players.read.all', true) $$,
                 '22023', null, 'guardians cannot be given staff permissions');
select throws_ok($$ insert into public.club_role_permissions (club_id, role_key, permission_key)
                    values (tests.id('club_a'), 'assistant', 'treasury.write') $$,
                 '42501', null, 'nobody writes the matrix directly');
select ok((select bool_and(editable = false and enabled) from public.club_permission_matrix(tests.id('club_a')) where role_key = 'admin'),
          'the matrix shows admin as all-on and locked');
select tests.logout();

select tests.login_as('coach_a');
select ok(private.has_permission(tests.id('club_a'), 'treasury.read.all'), 'the change applies to the coaches of that club');
select ok(public.my_club_context('tenis-norte') -> 'permissions' ? 'treasury.read.all', 'and to their app context');
select tests.logout();

select tests.login_as('admin_b');
select throws_ok($$ select public.set_role_permission(tests.id('club_a'), 'coach', 'treasury.write', true) $$,
                 '42501', null, 'another club''s admin cannot touch this matrix');
select throws_ok($$ select * from public.club_permission_matrix(tests.id('club_a')) $$,
                 '42501', null, 'nor read it');
select is((select count(*) from public.club_role_permissions), (select count(*) from public.role_permissions),
          'club B sees only its own, untouched matrix');
select tests.logout();

select tests.login_as('admin_a');
select lives_ok($$ select public.reset_role_permissions(tests.id('club_a'), 'coach') $$, 'reset to defaults');
select tests.logout();
select tests.login_as('coach_a');
select ok(not private.has_permission(tests.id('club_a'), 'treasury.read.all'), 'after the reset the coach loses the extra permission');
select tests.logout();

-- ---------------------------------------------------------------- members
select tests.login_as('admin_a');
select lives_ok($$ select public.set_member_roles(tests.id('club_a'), tests.id('coach_a2'), array['coach', 'admin']) $$,
                'an admin gives a coach the admin role too');
select is((select roles from public.club_member_detail(tests.id('club_a'), tests.id('coach_a2'))), array['admin', 'coach'],
          'the member now has both roles');
select throws_ok($$ select public.set_member_roles(tests.id('club_a'), tests.id('admin_a'), array['coach']) $$,
                 '42501', null, 'nobody changes their own roles');
select throws_ok($$ select public.set_member_roles(tests.id('club_a'), tests.id('coach_a'), array['guardian']) $$,
                 '22023', null, 'family roles are not set here');
select throws_ok($$ select public.set_member_roles(tests.id('club_a'), tests.id('coach_a'), array[]::text[]) $$,
                 '22023', null, 'a staff-only member cannot be left without roles');
select throws_ok($$ select public.set_member_roles(tests.id('club_a'), tests.id('admin_b'), array['coach']) $$,
                 '22023', null, 'people from outside the club cannot be added this way');
select throws_ok($$ insert into public.club_members (club_id, user_id, role) values (tests.id('club_a'), tests.id('outsider'), 'coach') $$,
                 '42501', null, 'memberships are never inserted directly');
select tests.logout();

select tests.login_as('coach_a');
select throws_ok($$ select public.set_member_roles(tests.id('club_a'), tests.id('assistant_a'), array['coach']) $$,
                 '42501', null, 'a coach cannot change roles');
select throws_ok($$ select * from public.club_member_detail(tests.id('club_a'), tests.id('assistant_a')) $$,
                 '42501', null, 'nor read member details');
select tests.logout();

select tests.login_as('admin_b');
select throws_ok($$ select public.set_member_status(tests.id('club_a'), tests.id('coach_a'), 'suspended') $$,
                 '42501', null, 'another club''s admin cannot suspend our members');
select tests.logout();

-- suspend, reactivate, remove
select tests.login_as('admin_a');
select lives_ok($$ select public.set_member_status(tests.id('club_a'), tests.id('coach_a'), 'suspended') $$, 'suspend a coach');
select tests.logout();
select tests.login_as('coach_a');
select is(public.my_club_context('tenis-norte'), null, 'a suspended member cannot open the club');
select tests.logout();
select tests.login_as('admin_a');
select lives_ok($$ select public.set_member_status(tests.id('club_a'), tests.id('coach_a'), 'active') $$, 'reactivate');
select lives_ok($$ select public.remove_member(tests.id('club_a'), tests.id('coach_a2')) $$, 'remove a member');
select tests.logout();
select is((select count(*) from public.club_members where club_id = tests.id('club_a') and user_id = tests.id('coach_a2')), 0::bigint,
          'all their roles are gone');
select ok(exists (select 1 from public.audit_log where table_name = 'club_members' and action = 'delete'
                   and old_data ->> 'user_id' = tests.id('coach_a2')::text and actor_id = tests.id('admin_a')),
          'the removal is in the audit log, with who did it');

-- leaving
select tests.login_as('assistant_a');
select lives_ok($$ select public.leave_club(tests.id('club_a')) $$, 'a member can leave');
select tests.logout();
select tests.login_as('admin_a');
select throws_ok($$ select public.leave_club(tests.id('club_a')) $$, 'P0001', null, 'the only admin cannot leave');
select tests.logout();

-- ---------------------------------------------------------------- invitations
select tests.login_as('admin_a');
create temp table t_tok as select public.create_invitation(tests.id('club_a'), 'nuevo@test.local', 'coach') as token;
create temp table t_tok2 as
  select public.regenerate_invitation((select id from public.invitations where email = 'nuevo@test.local')) as token;
select is((select count(*) from public.invitations where email = 'nuevo@test.local' and revoked_at is null and accepted_at is null),
          1::bigint, 'regenerating leaves exactly one pending invitation');
select isnt((select token from t_tok2), (select token from t_tok), 'with a new link');
select tests.logout();

select tests.login_as('coach_a');
select throws_ok($$ select public.regenerate_invitation((select id from public.invitations where email = 'nuevo@test.local' and revoked_at is null)) $$,
                 '42501', null, 'a coach cannot regenerate invitations');
select tests.logout();

-- ---------------------------------------------------------------- activity
select tests.login_as('admin_a');
select ok((select count(*) from public.club_activity(tests.id('club_a'))
            where table_name = 'club_members' and actor_email = 'admin_a@test.local') > 0,
          'the admin sees member changes with who made them');
select tests.logout();
select tests.login_as('coach_a');
select throws_ok($$ select * from public.club_activity(tests.id('club_a')) $$, '42501', null, 'coaches do not see the activity log');
select tests.logout();

select * from finish();
rollback;

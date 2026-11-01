-- Audit trail and club suspension.
begin;
set search_path = public, tap;
select plan(10);
select tests.seed();

select tests.login_as('admin_a');
update public.club_members set role = 'assistant' where id = tests.id('m_coach_a2');
update public.players set last_name = 'Rey Gómez' where id = tests.id('kid_a2');
select tests.logout();

select is(
  (select count(*) from public.audit_log
    where table_name = 'club_members' and record_id = tests.id('m_coach_a2')::text
      and actor_id = tests.id('admin_a') and changed_fields = array['role']),
  1::bigint, 'a role change is audited with who did it and what changed');
select is(
  (select old_data ->> 'role' from public.audit_log
    where table_name = 'club_members' and record_id = tests.id('m_coach_a2')::text and action = 'update'),
  'coach', 'membership audit keeps the previous value');
select ok(
  (select old_data is null and new_data is null and changed_fields = array['last_name']
     from public.audit_log where table_name = 'players' and action = 'update' and record_id = tests.id('kid_a2')::text),
  'player audit keeps only field names, not personal data');

select tests.login_as('admin_a');
select isnt_empty($$ select id from public.audit_log $$, 'the club admin reads their club''s audit log');
select throws_ok($$ delete from public.audit_log $$, '42501', null, 'nobody can delete audit entries');
select tests.logout();

select tests.login_as('coach_a');
select is_empty($$ select id from public.audit_log $$, 'coaches cannot read the audit log');
select tests.logout();

select tests.login_as('platform');
select is_empty(
  $$ select id from public.audit_log
      where table_name not in ('clubs', 'club_subscriptions', 'club_modules', 'club_branding') $$,
  'the platform admin reads only platform-level audit entries (no members, players or money)');
select isnt_empty($$ select id from public.audit_log where table_name = 'club_modules' $$,
  'but does see plan and module changes');
select tests.logout();

-- A suspended club is locked for everyone in it.
select tests.login_as('platform');
select public.set_club_status(tests.id('club_a'), 'suspended');
select tests.logout();

select tests.login_as('admin_a');
select results_eq($$ select * from tests.visible_rows_of_club(tests.id('club_a')) $$,
  array['club_members (1)'],
  'members of a suspended club see only their own membership (so the app can explain why)');
select tests.logout();

select tests.login_as('guardian_a');
select is_empty($$ select id from public.players $$, 'families of a suspended club see nothing either');
select tests.logout();

select * from finish();
rollback;

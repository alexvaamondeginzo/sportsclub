-- Invitations: the only way into a club.
begin;
set search_path = public, tap;
select plan(13);
select tests.seed();

select tests.login_as('admin_a');
select lives_ok(
  $$ select set_config('test.token',
       public.create_invitation(tests.id('club_a'), 'NewParent@test.local', 'guardian', array[tests.id('kid_a2')]), true) $$,
  'admin invites a guardian for a player'
);
select throws_ok(
  $$ select public.create_invitation(tests.id('club_a'), 'p@test.local', 'guardian', array[tests.id('kid_b1')]) $$,
  '22023', null,
  'an invitation cannot link a player of another club'
);
select throws_ok(
  $$ select public.create_invitation(tests.id('club_a'), 'p@test.local', 'guardian') $$,
  '22023', null,
  'a guardian invitation must name at least one player'
);
select tests.logout();

select tests.login_as('coach_a');
select throws_ok(
  $$ select public.create_invitation(tests.id('club_a'), 'c@test.local', 'coach') $$,
  '42501', null,
  'a coach cannot invite people'
);
select tests.logout();

select isnt(
  (select token_hash from public.invitations where email = 'newparent@test.local'),
  current_setting('test.token'),
  'the token itself is never stored, only its hash'
);

select tests.create_user('newparent');

-- Same email, but not confirmed yet: must not be able to take the invitation.
update auth.users set email_confirmed_at = null where id = tests.id('newparent');
select tests.login_as('newparent');
select throws_ok($$ select public.accept_invitation(current_setting('test.token')) $$,
  '42501', null, 'an unconfirmed email cannot accept an invitation');
select tests.logout();
update auth.users set email_confirmed_at = now() where id = tests.id('newparent');

select tests.login_as('outsider');
select throws_ok($$ select public.accept_invitation(current_setting('test.token')) $$,
  '42501', null, 'someone with a different email cannot use the invitation');
select tests.logout();

select tests.login_as('newparent');
select lives_ok($$ select public.accept_invitation(current_setting('test.token')) $$,
  'the invited person accepts');
select results_eq($$ select first_name from public.players $$, array['Mateo'],
  'the new guardian sees exactly the linked child');
select throws_ok($$ select public.accept_invitation(current_setting('test.token')) $$,
  '22023', null, 'an invitation works only once');
select tests.logout();

-- expired and revoked invitations
insert into public.invitations (club_id, email, role, token_hash, expires_at)
values (tests.id('club_a'), 'late@test.local', 'coach', encode(extensions.digest('expired-token', 'sha256'), 'hex'), now() - interval '1 minute');
insert into public.invitations (club_id, email, role, token_hash, revoked_at)
values (tests.id('club_a'), 'late@test.local', 'coach', encode(extensions.digest('revoked-token', 'sha256'), 'hex'), now());
select tests.create_user('late');
select tests.login_as('late');
select throws_ok($$ select public.accept_invitation('expired-token') $$, '22023', null, 'expired invitations are rejected');
select throws_ok($$ select public.accept_invitation('revoked-token') $$, '22023', null, 'revoked invitations are rejected');
select tests.logout();

select tests.login_as('admin_b');
select is_empty($$ select id from public.invitations $$, 'admin B cannot see club A invitations');
select tests.logout();

select * from finish();
rollback;

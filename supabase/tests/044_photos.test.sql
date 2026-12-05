-- Fotos y vídeos del equipo (migración 20261209000100).
begin;
set search_path = public, tap;
select plan(28);
select tests.seed();

-- kid_a1 (group_a1) has the image consent; adult_a (group_a1) does not.
insert into public.consents (club_id, player_id, kind, document_version) values (tests.id('club_a'), tests.id('kid_a1'), 'image_rights', 'v1');

-- ---------------------------------------------------------------- álbumes
select tests.login_as('coach_a2');
select throws_ok($$ select public.create_album(tests.id('club_a'), 'Partido', tests.id('group_a1')) $$, '42501', null,
                 'a coach cannot create albums for another coach''s team');
select throws_ok($$ select public.create_album(tests.id('club_a'), 'Fiesta del club') $$, '42501', null,
                 'nor a club album');
select tests.logout();

select tests.login_as('guardian_a');
select throws_ok($$ select public.create_album(tests.id('club_a'), 'Partido', tests.id('group_a1')) $$, '42501', null,
                 'families do not create albums');
select tests.logout();

select tests.login_as('coach_a');
select lives_ok($$ select public.create_album(tests.id('club_a'), 'Partido contra el Lugo', tests.id('group_a1'), date '2026-12-01') $$,
                'the coach creates an album for their team');
select tests.logout();
select tests.login_as('admin_a');
select lives_ok($$ select public.create_album(tests.id('club_a'), 'Fiesta de Navidad') $$, 'the admin creates a club album');
select tests.logout();
select tests.put('alb_team', (select id from public.photo_albums where title = 'Partido contra el Lugo'));
select tests.put('alb_club', (select id from public.photo_albums where title = 'Fiesta de Navidad'));

-- ---------------------------------------------------------------- fotos y vídeos
select tests.login_as('coach_a');
select matches(public.add_album_photo(tests.id('alb_team'), 1600, 1200, 'El gol'),
               '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$', 'adding a photo returns where to upload it');
select lives_ok($$ select public.add_album_video(tests.id('alb_team'), 'https://youtu.be/abc123', 'Resumen') $$, 'and a video as a link');
select throws_ok($$ select public.add_album_video(tests.id('alb_team'), 'javascript:alert(1)') $$, '23514', null,
                 'only https links');
select throws_ok($$ insert into public.album_items (club_id, album_id, kind, url) values (tests.id('club_a'), tests.id('alb_team'), 'video', 'https://x.es') $$,
                 '42501', null, 'items are only added through the functions');
select tests.logout();
select tests.put('photo1', (select id from public.album_items where caption = 'El gol'));

-- ---------------------------------------------------------------- quién ve
select tests.login_as('guardian_a');
select is((select count(*)::integer from public.photo_albums), 2, 'the family of a team player sees the team album and the club album');
select is((select count(*)::integer from public.album_items), 2, 'and its photos and videos');
select tests.logout();

select tests.login_as('coach_a2');
select is((select array_agg(title) from public.photo_albums), array['Fiesta de Navidad'], 'another coach only sees the club album');
select tests.logout();

select tests.login_as('guardian_b');
select is((select count(*)::integer from public.photo_albums), 0, 'another club sees nothing');
select throws_ok($$ select * from public.album_players(tests.id('alb_team')) $$, '42501', null, 'nor who can be tagged');
select tests.logout();

-- ---------------------------------------------------------------- etiquetas y consentimiento
select tests.login_as('coach_a');
select is((select string_agg(first_name || ':' || has_consent, ', ') from public.album_players(tests.id('alb_team'))), 'Ana:false, Lucía:true',
          'the coach sees who is in the team and who has the image consent');
select throws_ok($$ select public.set_photo_tags(tests.id('photo1'), array[tests.id('adult_a')]) $$, '23514', null,
                 'a player without the image consent cannot be tagged');
select throws_ok($$ select public.set_photo_tags(tests.id('photo1'), array[tests.id('kid_a2')]) $$, '22023', null,
                 'nor a player from another team');
select lives_ok($$ select public.set_photo_tags(tests.id('photo1'), array[tests.id('kid_a1')]) $$, 'a player with the consent can');
select tests.logout();

-- The family withdraws the image consent: the photo is hidden.
update public.consents set revoked_at = now() where player_id = tests.id('kid_a1') and kind = 'image_rights';
select is((select hidden_reason from public.album_items where id = tests.id('photo1')), 'consent',
          'withdrawing the consent hides the photos where the player is tagged');
select tests.login_as('guardian_a');
select is((select count(*)::integer from public.album_items), 1, 'families no longer see it');
select tests.logout();
select tests.login_as('coach_a');
select is((select count(*)::integer from public.album_items where hidden), 1, 'the coach still sees it, marked as hidden');
select lives_ok($$ select public.restore_album_item(tests.id('photo1')) $$, 'and can show it again');
select is((select count(*)::integer from public.photo_tags where item_id = tests.id('photo1')), 0,
          'without the tag of the player who withdrew the consent');
select tests.logout();

-- ---------------------------------------------------------------- retirada
select tests.login_as('guardian_a');
select throws_ok($$ select public.request_photo_removal(tests.id('photo1'), tests.id('kid_a2'), 'no') $$, '42501', null,
                 'a family cannot ask on behalf of someone else''s child');
select lives_ok($$ select public.request_photo_removal(tests.id('photo1'), tests.id('kid_a1'), 'Preferimos que no salga') $$,
                'the family asks to take a photo of their child down');
select is((select count(*)::integer from public.album_items), 1, 'it disappears for families at once');
select tests.logout();

select tests.login_as('coach_a');
select is((select player_name || ' · ' || reason from public.photo_removal_queue(tests.id('club_a'))), 'Lucía Pérez · Preferimos que no salga',
          'the coach sees the request');
select is(public.delete_album_item(tests.id('photo1')) is not null, true, 'deleting the photo returns its file to remove');
select tests.logout();

select * from finish();
rollback;

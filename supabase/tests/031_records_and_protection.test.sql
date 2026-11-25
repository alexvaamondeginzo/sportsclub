-- Fase 1: ficha, salud, documentos, autorizaciones, protección de menores
-- y gastos (migration 20261125000200).
begin;
set search_path = public, tap;
select plan(60);
select tests.seed();

create temp table f (k text primary key, v text) on commit drop;
grant all on f to authenticated;
insert into f values
  ('doc_kid',  tests.id('club_a') || '/11111111-1111-4111-8111-111111111111.pdf'),
  ('doc_cert', tests.id('club_a') || '/22222222-2222-4222-8222-222222222222.pdf'),
  ('doc_prot', tests.id('club_a') || '/33333333-3333-4333-8333-333333333333.pdf'),
  ('doc_inv',  tests.id('club_a') || '/44444444-4444-4444-8444-444444444444.pdf'),
  ('doc_b',    tests.id('club_b') || '/55555555-5555-4555-8555-555555555555.pdf');

-- ------------------------------------------------------------------ 1. ficha
select tests.login_as('admin_a');
select lives_ok($$ update public.players set sex = 'female', municipality = 'Teguise', adapted = true where id = tests.id('kid_a1') $$,
                'the board fills sex, municipality and adapted sport');
select throws_ok($$ update public.players set sex = 'x' where id = tests.id('kid_a1') $$, '23514', null, 'sex is one of the three options');

-- ------------------------------------------------------------------ 2. emergencia y salud
select throws_ok($$ insert into public.player_care (player_id, club_id, allergies, updated_by)
                    values (tests.id('kid_a1'), tests.id('club_a'), 'Frutos secos', tests.id('admin_a')) $$,
                 '23514', null, 'no health data without the health consent');
select tests.logout();

select tests.login_as('guardian_a');
select lives_ok($$ insert into public.consents (club_id, player_id, kind, document_version, granted_by, method)
                   values (tests.id('club_a'), tests.id('kid_a1'), 'health', 'v1', tests.id('guardian_a'), 'app') $$,
                'the family gives the health consent');
select lives_ok($$ insert into public.player_care (player_id, club_id, emergency_name, emergency_phone, allergies, updated_by)
                   values (tests.id('kid_a1'), tests.id('club_a'), 'Pedro Pérez', '600111222', 'Frutos secos', tests.id('guardian_a')) $$,
                'and writes the emergency contact and allergies');
select lives_ok($$ insert into public.consents (club_id, player_id, kind, document_version, granted_by, method)
                   values (tests.id('club_a'), tests.id('kid_a1'), 'travel', 'v1', tests.id('guardian_a'), 'app') $$,
                'trips are a consent too');
select tests.logout();

select tests.login_as('coach_a');
select is((select allergies from public.player_care where player_id = tests.id('kid_a1')), 'Frutos secos', 'the coach of the group reads them');
update public.player_care set emergency_phone = '600000000', updated_by = tests.id('coach_a') where player_id = tests.id('kid_a1');
select is((select emergency_phone from public.player_care where player_id = tests.id('kid_a1')), '600111222', 'but does not change them');
select tests.logout();

select tests.login_as('coach_a2');
select is((select count(*)::int from public.player_care where player_id = tests.id('kid_a1')), 0, 'another group''s coach does not see them');
select tests.logout();

select tests.login_as('admin_b');
select is((select count(*)::int from public.player_care), 0, 'nor another club');
select tests.logout();

-- ------------------------------------------------------------------ 3. documentos
select tests.login_as('guardian_a');
select lives_ok($$ insert into public.club_documents (club_id, owner, player_id, kind, title, file_path, expires_on, uploaded_by)
                   values (tests.id('club_a'), 'player', tests.id('kid_a1'), 'medical', 'Reconocimiento médico',
                           (select v from f where k = 'doc_kid'), date '2027-06-30', tests.id('guardian_a')) $$,
                'the family uploads their child''s medical check');
select throws_ok($$ insert into public.club_documents (club_id, owner, player_id, kind, title, file_path, uploaded_by)
                    values (tests.id('club_a'), 'player', tests.id('kid_a2'), 'license', 'X',
                            tests.id('club_a') || '/66666666-6666-4666-8666-666666666666.pdf', tests.id('guardian_a')) $$,
                 '42501', null, 'not for someone else''s child');
select throws_ok($$ insert into public.club_documents (club_id, owner, player_id, kind, title, file_path, uploaded_by)
                    values (tests.id('club_a'), 'player', tests.id('kid_a1'), 'background_check', 'X',
                            tests.id('club_a') || '/77777777-7777-4777-8777-777777777777.pdf', tests.id('guardian_a')) $$,
                 '23514', null, 'a player document is never a background check');
select throws_ok($$ insert into public.club_documents (club_id, owner, player_id, kind, title, file_path, uploaded_by)
                    values (tests.id('club_a'), 'player', tests.id('kid_a1'), 'medical', 'X',
                            tests.id('club_b') || '/88888888-8888-4888-8888-888888888888.pdf', tests.id('guardian_a')) $$,
                 '23514', null, 'the file lives in the club''s own folder');
select tests.logout();

select tests.login_as('coach_a');
select is((select count(*)::int from public.club_documents where player_id = tests.id('kid_a1')), 1, 'the coach sees the player''s documents');
select lives_ok($$ insert into public.club_documents (club_id, owner, member_id, kind, title, file_path, issued_on, uploaded_by)
                   values (tests.id('club_a'), 'member', tests.id('m_coach_a'), 'background_check', 'Certificado negativo',
                           (select v from f where k = 'doc_cert'), current_date - 30, tests.id('coach_a')) $$,
                'a coach uploads their own background check');
select throws_ok($$ insert into public.club_documents (club_id, owner, member_id, kind, title, file_path, uploaded_by)
                    values (tests.id('club_a'), 'member', tests.id('m_coach_a2'), 'background_check', 'X',
                            tests.id('club_a') || '/99999999-9999-4999-8999-999999999999.pdf', tests.id('coach_a')) $$,
                 '42501', null, 'not someone else''s');
select tests.logout();

select tests.login_as('coach_a2');
select is((select count(*)::int from public.club_documents where owner = 'member'), 0, 'coaches do not see each other''s certificates');
select tests.logout();

select tests.login_as('admin_a');
select is((select count(*)::int from public.club_documents where owner = 'member'), 1, 'the board sees every certificate');
select lives_ok($$ insert into public.club_documents (club_id, owner, kind, title, file_path, uploaded_by)
                   values (tests.id('club_a'), 'club', 'protocol', 'Protocolo de protección', (select v from f where k = 'doc_prot'), tests.id('admin_a')) $$,
                'the board uploads the club''s protection protocol');
select lives_ok($$ insert into public.club_documents (club_id, owner, kind, title, file_path, uploaded_by)
                   values (tests.id('club_a'), 'expense', 'invoice', 'Factura balones', (select v from f where k = 'doc_inv'), tests.id('admin_a')) $$,
                'and an invoice');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*)::int from public.club_documents where owner = 'club'), 1, 'every member reads the protocol');
select is((select count(*)::int from public.club_documents where owner = 'expense'), 0, 'families never see invoices');
select tests.logout();

-- storage follows the document
insert into storage.objects (bucket_id, name, owner)
select 'club-files', v, tests.id('guardian_a') from f where k in ('doc_kid', 'doc_cert', 'doc_prot');
select tests.login_as('coach_a2');
select is((select count(*)::int from storage.objects where bucket_id = 'club-files'), 1, 'a file is readable exactly when its document is (only the protocol here)');
select tests.logout();
select tests.login_as('guardian_a');
select is((select count(*)::int from storage.objects where name = (select v from f where k = 'doc_cert')), 0,
          'once a document points to it, uploading the file gives no access');
select tests.logout();
insert into storage.objects (bucket_id, name, owner)
values ('club-files', tests.id('club_a') || '/cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd.pdf', tests.id('guardian_a'));
select tests.login_as('guardian_a');
select is((select count(*)::int from storage.objects where name like '%cdcdcdcd%'), 1, 'the uploader sees a file of theirs that has no document yet');
delete from storage.objects where name like '%cdcdcdcd%';
select tests.logout();
select is((select count(*)::int from storage.objects where name like '%cdcdcdcd%'), 0, 'but the uploader can delete it (a refused upload is rolled back)');
select tests.login_as('guardian_a');
select lives_ok($$ insert into public.club_documents (club_id, owner, player_id, kind, title, file_path, uploaded_by)
                   values (tests.id('club_a'), 'player', tests.id('kid_a1'), 'id_card', 'DNI',
                           tests.id('club_a') || '/efefefef-efef-4fef-8fef-efefefefefef.pdf', tests.id('guardian_a')) $$, 'the family uploads the DNI');
select tests.logout();
select tests.login_as('coach_a');
select is((select count(*)::int from public.club_documents where kind = 'id_card'), 0, 'coaches never see a minor''s ID card');
select tests.logout();
select tests.login_as('admin_b');
select is((select count(*)::int from storage.objects where bucket_id = 'club-files'), 0, 'another club reads none');
select throws_ok($$ insert into storage.objects (bucket_id, name, owner)
                    values ('club-files', (select v from f where k = 'doc_kid') || 'x', tests.id('admin_b')) $$,
                 '42501', null, 'and cannot upload into it');
select tests.logout();

-- ------------------------------------------------------------------ 4. retirar el consentimiento de salud
select tests.login_as('guardian_a');
update public.consents set revoked_at = now() where player_id = tests.id('kid_a1') and kind = 'health';
select tests.logout();
select tests.login_as('admin_a');
select is((select coalesce(allergies, '—') || ' · ' || emergency_name from public.player_care where player_id = tests.id('kid_a1')),
          '— · Pedro Pérez', 'withdrawing the health consent erases the health data, not the emergency contact');
select is((select count(*)::int from public.club_documents where player_id = tests.id('kid_a1') and kind = 'medical'), 0,
          'and the medical checks');
select throws_ok($$ insert into public.club_documents (club_id, owner, player_id, kind, title, file_path, uploaded_by)
                    values (tests.id('club_a'), 'player', tests.id('kid_a1'), 'medical', 'X',
                            tests.id('club_a') || '/abababab-abab-4bab-8bab-abababababab.pdf', tests.id('admin_a')) $$,
                 '23514', null, 'a medical check needs the health consent');
select tests.logout();

-- ------------------------------------------------------------------ 5. protección de menores
select tests.login_as('admin_a');
select throws_ok($$ update public.clubs set protection_delegate = tests.id('m_guardian_a') where id = tests.id('club_a') $$,
                 '22023', null, 'the delegate is staff, never a family');
select tests.logout();

-- Before there is a delegate, requests go to the board.
select tests.login_as('player_a');
select lives_ok($$ insert into public.protection_requests (club_id, message) values (tests.id('club_a'), 'Necesito hablar con alguien del club, por favor.') $$,
                'any member asks for help');
select tests.logout();
select tests.login_as('admin_a');
select is((select count(*)::int from public.protection_requests), 1, 'without a delegate the board handles it');
select lives_ok($$ update public.clubs set protection_delegate = tests.id('m_coach_a2'), protection_email = 'proteccion@club.test'
                   where id = tests.id('club_a') $$, 'the board names a delegate');
select is((select count(*)::int from public.protection_requests), 1, 'the board keeps what was sent to it');
select tests.logout();

select tests.login_as('player_a');
insert into public.protection_requests (club_id, message) values (tests.id('club_a'), 'Ahora se lo cuento al delegado del club.');
select tests.logout();

select tests.login_as('coach_a2');
select is((select message from public.protection_requests), 'Ahora se lo cuento al delegado del club.', 'the delegate reads only what was sent to them');
select lives_ok($$ update public.protection_requests set status = 'in_progress' where club_id = tests.id('club_a') $$, 'and moves it on');
select is((select full_name from public.protection_request_author((select id from public.protection_requests))), 'Player A',
          'and knows who sent it');
select lives_ok($$ insert into public.protection_notes (club_id, request_id, body)
                   select club_id, id, 'Llamada a la familia.' from public.protection_requests $$, 'and keeps private notes');
select tests.logout();

select tests.login_as('admin_a');
select is((select count(*)::int from public.protection_requests where handler is not null), 0, 'the board never reads what went to the delegate');
update public.clubs set protection_delegate = tests.id('m_admin_a') where id = tests.id('club_a');
select is((select count(*)::int from public.protection_requests where handler is not null), 0, 'not even by naming itself delegate');
select is((select count(*)::int from public.protection_notes), 0, 'nor the notes');
update public.clubs set protection_delegate = tests.id('m_coach_a2') where id = tests.id('club_a');
select tests.logout();

select tests.login_as('player_a');
select is((select string_agg(status, ',' order by created_at) from public.protection_requests), 'open,in_progress', 'whoever asked sees how it goes');
select is((select count(*)::int from public.protection_notes), 0, 'but never the notes');
select is((select count(*)::int from public.protection_request_author((select id from public.protection_requests order by created_at desc limit 1))), 0,
          'nor the handler-only views');
select is((select delegate_name || ' · ' || email from public.protection_contact(tests.id('club_a'))), 'Coach A2 · proteccion@club.test',
          'and sees who to ask');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*)::int from public.protection_requests), 0, 'other members never see someone else''s request');
select tests.logout();

select is((select count(*)::int from public.protection_handler_emails((select id from public.protection_requests where handler is not null))), 1,
          'the e-mail goes to the request''s handler only');
select tests.login_as('admin_a');
select throws_ok($$ select * from public.protection_handler_emails((select id from public.protection_requests limit 1)) $$, '42501', null, 'and only the server can ask who that is');
select tests.logout();

-- ------------------------------------------------------------------ 6. gastos
select tests.login_as('admin_a');
select lives_ok($$ insert into public.expenses (club_id, spent_on, category, concept, amount_cents, subsidy_line, document_id)
                   values (tests.id('club_a'), current_date, 'equipment', 'Balones', 12000, 'Cabildo base 2026/27',
                           (select id from public.club_documents where kind = 'invoice')) $$,
                'the board records an expense with its invoice');
select tests.logout();
select tests.login_as('coach_a');
select is((select count(*)::int from public.expenses), 0, 'coaches do not see the accounts');
select throws_ok($$ select public.season_report(tests.id('club_a'), current_date - 30, current_date) $$, '42501', null, 'nor the season report');
select tests.logout();

-- ------------------------------------------------------------------ 7. memoria
select tests.login_as('admin_a');
select is((public.season_report(tests.id('club_a'), current_date - 365, current_date) -> 'players' ->> 'female')::int, 1,
          'the report counts players by sex');
select is((public.season_report(tests.id('club_a'), current_date - 365, current_date) -> 'economy' ->> 'expenses_cents')::int, 12000,
          'and the expenses of the period');
select is((public.season_report(tests.id('club_a'), current_date - 365, current_date) -> 'economy' -> 'subsidy_lines' -> 0 ->> 'line'),
          'Cabildo base 2026/27', 'grouped by subsidy line');
select throws_ok($$ select public.season_report(tests.id('club_a'), current_date, current_date - 1) $$, '22023', null, 'a period runs forwards');
select tests.logout();

select * from finish();
rollback;

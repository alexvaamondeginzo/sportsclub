-- =====================================================================
-- Demo de la fase 3 (familias). Se ejecuta a mano DESPUÉS de
-- demo_clubs.sql y se puede repetir.
--
--   * Abre la inscripción online en todos los clubes demo, con una nota.
--   * Deja dos solicitudes nuevas en cada club (una en inglés), con
--     nombres inventados, para ver la bandeja de la directiva.
--   * Los carnets, el calendario y los avisos al móvil los crea cada
--     cuenta desde la app (no se pueden fabricar por SQL: van firmados o
--     ligados a un dispositivo).
-- =====================================================================

begin;

update public.clubs
   set registrations_open = true,
       registration_note = coalesce(registration_note,
         'Temporada 2026/27 (demo). Primera semana de prueba gratis. Después del alta te llegará el acceso a la app del club.')
 where slug like 'demo-%';

insert into public.registration_requests (club_id, first_name, last_name, birth_date, sex, municipality, group_id, applicant,
                                          contact_name, contact_email, contact_phone, relationship, consent_data,
                                          consent_image, consent_travel, consent_version, message, lang)
select c.id, x.first_name, x.last_name, x.birth_date, x.sex, x.municipality,
       (select g.id from public.groups g where g.club_id = c.id and g.active order by g.name limit 1),
       'guardian', x.contact_name, x.contact_email, x.contact_phone, x.relationship::public.guardian_relationship, true,
       x.image, x.travel, '2026-11-v1', x.message, x.lang
  from public.clubs c
 cross join (values
   ('Alba', 'Cabrera Demo', date '2016-02-14', 'female', 'Teguise', 'Rosa Cabrera', 'demo.alba@example.com', '600 000 101', 'mother',
    true, true, 'Viene de otro club, ya ha competido.', 'es'),
   ('Oliver', 'Smith Demo', date '2015-09-03', 'male', 'Yaiza', 'Emma Smith', 'demo.oliver@example.com', null, 'mother',
    true, false, 'We moved to Playa Blanca in September.', 'en')
 ) as x(first_name, last_name, birth_date, sex, municipality, contact_name, contact_email, contact_phone, relationship,
        image, travel, message, lang)
 where c.slug like 'demo-%'
   and not exists (select 1 from public.registration_requests r
                    where r.club_id = c.id and r.first_name = x.first_name and r.last_name = x.last_name);

select (select count(*) from public.clubs where slug like 'demo-%' and registrations_open) as clubes_abiertos,
       (select count(*) from public.registration_requests r join public.clubs c on c.id = r.club_id
         where c.slug like 'demo-%' and r.status = 'new') as solicitudes_nuevas;

commit;

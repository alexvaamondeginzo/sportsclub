-- =====================================================================
-- Demo clubs for the club websites (phase W2) · DEVELOPMENT ONLY
--
-- Three made-up clubs, one per sport family, so the public website can
-- be seen with real content: CD Atlántico (football, team sports),
-- Club Lucha Canaria Malpaís (lucha canaria) and Club Atletismo Jable
-- (athletics, endurance). Every name, address, phone and e-mail is
-- invented (example.com / 600 000 0xx). No people, players or money.
--
-- Run it against the development project only, and say so explicitly:
--   psql "$DEV_DB_URL" -c "set sportsclub.allow_demo = 'yes'" -f supabase/seed-demo.sql
-- or, in the Supabase SQL editor of the development project, add
--   set sportsclub.allow_demo = 'yes';
-- above the script. Running it twice changes nothing (clubs whose slug
-- already exists are skipped). To remove them (schedules first: they
-- hold the venues):
--   delete from public.training_schedules
--    where club_id in (select id from public.clubs where slug like 'demo-%');
--   delete from public.clubs where slug like 'demo-%';
-- =====================================================================

do $$
declare
  v_club  uuid;
  v_venue uuid;
  v_group uuid;
  v_today date := (now() at time zone 'Atlantic/Canary')::date;

  -- One record per club; arrays keep the script in one place.
  c record;
begin
  -- The guard lives in the same block as the inserts, so a client that
  -- carries on after errors still inserts nothing.
  if coalesce(current_setting('sportsclub.allow_demo', true), '') <> 'yes' then
    raise exception 'seed-demo: development only. Set sportsclub.allow_demo = ''yes'' first.';
  end if;

  for c in
    select * from (values
      ('demo-atlantico', 'CD Atlántico', 'Club Deportivo Atlántico (demo)', array['futbol'],
       '#0b5cad', '#f2c400', 'hola@atlantico.example.com', '600 000 001', 'Campo municipal, Calle del Muelle 1 (dirección de ejemplo)',
       'Fútbol base y federado', 'Fútbol para crecer juntos',
       'Escuela de fútbol desde los 4 años y equipos federados en todas las categorías.',
       'Somos un club de barrio con más de treinta años de historia. Creemos en el fútbol como escuela de valores: compañerismo, esfuerzo y respeto.' || E'\n\n' ||
       'Entrenamos de lunes a viernes por la tarde y competimos los fines de semana en la liga insular.',
       'A neighbourhood club with more than thirty years of history. Football as a school of values: teamwork, effort and respect.',
       1991::smallint, 'cd.atlantico.demo'),
      ('demo-malpais', 'Lucha Canaria Malpaís', 'Club de Lucha Canaria Malpaís (demo)', array['lucha-canaria'],
       '#8a1c1c', '#e8d5b0', 'terrero@malpais.example.com', '600 000 002', 'Terrero municipal, Plaza de la Era 3 (dirección de ejemplo)',
       'Terrero, tradición y escuela', 'Agarra, empuja y aprende',
       'Escuela de lucha canaria para niñas y niños desde los 6 años, y equipo senior en la liga regional.',
       'Mantenemos viva la lucha canaria en el terrero del pueblo. La escuela trabaja la técnica, las mañas y el respeto al contrario.' || E'\n\n' ||
       'Las luchadas del equipo senior son los sábados por la noche; la entrada es libre.',
       'We keep Canarian wrestling alive in the village ring: technique, skill and respect for your opponent.',
       1978::smallint, 'lucha.malpais.demo'),
      ('demo-jable', 'Atletismo Jable', 'Club Atletismo Jable (demo)', array['atletismo'],
       '#0f7a5c', '#ffb703', 'correr@jable.example.com', '600 000 003', 'Pista de atletismo, Avenida del Jable s/n (dirección de ejemplo)',
       'Pista, cross y montaña', 'Corre con nosotros',
       'Grupos de iniciación, entrenamiento de pista y salidas de trail para todas las edades.',
       'Del cross escolar a la media maratón: entrenamos en pista tres días a la semana y salimos al campo los domingos.' || E'\n\n' ||
       'Cada grupo tiene su entrenador titulado y un plan adaptado a su edad.',
       'From school cross-country to the half marathon: track three days a week and trail runs on Sundays.',
       2004::smallint, 'atletismo.jable.demo')
    ) as t(slug, name, legal, sports, primary_color, secondary_color, email, phone, address, tagline, hero_title, hero_subtitle, about, about_en, founded, instagram)
  loop
    if exists (select 1 from public.clubs where slug = c.slug) then
      raise notice 'seed-demo: % already exists, skipped', c.slug;
      continue;
    end if;

    insert into public.clubs (name, slug, sports, timezone, status)
    values (c.name, c.slug, c.sports, 'Atlantic/Canary', 'trial')
    returning id into v_club;

    insert into public.club_branding (club_id, display_name, legal_name, primary_color, secondary_color, contact_email, contact_phone, address)
    values (v_club, c.name, c.legal, c.primary_color, c.secondary_color, c.email, c.phone, c.address);

    insert into public.club_subscriptions (club_id, plan_key, status, trial_ends_at)
    values (v_club, 'base', 'trialing', now() + interval '30 days');

    -- The site row is created by the clubs_create_site trigger.
    update public.club_sites
       set published = true, english = true, trials_enabled = true,
           tagline = c.tagline, hero_title = c.hero_title, hero_subtitle = c.hero_subtitle,
           about = c.about, about_en = c.about_en, founded_year = c.founded, instagram = c.instagram
     where club_id = v_club;

    insert into public.venues (club_id, name, address)
    values (v_club, split_part(c.address, ',', 1), c.address)
    returning id into v_venue;

    -- School groups: one with free places, one nearly full, one with no limit.
    insert into public.groups (club_id, name, capacity, show_on_site)
    values (v_club, 'Iniciación (6–9 años)', 16, true) returning id into v_group;
    insert into public.training_schedules (club_id, group_id, venue_id, weekday, start_time, end_time, valid_from)
    values (v_club, v_group, v_venue, 1, '17:00', '18:00', v_today),
           (v_club, v_group, v_venue, 3, '17:00', '18:00', v_today);

    insert into public.groups (club_id, name, capacity, show_on_site)
    values (v_club, 'Infantil (10–13 años)', 1, true) returning id into v_group;
    insert into public.training_schedules (club_id, group_id, venue_id, weekday, start_time, end_time, valid_from)
    values (v_club, v_group, v_venue, 2, '18:00', '19:30', v_today),
           (v_club, v_group, v_venue, 4, '18:00', '19:30', v_today);

    insert into public.groups (club_id, name, show_on_site)
    values (v_club, 'Adultos', true) returning id into v_group;
    insert into public.training_schedules (club_id, group_id, venue_id, weekday, start_time, end_time, valid_from)
    values (v_club, v_group, v_venue, 5, '19:30', '21:00', v_today);

    -- An open tournament for the countdown on the home page.
    insert into public.tournaments (club_id, name, format, status, starts_on, ends_on, description)
    values (v_club, 'Torneo de Navidad', 'league', 'registration', v_today + 24, v_today + 25,
            'Torneo abierto de fin de año (ejemplo).');

    insert into public.site_posts (club_id, slug, title, excerpt, body, title_en, body_en, published_at) values
      (v_club, 'arranca-la-temporada', 'Arranca la temporada',
       'Horarios nuevos, grupos por edades y plazas libres en la escuela.',
       'Volvemos a los entrenamientos con grupos por edades y entrenadores titulados.' || E'\n\n' ||
       'Si quieres probar, pide tu entrenamiento gratis desde la página de la escuela.',
       'The season starts', 'Training is back, with groups by age and qualified coaches.',
       now() - interval '9 days'),
      (v_club, 'jornada-de-puertas-abiertas', 'Jornada de puertas abiertas',
       'Ven con tu familia a conocer el club el próximo sábado.',
       'Habrá actividades para todas las edades y podrás hablar con los entrenadores.' || E'\n\n' ||
       'No hace falta inscribirse.',
       null, null,
       now() - interval '3 days'),
      (v_club, 'borrador-cronica', 'Crónica pendiente (borrador)', null,
       'Este borrador solo lo ve el club.', null, null, null);

    insert into public.sponsors (club_id, name, url, tier) values
      (v_club, 'Panadería La Espiga (ejemplo)', 'https://example.com', 'main'),
      (v_club, 'Talleres Volcán (ejemplo)', null, 'gold'),
      (v_club, 'Farmacia del Puerto (ejemplo)', null, 'partner');

    raise notice 'seed-demo: % created (/club/%)', c.slug, c.slug;
  end loop;
end;
$$;

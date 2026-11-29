-- =====================================================================
-- Institución de demostración (fase 2): «Cabildo de Lanzarote (demo)».
--
--   * No es una migración: se ejecuta a mano DESPUÉS de demo_clubs.sql y
--     se puede repetir (lo que ya existe no se duplica).
--   * avlab.main@gmail.com entra como administración de la institución.
--   * Vincula los 12 clubes demo (como si cada directiva lo hubiera
--     autorizado), crea tres instalaciones con sus franjas semanales,
--     seis centros educativos inventados y una edición de los Juegos
--     Escolares con equipos, partidos jugados y por jugar.
--   * Todo lo inventado lleva «Demo» o «(demo)» en el nombre.
-- =====================================================================

begin;

create or replace function pg_temp.demo_cabildo()
returns text
language plpgsql as $$
declare
  v_inst    uuid;
  v_main    uuid := (select id from auth.users where lower(email) = 'avlab.main@gmail.com' limit 1);
  v_fac     uuid;
  v_sp      uuid;
  v_edition uuid;
  v_comp    uuid;
  v_teams   uuid[];
  v_t       uuid;
  r         record;
  i int; j int; k int;
  v_day     date;
  v_out     text := '';
  v_entrant text;
begin
  select id into v_inst from public.institutions where slug = 'cabildo-demo';
  if v_inst is null then
    insert into public.institutions (name, slug, kind, subsidy_keyword)
    values ('Cabildo de Lanzarote (demo)', 'cabildo-demo', 'island_council', 'Cabildo')
    returning id into v_inst;
    v_out := v_out || 'institución creada; ';
  end if;

  if v_main is not null then
    insert into public.institution_members (institution_id, user_id, role) values (v_inst, v_main, 'admin')
    on conflict (institution_id, user_id) do update set role = 'admin';
    v_out := v_out || 'avlab.main administra; ';
  else
    v_out := v_out || 'avlab.main (falta la cuenta); ';
  end if;

  -- The demo clubs share their figures with the institution.
  insert into public.club_institution_links (club_id, institution_id, linked_by)
  select c.id, v_inst, v_main from public.clubs c where c.slug like 'demo-%'
  on conflict do nothing;

  -- ------------------------------------------------------------ facilities
  if not exists (select 1 from public.facilities where institution_id = v_inst) then
    -- Pabellón: team and indoor sports.
    insert into public.facilities (institution_id, name, address, municipality, opens_at, closes_at)
    values (v_inst, 'Pabellón Insular Demo', 'Avenida del Deporte, 10', 'Arrecife', '08:00', '23:00') returning id into v_fac;
    insert into public.facility_spaces (institution_id, facility_id, name, sort)
    values (v_inst, v_fac, 'Pista central', 1), (v_inst, v_fac, 'Pista 2', 2), (v_inst, v_fac, 'Pista 3', 3);

    -- Ciudad deportiva: field, track and pool.
    insert into public.facilities (institution_id, name, address, municipality, opens_at, closes_at)
    values (v_inst, 'Ciudad Deportiva Demo', 'Calle del Estadio, s/n', 'Arrecife', '07:00', '22:00') returning id into v_fac;
    insert into public.facility_spaces (institution_id, facility_id, name, sort)
    values (v_inst, v_fac, 'Campo de hierba', 1), (v_inst, v_fac, 'Pista de atletismo', 2), (v_inst, v_fac, 'Piscina', 3);

    -- Rackets in the south.
    insert into public.facilities (institution_id, name, address, municipality, opens_at, closes_at)
    values (v_inst, 'Pistas de raqueta de Tías (demo)', 'Calle Lomo, 4', 'Tías', '09:00', '22:00') returning id into v_fac;
    insert into public.facility_spaces (institution_id, facility_id, name, sort)
    values (v_inst, v_fac, 'Tenis 1', 1), (v_inst, v_fac, 'Pádel 1', 2);

    -- Weekly slots: (club, facility, space, weekday, from, to).
    for r in
      select * from (values
        ('demo-baloncesto',  'Pabellón Insular Demo', 'Pista central', 1, '17:00', '19:00'),
        ('demo-baloncesto',  'Pabellón Insular Demo', 'Pista central', 3, '17:00', '19:00'),
        ('demo-voleibol',    'Pabellón Insular Demo', 'Pista central', 2, '17:00', '19:00'),
        ('demo-voleibol',    'Pabellón Insular Demo', 'Pista central', 4, '17:00', '19:00'),
        ('demo-futbol-sala', 'Pabellón Insular Demo', 'Pista central', 1, '19:00', '21:00'),
        ('demo-futbol-sala', 'Pabellón Insular Demo', 'Pista central', 3, '19:00', '21:00'),
        ('demo-badminton',   'Pabellón Insular Demo', 'Pista 2',       2, '18:00', '20:00'),
        ('demo-badminton',   'Pabellón Insular Demo', 'Pista 2',       4, '18:00', '20:00'),
        ('demo-gimnasia',    'Pabellón Insular Demo', 'Pista 3',       1, '16:00', '18:00'),
        ('demo-gimnasia',    'Pabellón Insular Demo', 'Pista 3',       3, '16:00', '18:00'),
        ('demo-gimnasia',    'Pabellón Insular Demo', 'Pista 3',       5, '16:00', '18:00'),
        ('demo-futbol',      'Ciudad Deportiva Demo', 'Campo de hierba', 2, '18:00', '20:00'),
        ('demo-futbol',      'Ciudad Deportiva Demo', 'Campo de hierba', 4, '18:00', '20:00'),
        ('demo-rugby',       'Ciudad Deportiva Demo', 'Campo de hierba', 1, '19:00', '21:00'),
        ('demo-rugby',       'Ciudad Deportiva Demo', 'Campo de hierba', 3, '19:00', '21:00'),
        ('demo-atletismo',   'Ciudad Deportiva Demo', 'Pista de atletismo', 1, '17:00', '19:00'),
        ('demo-atletismo',   'Ciudad Deportiva Demo', 'Pista de atletismo', 3, '17:00', '19:00'),
        ('demo-atletismo',   'Ciudad Deportiva Demo', 'Pista de atletismo', 5, '17:00', '19:00'),
        ('demo-natacion',    'Ciudad Deportiva Demo', 'Piscina', 1, '16:00', '18:00'),
        ('demo-natacion',    'Ciudad Deportiva Demo', 'Piscina', 2, '16:00', '18:00'),
        ('demo-natacion',    'Ciudad Deportiva Demo', 'Piscina', 4, '16:00', '18:00'),
        ('demo-tenis',       'Pistas de raqueta de Tías (demo)', 'Tenis 1', 2, '17:00', '19:00'),
        ('demo-tenis',       'Pistas de raqueta de Tías (demo)', 'Tenis 1', 4, '17:00', '19:00'),
        ('demo-padel',       'Pistas de raqueta de Tías (demo)', 'Pádel 1', 1, '18:00', '20:00'),
        ('demo-padel',       'Pistas de raqueta de Tías (demo)', 'Pádel 1', 3, '18:00', '20:00')
      ) as x(club, facility, space, weekday, starts, ends)
    loop
      insert into public.facility_slots (institution_id, space_id, assigned_club, weekday, starts_at, ends_at, valid_from)
      select v_inst, sp.id, c.id, r.weekday, r.starts::time, r.ends::time, date '2026-09-01'
        from public.facility_spaces sp
        join public.facilities f on f.id = sp.facility_id and f.institution_id = v_inst and f.name = r.facility
        join public.clubs c on c.slug = r.club
       where sp.name = r.space;
    end loop;
    -- Named uses: maintenance and the school games on Saturday mornings.
    insert into public.facility_slots (institution_id, space_id, label, weekday, starts_at, ends_at, valid_from)
    select v_inst, sp.id, x.label, 6, x.starts::time, x.ends::time, date '2026-09-01'
      from public.facility_spaces sp
      join public.facilities f on f.id = sp.facility_id and f.name = 'Pabellón Insular Demo' and f.institution_id = v_inst
      cross join (values ('Mantenimiento', '08:00', '10:00'), ('Juegos Escolares', '10:00', '14:00')) as x(label, starts, ends)
     where sp.name = 'Pista central';
    v_out := v_out || 'instalaciones y franjas; ';
  end if;

  -- ------------------------------------------------------------ schools
  insert into public.schools (institution_id, name, municipality, kind)
  values (v_inst, 'CEIP Demo Arrecife', 'Arrecife', 'public'),
         (v_inst, 'CEIP Demo Teguise', 'Teguise', 'public'),
         (v_inst, 'CEIP Demo Tías', 'Tías', 'public'),
         (v_inst, 'CEO Demo Haría', 'Haría', 'public'),
         (v_inst, 'IES Demo San Bartolomé', 'San Bartolomé', 'public'),
         (v_inst, 'Colegio Demo Yaiza', 'Yaiza', 'charter')
  on conflict (institution_id, name) do nothing;

  -- ------------------------------------------------------------ school games
  select id into v_edition from public.school_editions where institution_id = v_inst and name = 'Juegos Escolares 2026/27 (demo)';
  if v_edition is null then
    insert into public.school_editions (institution_id, name, starts_on, ends_on, registration_closes_on, status, notes)
    values (v_inst, 'Juegos Escolares 2026/27 (demo)', date '2026-10-03', date '2027-05-29', date '2026-12-15', 'open',
            'Partidos los sábados por la mañana en el Pabellón Insular. Cada centro trae su equipación y un adulto responsable.')
    returning id into v_edition;

    -- (sport, category, gender, teams: school names or «club:<slug>»)
    for r in
      select * from (values
        ('futbol_sala', 'alevin',   'mixed',  array['CEIP Demo Arrecife', 'CEIP Demo Teguise', 'CEIP Demo Tías', 'CEO Demo Haría', 'club:demo-futbol-sala']),
        ('baloncesto',  'infantil', 'female', array['IES Demo San Bartolomé', 'Colegio Demo Yaiza', 'club:demo-baloncesto', 'CEIP Demo Arrecife']),
        ('voleibol',    'infantil', 'mixed',  array['IES Demo San Bartolomé', 'Colegio Demo Yaiza', 'club:demo-voleibol'])
      ) as x(sport, category, gender, entrants)
    loop
      insert into public.school_competitions (institution_id, edition_id, sport, category, gender)
      values (v_inst, v_edition, r.sport, r.category, r.gender) returning id into v_comp;
      v_teams := '{}';
      k := 0;
      foreach v_entrant in array r.entrants loop
        k := k + 1;
        if v_entrant like 'club:%' then
          insert into public.school_teams (institution_id, competition_id, entrant_club, name, female_count, male_count, status)
          select v_inst, v_comp, c.id, coalesce(b.display_name, c.name), 3 + k % 4, case when r.gender = 'female' then 0 else 4 + k % 3 end, 'accepted'
            from public.clubs c left join public.club_branding b on b.club_id = c.id where c.slug = substr(v_entrant, 6)
          returning id into v_t;
        else
          insert into public.school_teams (institution_id, competition_id, school_id, name, female_count, male_count, status)
          select v_inst, v_comp, s.id, s.name, 4 + k % 3, case when r.gender = 'female' then 0 else 3 + k % 4 end, 'accepted'
            from public.schools s where s.institution_id = v_inst and s.name = v_entrant
          returning id into v_t;
        end if;
        v_teams := v_teams || v_t;
      end loop;
      -- A late entry still waiting for the institution.
      if r.sport = 'futbol_sala' then
        insert into public.school_teams (institution_id, competition_id, school_id, name, female_count, male_count, status)
        select v_inst, v_comp, s.id, 'CEIP Demo Tías B', 5, 4, 'pending' from public.schools s where s.institution_id = v_inst and s.name = 'CEIP Demo Tías';
      end if;

      -- Everyone plays everyone, a round every other Saturday from 17 October.
      k := 0;
      for i in 1 .. array_length(v_teams, 1) - 1 loop
        for j in i + 1 .. array_length(v_teams, 1) loop
          k := k + 1;
          v_day := date '2026-10-17' + 14 * ((k - 1) / 2);
          insert into public.school_matches (institution_id, competition_id, round, starts_at, space_id, home_team, away_team,
                                             home_score, away_score, status)
          select v_inst, v_comp, 1 + (k - 1) / 2,
                 (v_day + (case when k % 2 = 1 then time '10:00' else time '11:30' end)) at time zone 'Atlantic/Canary',
                 sp.id, v_teams[i], v_teams[j],
                 case when v_day < current_date then (case r.sport when 'baloncesto' then 30 + (i * 7 + j * 3) % 25
                                                                   when 'voleibol' then (array[3, 2, 3, 1])[1 + (i + j) % 4]
                                                                   else (i * 3 + j) % 6 end) end,
                 case when v_day < current_date then (case r.sport when 'baloncesto' then 28 + (i * 5 + j * 11) % 25
                                                                   when 'voleibol' then (array[1, 3, 0, 3])[1 + (i + j) % 4]
                                                                   else (i + j * 2) % 5 end) end,
                 case when v_day < current_date then 'played' else 'scheduled' end
            from public.facility_spaces sp
            join public.facilities f on f.id = sp.facility_id and f.name = 'Pabellón Insular Demo' and f.institution_id = v_inst
           where sp.name = case when r.sport = 'futbol_sala' then 'Pista central' when r.sport = 'baloncesto' then 'Pista 2' else 'Pista 3' end;
        end loop;
      end loop;
    end loop;
    v_out := v_out || 'juegos escolares; ';
  end if;

  return 'cabildo-demo: ' || v_out
      || (select count(*) from public.club_institution_links where institution_id = v_inst) || ' clubes vinculados';
end;
$$;

-- Fase 4: la lucha canaria (club demo, terrero y su competición escolar).
-- Va aparte para poder añadirla a una demo del Cabildo ya cargada.
create or replace function pg_temp.demo_cabildo_lucha()
returns text
language plpgsql as $$
declare
  v_inst    uuid := (select id from public.institutions where slug = 'cabildo-demo');
  v_main    uuid := (select id from auth.users where lower(email) = 'avlab.main@gmail.com' limit 1);
  v_club    uuid := (select id from public.clubs where slug = 'demo-lucha-canaria');
  v_fac     uuid;
  v_sp      uuid;
  v_edition uuid;
  v_comp    uuid;
  v_teams   uuid[] := '{}';
  v_t       uuid;
  v_entrant text;
  v_day     date;
  i int; j int; k int := 0;
begin
  if v_inst is null or v_club is null then return 'lucha: falta el Cabildo o el club demo'; end if;

  insert into public.club_institution_links (club_id, institution_id, linked_by) values (v_club, v_inst, v_main)
  on conflict do nothing;

  -- The terrero, inside the Ciudad Deportiva, with the club's two evenings.
  select id into v_fac from public.facilities where institution_id = v_inst and name = 'Ciudad Deportiva Demo';
  if v_fac is not null and not exists (select 1 from public.facility_spaces where facility_id = v_fac and name = 'Terrero de lucha') then
    insert into public.facility_spaces (institution_id, facility_id, name, sort) values (v_inst, v_fac, 'Terrero de lucha', 4)
    returning id into v_sp;
    insert into public.facility_slots (institution_id, space_id, assigned_club, weekday, starts_at, ends_at, valid_from)
    values (v_inst, v_sp, v_club, 2, '19:00', '21:00', date '2026-09-01'),
           (v_inst, v_sp, v_club, 4, '19:00', '21:00', date '2026-09-01');
  end if;
  select sp.id into v_sp from public.facility_spaces sp where sp.facility_id = v_fac and sp.name = 'Terrero de lucha';

  -- Alevín school competition: three schools and the club, everyone against everyone.
  select id into v_edition from public.school_editions where institution_id = v_inst and name = 'Juegos Escolares 2026/27 (demo)';
  if v_edition is not null and not exists (select 1 from public.school_competitions where edition_id = v_edition and sport = 'lucha_canaria') then
    insert into public.school_competitions (institution_id, edition_id, sport, category, gender)
    values (v_inst, v_edition, 'lucha_canaria', 'alevin', 'mixed') returning id into v_comp;
    foreach v_entrant in array array['CEIP Demo Teguise', 'CEO Demo Haría', 'CEIP Demo Tías', 'club:demo-lucha-canaria'] loop
      k := k + 1;
      if v_entrant like 'club:%' then
        insert into public.school_teams (institution_id, competition_id, entrant_club, name, female_count, male_count, status)
        select v_inst, v_comp, c.id, coalesce(b.display_name, c.name), 3, 5, 'accepted'
          from public.clubs c left join public.club_branding b on b.club_id = c.id where c.id = v_club
        returning id into v_t;
      else
        insert into public.school_teams (institution_id, competition_id, school_id, name, female_count, male_count, status)
        select v_inst, v_comp, s.id, s.name, 2 + k % 3, 6 - k % 3, 'accepted'
          from public.schools s where s.institution_id = v_inst and s.name = v_entrant
        returning id into v_t;
      end if;
      v_teams := v_teams || v_t;
    end loop;
    -- Teams of 8 luchadores: the winner leaves the other team with nobody standing (8-5, 8-7…).
    k := 0;
    for i in 1 .. array_length(v_teams, 1) - 1 loop
      for j in i + 1 .. array_length(v_teams, 1) loop
        k := k + 1;
        v_day := date '2026-10-24' + 14 * ((k - 1) / 2);
        insert into public.school_matches (institution_id, competition_id, round, starts_at, space_id, home_team, away_team,
                                           home_score, away_score, status)
        values (v_inst, v_comp, 1 + (k - 1) / 2,
                (v_day + (case when k % 2 = 1 then time '10:00' else time '11:30' end)) at time zone 'Atlantic/Canary',
                v_sp, v_teams[i], v_teams[j],
                case when v_day < current_date then (array[8, 6, 8, 5, 8, 7])[k] end,
                case when v_day < current_date then (array[5, 8, 7, 8, 4, 8])[k] end,
                case when v_day < current_date then 'played' else 'scheduled' end);
      end loop;
    end loop;
  end if;
  return 'lucha canaria: club vinculado, terrero y competición escolar';
end;
$$;

select pg_temp.demo_cabildo() as resultado;
select pg_temp.demo_cabildo_lucha() as resultado;

commit;

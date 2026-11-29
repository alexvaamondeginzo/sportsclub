-- =====================================================================
-- Clubes de demostración: uno por deporte, con datos de ejemplo
-- completos y tres cuentas por club (directiva, entrenador, jugador).
--
--   * No es una migración: se ejecuta a mano (SQL Editor de Supabase o
--     psql) y se puede repetir. Un club que ya existe no se toca; solo se
--     vuelven a enlazar las cuentas.
--   * Las cuentas NO se crean aquí (ni sus contraseñas). Se crean en
--     Supabase → Authentication → Add user con estos correos:
--         avlab.main+<deporte>directiva@gmail.com   → Administrador
--         avlab.main+<deporte>entrenador@gmail.com  → Entrenador
--         avlab.main+<deporte>jugador@gmail.com     → Jugador (y familiar
--                                                     de su hermana pequeña)
--     con <deporte> = futbol, futbolsala, baloncesto, voleibol, rugby,
--     badminton, padel, tenis, atletismo, gimnasia, natacion, luchacanaria.
--     avlab.main@gmail.com entra también como administrador de todos.
--     Si una cuenta aún no existe, se salta; al repetir el script se enlaza.
--   * Todo lo inventado lleva «Demo» en el nombre del club.
-- =====================================================================

begin;

create or replace function pg_temp.uid(p_email text) returns uuid
language sql stable as $$ select id from auth.users where lower(email) = lower(p_email) limit 1 $$;

-- A date of birth that falls inside a category (age at the end of this year).
create or replace function pg_temp.born(p_min int, p_max int, p_n int) returns date
language sql immutable as $$
  select make_date(2026 - (p_min + (p_n % (coalesce(p_max, p_min + 10) - p_min + 1))), 1 + (p_n * 5) % 12, 1 + (p_n * 7) % 27)
$$;

-- Builds one demo club with everything in it. Returns false if it already existed.
create or replace function pg_temp.build_club(p_sport text, p_key text, p_name text)
returns boolean
language plpgsql as $$
declare
  v_slug   text := 'demo-' || replace(p_sport, '_', '-');
  v_club   uuid;
  v_tz     text := 'Europe/Madrid';
  v_family text;
  v_season uuid;
  v_venue  uuid;
  v_court  uuid[] := '{}';
  v_cat    uuid[];
  v_catmin int[];
  v_catmax int[];
  v_lvl    uuid[] := '{}';
  v_group  uuid[] := '{}';
  v_sched  uuid;
  v_pl     uuid;
  v_pls    uuid[] := '{}';
  v_plg    int[] := '{}';
  v_fee_m  uuid; v_fee_j uuid; v_fee_l uuid;
  v_amount int;
  v_charge uuid;
  v_game   uuid;
  v_meet   uuid;
  v_t      uuid;
  v_e      uuid[];
  v_ann    uuid;
  r        record;
  i int; j int; k int; g int;
  v_firsts text[] := array['Lucía','Hugo','Martina','Mateo','Sofía','Leo','Valeria','Daniel','Paula','Álvaro','Carla','Pablo','Noa','Marco','Irene','Adrián','Vega','Iker','Alba','Bruno','Nora','Gael','Lola','Enzo'];
  v_lasts  text[] := array['García','Fernández','López','Martínez','Sánchez','Pérez','Gómez','Ruiz','Díaz','Moreno','Álvarez','Romero','Navarro','Torres','Domínguez','Vázquez','Ramos','Gil','Castro','Ortega','Rubio','Molina','Delgado','Suárez'];
  v_place  text; v_places text; v_unit text;
  v_opp    text[] := array['CD Ribera','UD Atlántico','CF Los Pinos','AD Mirador','Club Horizonte','SD Valle Verde','CD Puerto Alto','AD San Roque'];
  v_events text[];
  v_base   int[];
  v_step   int[];
  v_pool   int;
begin
  if exists (select 1 from public.clubs where slug = v_slug) then
    return false;
  end if;
  perform setseed(0.42);

  v_family := case when p_sport in ('futbol','futbol_sala','baloncesto','voleibol','rugby','lucha_canaria') then 'team'
                   when p_sport in ('badminton','padel','tenis') then 'racket' else 'individual' end;

  -- Club, as create_club leaves it (without the admin invitation).
  insert into public.clubs (name, slug, timezone, sport, status) values (p_name, v_slug, v_tz, p_sport, 'active') returning id into v_club;
  insert into public.club_branding (club_id, display_name) values (v_club, p_name);
  insert into public.club_subscriptions (club_id, plan_key, status) values (v_club, 'base', 'active');
  -- Only what each sport uses.
  update public.club_modules set enabled = false
   where club_id = v_club
     and ((v_family = 'team' and module_key in ('tournaments', 'bookings'))
       or (v_family = 'racket' and module_key = 'competitions')
       or (v_family = 'individual' and module_key in ('tournaments', 'bookings')));

  insert into public.seasons (club_id, name, starts_on, ends_on, is_current)
  values (v_club, 'Temporada 2026/27', date '2026-09-01', date '2027-06-30', true) returning id into v_season;

  insert into public.levels (club_id, name, sort) values (v_club, 'Iniciación', 1), (v_club, 'Intermedio', 2), (v_club, 'Avanzado', 3);
  select array_agg(id order by sort) into v_lvl from public.levels where club_id = v_club;

  -- Venue and its fields / courts / lanes.
  select case p_sport when 'futbol' then 'Campo Municipal Demo' when 'rugby' then 'Campo de Rugby Demo' when 'lucha_canaria' then 'Terrero Demo'
                      when 'natacion' then 'Piscina Municipal Demo' when 'atletismo' then 'Pistas de Atletismo Demo'
                      when 'gimnasia' then 'Gimnasio Demo' else 'Pabellón Demo' end into v_place;
  insert into public.venues (club_id, name, address) values (v_club, v_place, 'Avenida del Deporte, 1') returning id into v_venue;
  v_unit := case v_family when 'team' then (case when p_sport in ('futbol','rugby') then 'Campo' when 'lucha_canaria' = p_sport then 'Terrero' else 'Pista' end)
                          when 'racket' then 'Pista'
                          else (case p_sport when 'natacion' then 'Calle' when 'atletismo' then 'Pista' else 'Tapiz' end) end;
  for i in 1 .. (case v_family when 'racket' then 4 else 2 end) loop
    insert into public.courts (club_id, venue_id, name, sport) values (v_club, v_venue, v_unit || ' ' || i, p_sport) returning id into v_pl;
    v_court := v_court || v_pl;
  end loop;

  -- Two groups from the sport's own categories (filled by the sport trigger).
  select array_agg(id order by sort), array_agg(min_age order by sort), array_agg(max_age order by sort)
    into v_cat, v_catmin, v_catmax from public.categories where club_id = v_club;
  -- Team and racket: 3rd and 4th category (alevín/infantil…); individual: 2nd and 3rd.
  k := case v_family when 'individual' then 2 else 3 end;
  for g in 0 .. 1 loop
    insert into public.groups (club_id, name, category_id, season_id, capacity)
    values (v_club,
            (select name from public.categories where id = v_cat[k + g]) || case v_family when 'team' then ' A' else '' end,
            v_cat[k + g], v_season, 16)
    returning id into v_pl;
    v_group := v_group || v_pl;
    -- Two days a week.
    for i in 0 .. 1 loop
      insert into public.training_schedules (club_id, group_id, weekday, start_time, end_time, venue_id, court_id, valid_from)
      values (v_club, v_pl, 1 + g + 2 * i, (case g when 0 then time '17:30' else time '19:00' end),
              (case g when 0 then time '19:00' else time '20:30' end), v_venue, v_court[1 + g], date '2026-09-01');
    end loop;
  end loop;

  -- Players: 9 per group, and the demo player's little sister in the first.
  for g in 0 .. 1 loop
    for i in 1 .. 9 loop
      j := g * 9 + i;
      insert into public.players (club_id, first_name, last_name, birth_date, category_id, level_id, status, joined_on, contact_phone)
      values (v_club, v_firsts[j], v_lasts[j] || ' ' || v_lasts[25 - j],
              pg_temp.born(v_catmin[k + g], v_catmax[k + g], j), v_cat[k + g], v_lvl[1 + (j % 3)],
              (case when g = 0 and i = 9 then 'trial' else 'active' end)::public.player_status,
              date '2026-09-01' + (j % 10), '600 000 ' || lpad(j::text, 3, '0'))
      returning id into v_pl;
      insert into public.group_players (club_id, group_id, player_id, joined_on) values (v_club, v_group[g + 1], v_pl, date '2026-09-01');
      v_pls := v_pls || v_pl; v_plg := v_plg || (g + 1);
    end loop;
  end loop;
  -- The account «jugador» is player 10 (Daniel Ortega, older group); his sister Marta goes in the first group.
  update public.players set first_name = 'Daniel', last_name = 'Ortega Ruiz' where id = v_pls[10];
  insert into public.players (club_id, first_name, last_name, birth_date, category_id, level_id, status, joined_on)
  values (v_club, 'Marta', 'Ortega Ruiz', pg_temp.born(v_catmin[k], v_catmax[k], 3), v_cat[k], v_lvl[1], 'active', date '2026-09-01')
  returning id into v_pl;
  insert into public.group_players (club_id, group_id, player_id, joined_on) values (v_club, v_group[1], v_pl, date '2026-09-01');
  v_pls := v_pls || v_pl; v_plg := v_plg || 1;

  -- Sessions: from five weeks ago to two weeks ahead.
  insert into public.club_closures (club_id, starts_on, ends_on, reason)
  values (v_club, date '2026-12-22', date '2027-01-07', 'Vacaciones de Navidad');
  insert into public.training_sessions (club_id, group_id, schedule_id, starts_at, ends_at, venue_id, court_id, status)
  select s.club_id, s.group_id, s.id, (d.day + s.start_time) at time zone v_tz, (d.day + s.end_time) at time zone v_tz,
         s.venue_id, s.court_id,
         case when (d.day + s.end_time) at time zone v_tz < now() then 'completed' else 'scheduled' end::public.session_status
    from public.training_schedules s
   cross join lateral (select x::date as day from generate_series(current_date - 35, current_date + 14, interval '1 day') x) d
   where s.club_id = v_club and extract(isodow from d.day) = s.weekday
  on conflict (schedule_id, starts_at) do nothing;   -- the coming ones may exist already (created with the schedule)
  -- One session called off by rain/maintenance, one extra session.
  update public.training_sessions set status = 'cancelled', cancelled_reason = 'Instalación cerrada por mantenimiento'
   where id = (select id from public.training_sessions where club_id = v_club and starts_at < now() order by starts_at limit 1 offset 3);

  -- Attendance of past sessions; RSVPs of the coming ones.
  insert into public.attendance (club_id, session_id, player_id, status, recorded_at)
  select v_club, s.id, gp.player_id,
         (case when x < 0.80 then 'present' when x < 0.88 then 'late' when x < 0.95 then 'excused' else 'absent' end)::public.attendance_status,
         s.ends_at
    from public.training_sessions s
    join public.group_players gp on gp.group_id = s.group_id
   cross join lateral (select random() as x) rnd
   where s.club_id = v_club and s.status = 'completed';
  insert into public.session_rsvps (club_id, session_id, player_id, response, responded_at)
  select v_club, s.id, gp.player_id, (case when random() < 0.85 then 'yes' else 'no' end)::public.rsvp_response, now() - interval '1 day'
    from public.training_sessions s
    join public.group_players gp on gp.group_id = s.group_id
   where s.club_id = v_club and s.status = 'scheduled' and s.starts_at < now() + interval '4 days' and random() < 0.6;

  -- Fees: monthly fee, registration and licence; Sept and Oct paid, Nov partly.
  v_amount := case v_family when 'racket' then 4500 when 'individual' then 3800 else 3500 end;
  insert into public.fee_plans (club_id, name, kind, periodicity, amount_cents) values (v_club, 'Cuota mensual', 'membership_fee', 'monthly', v_amount) returning id into v_fee_m;
  insert into public.fee_plans (club_id, name, kind, periodicity, amount_cents) values (v_club, 'Matrícula de temporada', 'one_off', 'one_off', 2500) returning id into v_fee_j;
  insert into public.fee_plans (club_id, name, kind, periodicity, amount_cents) values (v_club, 'Licencia federativa', 'license', 'yearly', 4000) returning id into v_fee_l;
  update public.treasury_settings
     set legal_name = p_name,
         payment_instructions = 'Transferencia con el nombre del jugador en el concepto, o en efectivo en la oficina del club.',
         due_day = 10
   where club_id = v_club;
  for i in 1 .. array_length(v_pls, 1) loop
    -- Siblings get 10 % off the monthly fee.
    insert into public.player_fee_plans (club_id, player_id, fee_plan_id, custom_amount_cents, starts_on)
    values (v_club, v_pls[i], v_fee_m, case when i = array_length(v_pls, 1) then (v_amount * 9 / 10) end, date '2026-09-01');
    -- Registration (September) and licence (October).
    insert into public.charges (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on)
    values (v_club, v_pls[i], v_fee_j, date '2026-09-01', 'one_off', 'Matrícula de temporada 2026/27', 2500, date '2026-09-15') returning id into v_charge;
    insert into public.payments (club_id, charge_id, amount_cents, paid_on, method) values (v_club, v_charge, 2500, date '2026-09-10', 'bank_transfer');
    insert into public.charges (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on)
    values (v_club, v_pls[i], v_fee_l, date '2026-10-01', 'license', 'Licencia federativa 2026/27', 4000, date '2026-10-15') returning id into v_charge;
    if i % 7 <> 0 then
      insert into public.payments (club_id, charge_id, amount_cents, paid_on, method) values (v_club, v_charge, 4000, date '2026-10-12', 'bank_transfer');
    end if;
    for j in 0 .. 2 loop
      insert into public.charges (club_id, player_id, fee_plan_id, period, kind, description, amount_cents, due_on)
      values (v_club, v_pls[i], v_fee_m, make_date(2026, 9 + j, 1), 'membership_fee',
              'Cuota de ' || (array['septiembre','octubre','noviembre'])[j + 1],
              case when i = array_length(v_pls, 1) then v_amount * 9 / 10 else v_amount end, make_date(2026, 9 + j, 10))
      returning id into v_charge;
      -- November: the demo player (and a few others) still owe it; one paid half.
      if j < 2 or (i % 3 <> 0 and i <> 10) then
        insert into public.payments (club_id, charge_id, amount_cents, paid_on, method)
        select v_club, v_charge, amount_cents, make_date(2026, 9 + j, 5 + (i % 5)), (case when i % 4 = 0 then 'cash' else 'bank_transfer' end)::public.payment_method
          from public.charges where id = v_charge;
      elsif i = 6 then
        insert into public.payments (club_id, charge_id, amount_cents, paid_on, method) values (v_club, v_charge, v_amount / 2, date '2026-11-12', 'cash');
      end if;
    end loop;
  end loop;

  -- Announcements.
  insert into public.announcements (club_id, title, body, published_at, pinned)
  values (v_club, 'Bienvenidos a la temporada 2026/27',
          'Arrancamos con los horarios de siempre. Cualquier duda, escribid al entrenador desde la app. ¡A por la temporada!',
          timestamptz '2026-09-01 09:00+02', true)
  returning id into v_ann;
  insert into public.announcement_targets (club_id, announcement_id, kind) values (v_club, v_ann, 'club');
  insert into public.announcements (club_id, title, body, published_at)
  values (v_club, 'Vacaciones de Navidad',
          'Del 22 de diciembre al 7 de enero no hay entrenamientos. Volvemos el jueves 8 de enero con las pilas cargadas.',
          now() - interval '2 days')
  returning id into v_ann;
  insert into public.announcement_targets (club_id, announcement_id, kind) values (v_club, v_ann, 'club');
  insert into public.announcements (club_id, title, body, published_at)
  values (v_club, 'Cambio de horario este jueves',
          'Este jueves entrenamos media hora más tarde por un evento en la instalación. Gracias por la paciencia.',
          now() - interval '5 hours')
  returning id into v_ann;
  insert into public.announcement_targets (club_id, announcement_id, kind, group_id) values (v_club, v_ann, 'group', v_group[2]);

  -- ---------------------------------------------------------------- competition by sport
  if v_family = 'team' then
    -- Six played weekends for each group and two coming games.
    for g in 1 .. 2 loop
      for i in 1 .. 8 loop
        insert into public.games (club_id, group_id, opponent, is_home, starts_at, place, competition, status, score_for, score_against, notes)
        values (v_club, v_group[g], v_opp[1 + (i + g) % 8], i % 2 = 1,
                ((current_date - (7 * (7 - i)) - extract(isodow from current_date)::int + 6) + (case g when 1 then time '10:00' else time '12:00' end)) at time zone v_tz,
                case when i % 2 = 1 then v_place else 'Campo del rival' end,
                'Liga ' || (select name from public.categories where id = v_cat[k + g - 1]) || ' · Grupo 2',
                (case when i <= 6 then 'played' else 'scheduled' end)::public.game_status,
                case when i <= 6 then (case p_sport when 'baloncesto' then 50 + (random() * 30)::int when 'voleibol' then (array[3,3,2,1,3,0])[i]
                                                    when 'lucha_canaria' then (array[9,9,7,9,6,9])[i]
                                                    when 'rugby' then 10 + (random() * 25)::int when 'futbol_sala' then (random() * 6)::int else (random() * 4)::int end) end,
                case when i <= 6 then (case p_sport when 'baloncesto' then 45 + (random() * 30)::int when 'voleibol' then (array[0,1,3,3,2,3])[i]
                                                    when 'lucha_canaria' then (array[6,8,9,5,9,7])[i]
                                                    when 'rugby' then 8 + (random() * 25)::int when 'futbol_sala' then (random() * 5)::int else (random() * 3)::int end) end,
                case when i = 7 then 'Quedamos 45 minutos antes con la equipación azul.' end)
        returning id into v_game;
        -- Call-up: everyone in the group except one; 5–11 starters depending on the sport.
        insert into public.game_players (club_id, game_id, player_id, starter, minutes, goals, assists, yellow_cards, red_cards)
        select v_club, v_game, x.pid,
               x.rn <= (case p_sport when 'futbol' then 7 when 'futbol_sala' then 5 when 'baloncesto' then 5 when 'voleibol' then 6 when 'lucha_canaria' then 9 else 7 end),
               case when i <= 6 then (case when x.rn <= 5 then 40 + (random() * 20)::int else 10 + (random() * 25)::int end) end,
               case when i <= 6 then (case p_sport when 'lucha_canaria' then 0 when 'baloncesto' then (random() * 14)::int when 'voleibol' then (random() * 12)::int
                                                    when 'rugby' then (case when random() < 0.25 then 5 else 0 end) else (case when random() < 0.2 then 1 else 0 end) end) else 0 end,
               case when i <= 6 then (case when random() < 0.2 then 1 else 0 end) else 0 end,
               case when i <= 6 and p_sport not in ('baloncesto','voleibol','lucha_canaria') and random() < 0.08 then 1 else 0 end,
               0
          from (select gp.player_id as pid, row_number() over (order by random()) rn
                  from public.group_players gp where gp.group_id = v_group[g]) x
         where i < 8 and x.rn <= 9;
      end loop;
    end loop;
  elsif v_family = 'racket' then
    -- Autumn social league (finished) with the older group, and the Christmas tournament open for entries.
    insert into public.tournaments (name, club_id, description, format, play, status, category_id, starts_on, ends_on, points_win, points_loss)
    values ('Liga social de otoño', v_club, 'Todos contra todos, a un set largo.', 'league', 'singles', 'finished', v_cat[k + 1],
            date '2026-10-03', date '2026-11-21', 3, 1)
    returning id into v_t;
    v_e := '{}';
    for i in 1 .. 6 loop
      insert into public.tournament_entries (club_id, tournament_id, player_id, seed) values (v_club, v_t, v_pls[9 + i], i) returning id into v_pl;
      v_e := v_e || v_pl;
    end loop;
    k := 0;
    for i in 1 .. 5 loop
      for j in i + 1 .. 6 loop
        k := k + 1;
        insert into public.tournament_matches (club_id, tournament_id, stage, round, position, entry_a, entry_b, sets, games_a, games_b, winner, status, scheduled_at, court_id, recorded_at)
        select v_club, v_t, 'league', 1 + (k - 1) / 3, 1 + (k - 1) % 3, v_e[i], v_e[j], x.sets, x.ga, x.gb, case when x.ga > x.gb then 'a' else 'b' end, 'played',
               timestamptz '2026-10-03 10:00+02' + ((k - 1) / 3) * interval '7 days', v_court[1 + k % 4], timestamptz '2026-10-03 12:00+02' + ((k - 1) / 3) * interval '7 days'
          from (select case when (i + j) % 3 = 0 then '[[4,6],[6,3],[7,5]]'::jsonb when i < j - 2 then '[[6,2],[6,3]]'::jsonb else '[[3,6],[6,7]]'::jsonb end as sets) s
         cross join lateral (select (select sum((e ->> 0)::int) from jsonb_array_elements(s.sets) e)::int as ga,
                                    (select sum((e ->> 1)::int) from jsonb_array_elements(s.sets) e)::int as gb, s.sets) x;
      end loop;
    end loop;
    insert into public.tournaments (name, club_id, description, format, play, status, starts_on, ends_on, registration_closes_at,
                                    max_entries, entry_fee_cents, families_can_enter)
    values ('Torneo de Navidad', v_club, 'Cuadro por eliminatorias. Inscripción abierta a todos los jugadores del club.', 'knockout', 'singles',
            'registration', date '2026-12-19', date '2026-12-20', timestamptz '2026-12-15 23:59+01', 16, 1000, true)
    returning id into v_t;
    for i in 1 .. 5 loop
      insert into public.tournament_entries (club_id, tournament_id, player_id) values (v_club, v_t, v_pls[i * 2]);
    end loop;
    -- Court rules and a few bookings by the club.
    update public.booking_settings set open_time = '09:00', close_time = '22:00', slot_minutes = 60, max_minutes = 90,
           days_ahead = 7, max_active = 2, cancel_hours = 4, members_can_book = true where club_id = v_club;
    insert into public.court_bookings (club_id, court_id, starts_at, ends_at, kind, title)
    values (v_club, v_court[3], (current_date + 2 + time '10:00') at time zone v_tz, (current_date + 2 + time '12:00') at time zone v_tz, 'club', 'Clases particulares'),
           (v_club, v_court[4], (current_date + 3 + time '09:00') at time zone v_tz, (current_date + 3 + time '13:00') at time zone v_tz, 'block', 'Mantenimiento de la pista');
  else
    -- Four competitions with marks that improve, and one coming.
    if p_sport = 'natacion' then
      v_events := array['50_libre','100_libre','50_espalda','50_braza','100_estilos'];
      v_base := array[38000, 85000, 45000, 50000, 95000]; v_step := array[-600, -1400, -700, -800, -1500];
    elsif p_sport = 'atletismo' then
      v_events := array['60m','600m','longitud','peso','cross'];
      v_base := array[9800, 125000, 340, 650, 600000]; v_step := array[-120, -2000, 12, 25, -6000];
    else
      v_events := array['suelo','salto','barra_equilibrio','asimetricas','general_artistica'];
      v_base := array[10800, 11200, 10200, 9800, 42000]; v_step := array[250, 200, 300, 220, 950];
    end if;
    for i in 1 .. 5 loop
      v_pool := case when p_sport = 'natacion' then (case when i = 3 then 50 else 25 end) end;
      insert into public.meets (club_id, name, held_on, place, pool_length, notes)
      values (v_club,
              (array['Control de inicio de temporada','Trofeo de Otoño','Campeonato provincial','Jornada de liga','Trofeo de Navidad'])[i],
              (array[date '2026-09-27', date '2026-10-18', date '2026-11-08', date '2026-11-22', date '2026-12-13'])[i],
              case when i = 3 then 'Complejo Deportivo Provincial' else v_place end, v_pool,
              case when i = 5 then 'Salida en autobús a las 8:00 desde el club.' end)
      returning id into v_meet;
      if i <= 4 then
        for j in 1 .. array_length(v_pls, 1) loop
          for g in 1 .. 5 loop
            continue when (j + g) % 3 = 0;   -- not everyone swims/runs/competes everything
            insert into public.meet_results (club_id, meet_id, player_id, event, time_ms, distance_cm, score_milli, position)
            select v_club, v_meet, v_pls[j], v_events[g],
                   case when x.kind = 't' then x.v end, case when x.kind = 'd' then x.v end, case when x.kind = 's' then x.v end,
                   case when random() < 0.5 then 1 + (random() * 8)::int end
              from (select case when p_sport = 'gimnasia' then 's' when p_sport = 'atletismo' and g in (3, 4) then 'd' else 't' end as kind,
                           greatest(1, v_base[g] + v_step[g] * (i - 1) + (v_plg[j] - 1) * (case when v_step[g] < 0 then -abs(v_base[g]) / 12 else abs(v_base[g]) / 12 end)
                                    + ((j * 37 + g * 11) % 9 - 4) * abs(v_step[g]) / 2) as v) x;
          end loop;
        end loop;
      end if;
    end loop;
  end if;

  return true;
end;
$$;

-- Links the demo accounts that exist. Safe to repeat.
create or replace function pg_temp.link_club(p_sport text, p_key text)
returns text
language plpgsql as $$
declare
  v_club   uuid := (select id from public.clubs where slug = 'demo-' || replace(p_sport, '_', '-'));
  v_admin  uuid := pg_temp.uid('avlab.main+' || p_key || 'directiva@gmail.com');
  v_coach  uuid := pg_temp.uid('avlab.main+' || p_key || 'entrenador@gmail.com');
  v_player uuid := pg_temp.uid('avlab.main+' || p_key || 'jugador@gmail.com');
  v_main   uuid := pg_temp.uid('avlab.main@gmail.com');
  v_coach_m uuid;
  v_daniel uuid := (select id from public.players where club_id = v_club and first_name = 'Daniel' and last_name = 'Ortega Ruiz');
  v_marta  uuid := (select id from public.players where club_id = v_club and first_name = 'Marta' and last_name = 'Ortega Ruiz');
  v_out    text := '';
  v_tz     text := 'Europe/Madrid';
begin
  if v_club is null then return p_sport || ': no club'; end if;

  if v_main is not null then
    insert into public.club_members (club_id, user_id, role) values (v_club, v_main, 'admin') on conflict do nothing;
  end if;
  if v_admin is not null then
    insert into public.club_members (club_id, user_id, role) values (v_club, v_admin, 'admin') on conflict do nothing;
    update public.profiles set full_name = 'Directiva ' || initcap(p_key) where id = v_admin and coalesce(full_name, '') = '';
    v_out := v_out || ' directiva✓';
  else
    v_out := v_out || ' directiva(falta)';
  end if;

  if v_coach is not null then
    insert into public.club_members (club_id, user_id, role) values (v_club, v_coach, 'coach') on conflict do nothing;
    update public.profiles set full_name = 'Entrenador ' || initcap(p_key) where id = v_coach and coalesce(full_name, '') = '';
    select id into v_coach_m from public.club_members where club_id = v_club and user_id = v_coach and role = 'coach';
    insert into public.coach_profiles (club_id, member_id, bio, specialties)
    values (v_club, v_coach_m, 'Entrenador titulado con diez años en la base del club.', array['Base', 'Tecnificación'])
    on conflict do nothing;
    insert into public.group_coaches (club_id, group_id, member_id, is_lead)
    select v_club, g.id, v_coach_m, true from public.groups g where g.club_id = v_club
    on conflict do nothing;
    -- Hours of the sessions already given (what pasar lista would have credited).
    insert into public.coach_hours (club_id, member_id, session_id, worked_on, minutes)
    select v_club, v_coach_m, s.id, (s.starts_at at time zone v_tz)::date, (extract(epoch from (s.ends_at - s.starts_at)) / 60)::int
      from public.training_sessions s
     where s.club_id = v_club and s.status = 'completed'
    on conflict do nothing;
    update public.attendance set recorded_by = v_coach where club_id = v_club and recorded_by is null;
    -- A couple of observations on the player files.
    if not exists (select 1 from public.player_notes where club_id = v_club) then
      insert into public.player_notes (club_id, player_id, author_id, body)
      values (v_club, v_daniel, v_coach, 'Muy buena actitud. Trabajar la técnica de base y la constancia en los entrenamientos.'),
             (v_club, v_marta, v_coach, 'Primer año: se está adaptando muy bien al grupo.');
    end if;
    v_out := v_out || ' entrenador✓';
  else
    v_out := v_out || ' entrenador(falta)';
  end if;

  if v_player is not null then
    insert into public.club_members (club_id, user_id, role) values (v_club, v_player, 'player') on conflict do nothing;
    insert into public.club_members (club_id, user_id, role) values (v_club, v_player, 'guardian') on conflict do nothing;
    update public.profiles set full_name = 'Daniel Ortega Ruiz' where id = v_player and coalesce(full_name, '') = '';
    update public.players set user_id = v_player where id = v_daniel and user_id is null;
    insert into public.player_guardians (club_id, player_id, user_id, relationship, can_manage, receives_comms)
    values (v_club, v_marta, v_player, 'other', true, true)
    on conflict do nothing;
    -- Racket clubs: he has a court booked this week.
    if exists (select 1 from public.club_modules where club_id = v_club and module_key = 'bookings' and enabled)
       and not exists (select 1 from public.court_bookings where club_id = v_club and booked_by = v_player) then
      insert into public.court_bookings (club_id, court_id, starts_at, ends_at, kind, booked_by)
      select v_club, c.id, (current_date + 1 + time '18:00') at time zone v_tz, (current_date + 1 + time '19:00') at time zone v_tz, 'member', v_player
        from public.courts c where c.club_id = v_club order by c.name limit 1;
    end if;
    v_out := v_out || ' jugador✓';
  else
    v_out := v_out || ' jugador(falta)';
  end if;

  -- Authors of the announcements: the club's board.
  update public.announcements set author_id = coalesce(v_admin, v_main) where club_id = v_club and author_id is null;
  return p_sport || ':' || v_out;
end;
$$;

-- Fase 1 (Cabildo): sexo, municipio, emergencias, consentimientos, delegado
-- de protección y gastos con subvención. Idempotente: solo rellena lo vacío.
create or replace function pg_temp.enrich_club(p_sport text, p_key text)
returns void
language plpgsql as $$
declare
  v_club  uuid := (select id from public.clubs where slug = 'demo-' || replace(p_sport, '_', '-'));
  v_coach uuid := pg_temp.uid('avlab.main+' || p_key || 'entrenador@gmail.com');
  v_munis text[] := array['Arrecife', 'Arrecife', 'Teguise', 'Tías', 'San Bartolomé', 'Yaiza', 'Tinajo', 'Haría', 'Arrecife', 'Teguise'];
  v_female text[] := array['Lucía','Martina','Sofía','Valeria','Paula','Carla','Noa','Irene','Vega','Alba','Nora','Lola','Marta'];
  r record;
  i int := 0;
begin
  if v_club is null then return; end if;
  for r in select id, first_name, last_name from public.players where club_id = v_club and sex is null order by first_name, last_name loop
    i := i + 1;
    update public.players
       set sex = case when first_name = any (v_female) then 'female' else 'male' end,
           municipality = v_munis[1 + i % 10],
           adapted = (first_name = 'Leo')
     where id = r.id;
    insert into public.player_care (player_id, club_id, emergency_name, emergency_phone)
    values (r.id, v_club, 'Familia ' || split_part(r.last_name, ' ', 1), '600 100 ' || lpad(i::text, 3, '0'))
    on conflict (player_id) do nothing;
    insert into public.consents (club_id, player_id, kind, document_version, method)
    select v_club, r.id, k::public.consent_kind, '2026-11-v1', 'paper'
      from unnest(array['data_processing', 'image_rights', 'travel']) k
     where (k <> 'image_rights' or i % 5 <> 0)
       and not exists (select 1 from public.consents c where c.player_id = r.id and c.kind = k::public.consent_kind and c.revoked_at is null);
  end loop;
  -- Marta (the demo player's sister): allergy, with the health consent.
  insert into public.consents (club_id, player_id, kind, document_version, method)
  select v_club, p.id, 'health', '2026-11-v1', 'paper' from public.players p
   where p.club_id = v_club and p.first_name = 'Marta' and p.last_name = 'Ortega Ruiz'
     and not exists (select 1 from public.consents c where c.player_id = p.id and c.kind = 'health' and c.revoked_at is null);
  update public.player_care pc set allergies = 'Frutos secos (lleva autoinyector en la mochila)'
    from public.players p where p.id = pc.player_id and p.club_id = v_club and p.first_name = 'Marta' and p.last_name = 'Ortega Ruiz' and pc.allergies is null;
  -- The coach is the club's child protection delegate.
  if v_coach is not null then
    update public.clubs set protection_delegate = (select id from public.club_members where club_id = v_club and user_id = v_coach and role = 'coach'),
                            protection_email = 'proteccion@' || replace(p_sport, '_', '') || '.demo'
     where id = v_club and protection_delegate is null;
  end if;
  -- Expenses of the season, some charged to the Cabildo's subsidy.
  if not exists (select 1 from public.expenses where club_id = v_club) then
    insert into public.expenses (club_id, spent_on, category, concept, supplier, amount_cents, method, subsidy_line, created_by)
    values (v_club, date '2026-09-05', 'licenses', 'Licencias federativas de la temporada', 'Federación Insular', 76000, 'bank_transfer', 'Cabildo · deporte base 2026/27', null),
           (v_club, date '2026-09-12', 'equipment', 'Material de entrenamiento', 'Deportes Timanfaya (demo)', 48550, 'card', 'Cabildo · deporte base 2026/27', null),
           (v_club, date '2026-10-01', 'facilities', 'Alquiler de la instalación (octubre)', 'Ayuntamiento (demo)', 30000, 'bank_transfer', null, null),
           (v_club, date '2026-10-18', 'travel', 'Guagua a la competición', 'Transportes demo', 22000, 'bank_transfer', 'Cabildo · deporte base 2026/27', null),
           (v_club, date '2026-11-01', 'facilities', 'Alquiler de la instalación (noviembre)', 'Ayuntamiento (demo)', 30000, 'bank_transfer', null, null),
           (v_club, date '2026-11-08', 'referees', 'Arbitrajes y jueces', 'Comité de árbitros', 18000, 'cash', null, null),
           (v_club, date '2026-11-15', 'insurance', 'Seguro de responsabilidad civil', 'Seguros demo', 26000, 'direct_debit', null, null);
  end if;
end;
$$;

select pg_temp.build_club(s.sport, s.key, s.name)
  from (values ('futbol', 'futbol', 'CD Demo Fútbol'), ('futbol_sala', 'futbolsala', 'CD Demo Fútbol Sala'),
               ('baloncesto', 'baloncesto', 'CB Demo Baloncesto'), ('voleibol', 'voleibol', 'CV Demo Voleibol'),
               ('rugby', 'rugby', 'CR Demo Rugby'), ('badminton', 'badminton', 'Club Demo Bádminton'),
               ('padel', 'padel', 'Club Demo Pádel'), ('tenis', 'tenis', 'Club Demo Tenis'),
               ('atletismo', 'atletismo', 'Club Demo Atletismo'), ('gimnasia', 'gimnasia', 'Club Demo Gimnasia'),
               ('natacion', 'natacion', 'Club Demo Natación'), ('lucha_canaria', 'luchacanaria', 'CL Demo Lucha Canaria')) as s(sport, key, name);

select pg_temp.link_club(s.sport, s.key) as cuentas
  from (values ('futbol', 'futbol'), ('futbol_sala', 'futbolsala'), ('baloncesto', 'baloncesto'), ('voleibol', 'voleibol'),
               ('rugby', 'rugby'), ('badminton', 'badminton'), ('padel', 'padel'), ('tenis', 'tenis'),
               ('atletismo', 'atletismo'), ('gimnasia', 'gimnasia'), ('natacion', 'natacion'), ('lucha_canaria', 'luchacanaria')) as s(sport, key);

select pg_temp.enrich_club(s.sport, s.key)
  from (values ('futbol', 'futbol'), ('futbol_sala', 'futbolsala'), ('baloncesto', 'baloncesto'), ('voleibol', 'voleibol'),
               ('rugby', 'rugby'), ('badminton', 'badminton'), ('padel', 'padel'), ('tenis', 'tenis'),
               ('atletismo', 'atletismo'), ('gimnasia', 'gimnasia'), ('natacion', 'natacion'), ('lucha_canaria', 'luchacanaria')) as s(sport, key);

commit;

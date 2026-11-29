-- Fase 5: herramientas del entrenador.
--
--   1. Biblioteca de ejercicios: una base de MAGMA por deporte
--      (exercise_templates, global, solo lectura) y los del club (exercises).
--   2. Plan de cada sesión (session_plan_items): partes y ejercicios con
--      sus minutos. Se guarda una copia de cada ejercicio, así el plan no
--      cambia si luego se edita o borra el ejercicio.
--   3. Evaluaciones trimestrales (player_evaluations): borrador del
--      entrenador; la familia la ve cuando se publica.
--   4. Lesiones (injuries): dato de salud; lo ven los técnicos del jugador,
--      la directiva y su familia.
--   5. Partido en directo (game_events): lo apunta quien gestiona la
--      competición y lo ve todo el club.
--   6. Pizarra táctica (tactic_boards): solo el cuerpo técnico.

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
-- Cuerpo técnico del club: quien gestiona entrenamientos o pasa lista.
create or replace function private.is_staff(p_club uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission(p_club, 'training.manage.all')
      or private.has_permission(p_club, 'training.manage.assigned')
      or private.has_permission(p_club, 'attendance.record.all')
      or private.has_permission(p_club, 'attendance.record.assigned');
$$;

-- ¿Entrena a este jugador? Dirección (todos) o un entrenador de alguno de sus grupos.
create or replace function private.coaches_player(p_club uuid, p_player uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission(p_club, 'training.manage.all')
      or (private.has_permission(p_club, 'training.manage.assigned')
          and exists (select 1 from public.group_players gp
                       where gp.club_id = p_club and gp.player_id = p_player
                         and private.coaches_group(p_club, gp.group_id)));
$$;

-- ---------------------------------------------------------------------
-- 1. Biblioteca de ejercicios
-- ---------------------------------------------------------------------
create table public.exercise_templates (
  key         text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  -- null: sirve para cualquier deporte.
  sport       text check (sport is null or sport ~ '^[a-z_]{2,30}$'),
  phase       text not null check (phase in ('warmup', 'main', 'cooldown')),
  category    text not null check (category in ('tecnica', 'tactica', 'fisico', 'juego', 'coordinacion')),
  minutes     smallint not null check (minutes between 1 and 120),
  name        text not null check (char_length(name) between 2 and 80),
  description text not null check (char_length(description) between 2 and 1000),
  material    text check (material is null or char_length(material) <= 120)
);

alter table public.exercise_templates enable row level security;
create policy "exercise_templates: signed-in users read" on public.exercise_templates
  for select to authenticated using (true);
revoke all on public.exercise_templates from public, anon, authenticated;
grant select on public.exercise_templates to authenticated;
grant all on public.exercise_templates to service_role;

create table public.exercises (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  phase       text not null check (phase in ('warmup', 'main', 'cooldown')),
  category    text not null check (category in ('tecnica', 'tactica', 'fisico', 'juego', 'coordinacion')),
  minutes     smallint not null check (minutes between 1 and 120),
  name        text not null check (char_length(btrim(name)) between 2 and 80),
  description text not null check (char_length(btrim(description)) between 2 and 1000),
  material    text check (material is null or char_length(material) <= 120),
  created_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (club_id, id)
);
create index exercises_club_idx on public.exercises (club_id, phase);
create trigger exercises_set_updated_at before update on public.exercises
  for each row execute function private.set_updated_at();
create trigger exercises_prevent_club_change before update of club_id on public.exercises
  for each row execute function private.prevent_club_change();

alter table public.exercises enable row level security;
create policy "exercises: staff read" on public.exercises
  for select to authenticated
  using (private.has_module(club_id, 'training') and private.is_staff(club_id));
create policy "exercises: coaches add" on public.exercises
  for insert to authenticated
  with check (private.has_module(club_id, 'training')
              and (private.has_permission(club_id, 'training.manage.all') or private.has_permission(club_id, 'training.manage.assigned')));
-- Each coach edits their own; the board, any.
create policy "exercises: author or board change" on public.exercises
  for update to authenticated
  using (private.has_module(club_id, 'training')
         and (private.has_permission(club_id, 'training.manage.all')
              or (created_by = auth.uid() and private.has_permission(club_id, 'training.manage.assigned'))))
  with check (private.has_module(club_id, 'training'));
create policy "exercises: author or board delete" on public.exercises
  for delete to authenticated
  using (private.has_module(club_id, 'training')
         and (private.has_permission(club_id, 'training.manage.all')
              or (created_by = auth.uid() and private.has_permission(club_id, 'training.manage.assigned'))));

revoke all on public.exercises from public, anon, authenticated;
grant select, delete on public.exercises to authenticated;
grant insert (id, club_id, phase, category, minutes, name, description, material) on public.exercises to authenticated;
grant update (phase, category, minutes, name, description, material) on public.exercises to authenticated;
grant all on public.exercises to service_role;

insert into public.exercise_templates (key, sport, phase, category, minutes, name, description, material) values
-- Para todos los deportes
('gen_movilidad', null, 'warmup', 'coordinacion', 8, 'Movilidad articular', 'De arriba abajo: cuello, hombros, cadera, rodillas y tobillos, diez repeticiones por articulación. Despacio y sin rebotes.', null),
('gen_carrera_progresiva', null, 'warmup', 'fisico', 6, 'Carrera progresiva', 'Trote suave dos minutos y aumentar el ritmo cada minuto hasta llegar al 70 %. Terminar con dos aceleraciones cortas.', 'Conos'),
('gen_skipping', null, 'warmup', 'coordinacion', 6, 'Técnica de carrera', 'Skipping, talones al glúteo, zancadas y carrera lateral en tramos de 15 m. Ida trabajando, vuelta andando.', 'Conos'),
('gen_pilla_pilla', null, 'warmup', 'juego', 8, 'Pilla-pilla con relevos', 'Uno la liga; quien es pillado se queda quieto con las piernas abiertas y lo salvan pasando por debajo. Cambiar al que la liga cada minuto.', 'Petos'),
('gen_core', null, 'main', 'fisico', 10, 'Circuito de core', 'Plancha frontal, plancha lateral a cada lado, puente de glúteo y superman: 30 s de trabajo y 15 s de descanso, dos vueltas.', 'Esterillas'),
('gen_estiramientos', null, 'cooldown', 'fisico', 8, 'Estiramientos', 'Cuádriceps, isquiotibiales, gemelos, glúteo, aductores y espalda: 20-30 s cada uno, sin dolor y respirando.', null),
('gen_vuelta_calma', null, 'cooldown', 'juego', 6, 'Vuelta a la calma y charla', 'Trote suave o caminar y, en corro, qué hemos aprendido hoy y qué toca mejorar. Cada uno dice una cosa.', null),
-- Fútbol
('fut_rondo_4x1', 'futbol', 'warmup', 'tecnica', 10, 'Rondo 4 contra 1', 'Cuatro jugadores en un cuadrado de 8 × 8 m se pasan el balón a uno o dos toques; el del centro roba y cambia con quien falló.', 'Balones, conos'),
('fut_conduccion', 'futbol', 'main', 'tecnica', 12, 'Circuito de conducción', 'Slalom entre conos con interior y exterior, cambio de ritmo al salir y pase a portería pequeña. Por parejas, en paralelo.', 'Conos, balones, miniporterías'),
('fut_pase_control', 'futbol', 'main', 'tecnica', 12, 'Pase y control orientado', 'Por parejas a 10 m: control con un pie hacia un lado y pase con el otro. Cambiar de pie cada minuto y alejar a 15 m.', 'Balones, conos'),
('fut_finalizacion', 'futbol', 'main', 'tecnica', 15, 'Finalización tras pared', 'Pase al apoyo, devolución y tiro a portería con portero. Alternar los dos perfiles y rotar al apoyo.', 'Balones, porterías, conos'),
('fut_posesion', 'futbol', 'main', 'tactica', 15, 'Posesión 5 contra 5 + 2 comodines', 'En 30 × 20 m, el equipo con balón suma un punto cada 6 pases seguidos. Los comodines juegan siempre con el que tiene el balón.', 'Petos, balones, conos'),
('fut_2x1', 'futbol', 'main', 'tactica', 15, 'Superioridad 2 contra 1', 'Dos atacantes salen desde medio campo contra un defensor y buscan el gol. Si el defensor roba, conduce hasta la línea.', 'Balones, porterías'),
('fut_partido_condicionado', 'futbol', 'main', 'juego', 20, 'Partido condicionado', 'Partido reducido en el que el gol solo vale si antes han tocado todos los jugadores del equipo, o tras centro.', 'Petos, balones, porterías'),
-- Fútbol sala
('fs_rondo', 'futbol_sala', 'warmup', 'tecnica', 10, 'Rondo con la suela', 'Rondo 3 contra 1 en 6 × 6 m: control obligatorio con la suela antes de pasar.', 'Balones, conos'),
('fs_pivot', 'futbol_sala', 'main', 'tactica', 15, 'Juego con el pívot', 'El cierre pasa al pívot de espaldas, que protege y descarga al ala que llega de segunda línea para tirar.', 'Balones, portería'),
('fs_rotaciones', 'futbol_sala', 'main', 'tactica', 15, 'Rotaciones en 3-1', 'Sin rival y después con oposición: pase y cambio de posición (paralela, diagonal). Siempre con apoyo por detrás del balón.', 'Balones, conos'),
('fs_1x1', 'futbol_sala', 'main', 'tecnica', 12, 'Uno contra uno en banda', 'El atacante recibe pegado a la banda y debe superar al defensor para tirar o pasar atrás.', 'Balones, portería'),
('fs_portero_jugador', 'futbol_sala', 'main', 'tactica', 15, 'Portero-jugador', 'Ataque 5 contra 4 con el portero de jugador: circulación rápida y tiro desde el segundo palo.', 'Petos, balones'),
('fs_transicion', 'futbol_sala', 'main', 'tactica', 12, 'Transición defensa-ataque', 'Tras robo, salir en menos de 5 s; el que pierde el balón hace falta táctica y repliega.', 'Petos, balones'),
('fs_partido', 'futbol_sala', 'main', 'juego', 20, 'Partido a dos toques', 'Partido normal con máximo dos toques por jugador; el gol de primeras vale doble.', 'Petos, balones'),
-- Baloncesto
('bal_bote', 'baloncesto', 'warmup', 'tecnica', 10, 'Bote en movimiento', 'Ida con mano derecha, vuelta con izquierda; después cambios de mano por delante, entre piernas y por la espalda.', 'Balones, conos'),
('bal_entradas', 'baloncesto', 'main', 'tecnica', 12, 'Entradas a canasta', 'Dos filas: entrada por derecha con dos pasos y tiro a tablero; después por izquierda. Quien tira, rebotea y pasa.', 'Balones, canasta'),
('bal_tiro', 'baloncesto', 'main', 'tecnica', 12, 'Tiro en cinco posiciones', 'Cinco tiros desde cada posición alrededor de la zona; el compañero rebotea y pasa. Apuntar los aciertos.', 'Balones, canasta'),
('bal_pase', 'baloncesto', 'main', 'tecnica', 10, 'Pases en movimiento', 'Por parejas a lo largo de la pista: pase de pecho, picado y por encima de la cabeza sin botar.', 'Balones'),
('bal_2x1', 'baloncesto', 'main', 'tactica', 15, 'Contraataque 2 contra 1', 'Dos atacantes contra un defensor desde medio campo: ocupar carriles y fijar al defensor antes de pasar.', 'Balones, canasta'),
('bal_defensa', 'baloncesto', 'main', 'tactica', 12, 'Defensa individual: desplazamientos', 'Desplazamiento lateral en zigzag siguiendo al atacante que bota sin pasar de media pista.', 'Balones, conos'),
('bal_partido', 'baloncesto', 'main', 'juego', 20, 'Partido 3 contra 3', 'A media pista: tras canasta o rebote defensivo hay que sacar el balón más allá de la línea de tres.', 'Balones, canasta, petos'),
-- Voleibol
('vol_toque', 'voleibol', 'warmup', 'tecnica', 10, 'Toque de dedos por parejas', 'A 3 m, toque de dedos continuado; después alternar toque alto y toque al compañero que se desplaza.', 'Balones'),
('vol_antebrazos', 'voleibol', 'main', 'tecnica', 12, 'Recepción de antebrazos', 'Uno lanza o saca suave y el otro recibe con los antebrazos dirigiendo el balón a la zona del colocador.', 'Balones, red'),
('vol_saque', 'voleibol', 'main', 'tecnica', 12, 'Saque por zonas', 'Saque de abajo o de tenis a zonas marcadas con aros. Puntos por cada saque dentro de la zona.', 'Balones, aros'),
('vol_ataque', 'voleibol', 'main', 'tecnica', 15, 'Ataque desde zona 4', 'El colocador coloca alto a zona 4: carrera de tres pasos, batida y remate. Rotar las posiciones.', 'Balones, red'),
('vol_bloqueo', 'voleibol', 'main', 'tecnica', 10, 'Bloqueo individual', 'Desplazamiento a lo largo de la red y salto de bloqueo con manos firmes ante un ataque suave.', 'Red, balones'),
('vol_complejo1', 'voleibol', 'main', 'tactica', 15, 'Recepción, colocación y ataque', 'Seis contra seis: el entrenador saca y el equipo debe construir el ataque en tres toques.', 'Balones, red'),
('vol_partido', 'voleibol', 'main', 'juego', 20, 'Partido a 15 puntos', 'Sets cortos a 15 con rotación obligatoria; el punto tras tres toques vale doble.', 'Balones, red'),
-- Rugby
('rug_pase', 'rugby', 'warmup', 'tecnica', 10, 'Pase en línea', 'En fila de cuatro corriendo: pase a la mano del compañero hacia atrás, por los dos lados.', 'Balones'),
('rug_placaje', 'rugby', 'main', 'tecnica', 15, 'Placaje seguro (por progresión)', 'De rodillas, luego en cuclillas y después andando: cabeza al lado del atacante, hombro en el muslo y abrazar. Sin velocidad hasta dominarlo.', 'Escudos, balones'),
('rug_ruck', 'rugby', 'main', 'tecnica', 12, 'Ruck y liberación', 'El portador va al suelo protegiendo el balón y el apoyo llega para limpiar y liberar al medio melé.', 'Escudos, balones'),
('rug_2x1', 'rugby', 'main', 'tactica', 15, 'Superioridad 2 contra 1', 'Dos atacantes contra un defensor en un pasillo de 10 m: fijar al defensor y pasar en el momento justo.', 'Balones, conos'),
('rug_touch', 'rugby', 'main', 'juego', 20, 'Touch rugby', 'Partido sin placaje: el toque con dos manos para el juego y el balón pasa al rival tras seis toques.', 'Balones, petos'),
('rug_patada', 'rugby', 'main', 'tecnica', 10, 'Patada a seguir y recepción', 'Patada corta para recoger uno mismo y recepción de patadas altas pidiendo "mía".', 'Balones'),
('rug_defensa_linea', 'rugby', 'main', 'tactica', 12, 'Defensa en línea', 'Subir todos a la vez manteniendo la línea y comunicando ("dentro", "fuera") ante un ataque sin placaje.', 'Balones, petos'),
-- Lucha canaria
('luc_caidas', 'lucha_canaria', 'warmup', 'coordinacion', 10, 'Caídas y volteretas', 'Caídas hacia atrás y laterales con palmeo, volteretas adelante y atrás en el terrero. Siempre con la barbilla al pecho.', null),
('luc_agarre', 'lucha_canaria', 'warmup', 'tecnica', 8, 'Agarre y posición inicial', 'Por parejas: agarre al pantalón (mano izquierda) y a la camisa en la espalda (derecha), posición de base y saludo.', 'Ropa de brega'),
('luc_cango', 'lucha_canaria', 'main', 'tecnica', 15, 'Mañas: cango', 'Por progresión y sin oposición: entrada, desequilibrio y derribo. Diez repeticiones por lado, el compañero cae bien.', 'Ropa de brega'),
('luc_traspie', 'lucha_canaria', 'main', 'tecnica', 15, 'Mañas: traspié', 'Desequilibrio hacia el lado y barrido con el pie; primero andando, luego con resistencia suave.', 'Ropa de brega'),
('luc_defensa', 'lucha_canaria', 'main', 'tactica', 12, 'Defensa y contra', 'Uno ataca con una maña conocida y el otro defiende y contraataca. Cambiar de rol cada minuto.', 'Ropa de brega'),
('luc_fuerza', 'lucha_canaria', 'main', 'fisico', 12, 'Fuerza de agarre y tronco', 'Arrastres por parejas, tirones con cuerda y empujes en el terrero: 30 s de trabajo y 30 s de descanso.', 'Cuerdas'),
('luc_agarradas', 'lucha_canaria', 'main', 'juego', 20, 'Agarradas de entrenamiento', 'Agarradas reales de 1 minuto con árbitro; ganar dos seguidas para quedarse en el terrero.', 'Ropa de brega'),
-- Bádminton
('bad_volante', 'badminton', 'warmup', 'tecnica', 10, 'Control del volante', 'Toques continuos con derecha y revés sin que caiga; después por parejas en media pista.', 'Raquetas, volantes'),
('bad_clear', 'badminton', 'main', 'tecnica', 12, 'Clear de fondo a fondo', 'Golpe alto y profundo de fondo a fondo, buscando la línea de fondo. Alternar clear y dejada.', 'Raquetas, volantes'),
('bad_dejada', 'badminton', 'main', 'tecnica', 12, 'Dejada y red', 'Uno hace dejadas desde el fondo y el otro responde con golpe de red; cambiar cada 10.', 'Raquetas, volantes'),
('bad_saque', 'badminton', 'main', 'tecnica', 10, 'Saque corto y largo', 'Saque corto de revés a la T y saque largo de derecha al fondo. Diez de cada, apuntando aciertos.', 'Raquetas, volantes'),
('bad_desplazamiento', 'badminton', 'main', 'fisico', 10, 'Desplazamientos a seis puntos', 'Desde el centro a las seis esquinas de la pista según indica el entrenador, volviendo siempre al centro.', 'Conos'),
('bad_dobles', 'badminton', 'main', 'tactica', 15, 'Rotación en dobles', 'Ataque en paralelo y defensa en lado a lado: cambiar de formación según el volante suba o baje.', 'Raquetas, volantes'),
('bad_partido', 'badminton', 'main', 'juego', 20, 'Partidos a 11', 'Partidos cortos a 11 puntos rotando de pareja; el ganador sube de pista.', 'Raquetas, volantes'),
-- Pádel
('pad_peloteo', 'padel', 'warmup', 'tecnica', 10, 'Peloteo de fondo', 'Peloteo cruzado de derecha y de revés desde el fondo, buscando altura y profundidad.', 'Palas, pelotas'),
('pad_volea', 'padel', 'main', 'tecnica', 12, 'Volea en la red', 'Uno lanza desde el fondo y el otro volea de derecha y revés hacia los pies del rival.', 'Palas, pelotas'),
('pad_bandeja', 'padel', 'main', 'tecnica', 12, 'Bandeja', 'Golpe por encima de la cabeza sin potencia, para mantener la red. Buscar la reja lateral del rival.', 'Palas, pelotas'),
('pad_salida_pared', 'padel', 'main', 'tecnica', 15, 'Salida de pared', 'Dejar que la bola rebote en la pared de fondo y golpear tras el rebote, de derecha y de revés.', 'Palas, pelotas'),
('pad_globo', 'padel', 'main', 'tactica', 12, 'Globo para recuperar la red', 'Desde el fondo, globo por encima de los rivales y subir a la red en pareja.', 'Palas, pelotas'),
('pad_saque', 'padel', 'main', 'tecnica', 10, 'Saque y resto', 'Saque a la pared lateral del rival y resto cruzado bajo.', 'Palas, pelotas'),
('pad_partido', 'padel', 'main', 'juego', 20, 'Puntos con condición', 'Partido a juegos en el que el punto ganado en la red vale doble.', 'Palas, pelotas'),
-- Tenis
('ten_minitenis', 'tenis', 'warmup', 'tecnica', 10, 'Minitenis', 'Peloteo suave dentro del cuadro de saque para calentar el brazo y la vista.', 'Raquetas, pelotas'),
('ten_derecha', 'tenis', 'main', 'tecnica', 12, 'Derecha cruzada', 'Peloteo de derecha cruzada desde el fondo, buscando que pase la red con margen y caiga profunda.', 'Raquetas, pelotas'),
('ten_reves', 'tenis', 'main', 'tecnica', 12, 'Revés cruzado', 'Peloteo de revés cruzado; los pequeños con dos manos. Contar golpes seguidos sin fallar.', 'Raquetas, pelotas'),
('ten_saque', 'tenis', 'main', 'tecnica', 12, 'Saque a dianas', 'Saque a las esquinas del cuadro con conos de diana. Diez a cada lado.', 'Raquetas, pelotas, conos'),
('ten_red', 'tenis', 'main', 'tecnica', 12, 'Aproximación y volea', 'Bola corta, golpe de aproximación y subida a la red para volear.', 'Raquetas, pelotas'),
('ten_desplazamiento', 'tenis', 'main', 'fisico', 10, 'Desplazamientos y recuperación', 'Golpe y vuelta al centro con pasos laterales; el entrenador alterna derecha y revés.', 'Raquetas, pelotas, conos'),
('ten_puntos', 'tenis', 'main', 'juego', 20, 'Puntos desde el fondo', 'Puntos que empiezan con el entrenador lanzando; gana quien llegue antes a 7.', 'Raquetas, pelotas'),
-- Atletismo
('atl_tecnica_carrera', 'atletismo', 'warmup', 'coordinacion', 10, 'Técnica de carrera', 'Skipping bajo y alto, talones, pies rápidos y zancada saltada en tramos de 20 m.', 'Conos'),
('atl_salidas', 'atletismo', 'main', 'tecnica', 12, 'Salidas de velocidad', 'Salidas de pie y desde tacos a la voz de "a sus puestos, listos, ya" con 20-30 m de aceleración.', 'Tacos'),
('atl_series', 'atletismo', 'main', 'fisico', 15, 'Series de 60 m', 'Seis series de 60 m al 90 % con recuperación andando de vuelta.', 'Conos, cronómetro'),
('atl_vallas', 'atletismo', 'main', 'tecnica', 15, 'Ritmo de vallas bajas', 'Vallas bajas a distancia corta: pierna de ataque, pierna de impulso y tres pasos entre vallas.', 'Vallas'),
('atl_longitud', 'atletismo', 'main', 'tecnica', 15, 'Batida en longitud', 'Carrera corta de 6-8 pasos, batida en la tabla o zona y caída con los pies juntos en el foso.', 'Foso, rastrillo'),
('atl_lanzamiento', 'atletismo', 'main', 'tecnica', 12, 'Lanzamiento de peso', 'De pie sin desplazamiento: peso en el cuello, codo alto y empuje desde las piernas. Diez lanzamientos.', 'Pesos, cinta métrica'),
('atl_relevos', 'atletismo', 'main', 'tactica', 12, 'Entrega de relevos', 'Entrega del testigo en la zona: el que recibe sale cuando el compañero pasa por la marca.', 'Testigos, conos'),
-- Gimnasia
('gim_calentamiento', 'gimnasia', 'warmup', 'coordinacion', 10, 'Calentamiento de suelo', 'Carrera por el tapiz, saltos, puntas y talones, y movilidad de muñecas y tobillos.', 'Tapiz'),
('gim_flexibilidad', 'gimnasia', 'warmup', 'fisico', 10, 'Flexibilidad', 'Spagat, puente y sentadas en carpa con ayuda suave, sin forzar.', 'Tapiz'),
('gim_rueda', 'gimnasia', 'main', 'tecnica', 12, 'Rueda lateral y rondada', 'Rueda sobre una línea, luego con una mano y rondada con la ayuda del entrenador.', 'Tapiz, línea'),
('gim_vertical', 'gimnasia', 'main', 'tecnica', 12, 'Vertical', 'Vertical contra la pared con el cuerpo alineado; aguantar 10-20 s y bajar controlando.', 'Pared, tapiz'),
('gim_salto', 'gimnasia', 'main', 'tecnica', 15, 'Carrera y batida en trampolín', 'Carrera, batida a dos pies en el trampolín y salto extendido a la colchoneta.', 'Trampolín, colchoneta'),
('gim_barra', 'gimnasia', 'main', 'tecnica', 12, 'Equilibrio en barra baja', 'Desplazamientos en barra baja: puntas, media vuelta y salto sencillo con salida.', 'Barra baja'),
('gim_coreografia', 'gimnasia', 'main', 'juego', 15, 'Enlace de elementos', 'Cada gimnasta enlaza tres elementos que domine en una pequeña serie con música.', 'Tapiz, música'),
-- Natación
('nat_calentamiento', 'natacion', 'warmup', 'tecnica', 10, 'Calentamiento en el agua', '200 m suaves combinando estilos y 4 × 25 m de patada con tabla.', 'Tablas'),
('nat_crol_tecnica', 'natacion', 'main', 'tecnica', 15, 'Técnica de crol', 'Ejercicios de un brazo, recobro con la mano rozando el agua y respiración cada tres brazadas.', 'Tablas, pull-buoy'),
('nat_espalda', 'natacion', 'main', 'tecnica', 12, 'Espalda', 'Patada de espalda con brazos arriba y nado completo cuidando la cadera alta.', 'Tablas'),
('nat_braza', 'natacion', 'main', 'tecnica', 12, 'Braza: coordinación', 'Brazada, respirar, patada y deslizamiento: dos patadas por brazada y después normal.', 'Tablas'),
('nat_viraje', 'natacion', 'main', 'tecnica', 12, 'Virajes y salidas', 'Viraje de voltereta en crol y salida desde el poyete con buen deslizamiento.', 'Poyete'),
('nat_series', 'natacion', 'main', 'fisico', 15, 'Series de 50 m', '8 × 50 m crol con salida cada minuto, intentando mantener el mismo tiempo en todas.', 'Reloj de ritmo'),
('nat_relevos', 'natacion', 'main', 'juego', 12, 'Relevos por equipos', 'Relevos de 4 × 25 m con estilos distintos; la salida no puede adelantarse a la llegada.', 'Poyete');

-- ---------------------------------------------------------------------
-- 2. Plan de sesión
-- ---------------------------------------------------------------------
create table public.session_plan_items (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null,
  session_id  uuid not null,
  position    smallint not null check (position between 1 and 40),
  phase       text not null check (phase in ('warmup', 'main', 'cooldown')),
  minutes     smallint not null check (minutes between 1 and 120),
  name        text not null check (char_length(btrim(name)) between 2 and 80),
  description text check (description is null or char_length(description) <= 1000),
  -- Where it came from (only for reference; the text above is the copy that counts).
  exercise_id  uuid,
  template_key text references public.exercise_templates (key) on delete set null,
  foreign key (club_id, session_id) references public.training_sessions (club_id, id) on delete cascade,
  foreign key (club_id, exercise_id) references public.exercises (club_id, id) on delete set null (exercise_id)
);
create index session_plan_items_session_idx on public.session_plan_items (session_id, position);
create trigger session_plan_items_prevent_club_change before update of club_id on public.session_plan_items
  for each row execute function private.prevent_club_change();

alter table public.session_plan_items enable row level security;
-- The coaches who run the session read it (also assistants who take the register).
create policy "session_plan_items: session staff read" on public.session_plan_items
  for select to authenticated
  using (private.has_module(club_id, 'training')
         and (private.can_manage_group_training(club_id, private.session_group(session_id))
              or private.can_record_attendance(club_id, session_id)));
create policy "session_plan_items: session managers write" on public.session_plan_items
  for all to authenticated
  using (private.has_module(club_id, 'training') and private.can_manage_group_training(club_id, private.session_group(session_id)))
  with check (private.has_module(club_id, 'training') and private.can_manage_group_training(club_id, private.session_group(session_id)));

revoke all on public.session_plan_items from public, anon, authenticated;
grant select, delete on public.session_plan_items to authenticated;
grant insert (id, club_id, session_id, position, phase, minutes, name, description, exercise_id, template_key)
  on public.session_plan_items to authenticated;
grant update (position, phase, minutes, name, description) on public.session_plan_items to authenticated;
grant all on public.session_plan_items to service_role;

-- ---------------------------------------------------------------------
-- 3. Evaluaciones trimestrales
-- ---------------------------------------------------------------------
-- Scores: {"tecnica": 4, "actitud": 5, …}: 1 to 12 criteria, each 1–5.
create or replace function private.valid_scores(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'object'
     and (select count(*) from jsonb_each(p)) between 1 and 12
     and not exists (select 1 from jsonb_each(p) e
                      where e.key !~ '^[a-z_]{2,30}$' or jsonb_typeof(e.value) <> 'number' or e.value::text !~ '^[1-5]$');
$$;

create table public.player_evaluations (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null,
  player_id    uuid not null,
  season_id    uuid not null,
  term         smallint not null check (term between 1 and 3),
  scores       jsonb not null check (private.valid_scores(scores)),
  comment      text check (comment is null or char_length(comment) <= 1000),
  status       text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  author_id    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (player_id, season_id, term),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  foreign key (club_id, season_id) references public.seasons (club_id, id) on delete cascade
);
create index player_evaluations_club_idx on public.player_evaluations (club_id, season_id, term);

create or replace function private.evaluation_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    new.published_at := now();
  elsif new.status = 'draft' then
    new.published_at := null;
  end if;
  return new;
end;
$$;
create trigger player_evaluations_published_at before insert or update on public.player_evaluations
  for each row execute function private.evaluation_published_at();
create trigger player_evaluations_set_updated_at before update on public.player_evaluations
  for each row execute function private.set_updated_at();
create trigger player_evaluations_prevent_club_change before update of club_id on public.player_evaluations
  for each row execute function private.prevent_club_change();

alter table public.player_evaluations enable row level security;
create policy "player_evaluations: coaches read, families once published" on public.player_evaluations
  for select to authenticated
  using (private.has_module(club_id, 'training')
         and (private.coaches_player(club_id, player_id) or (status = 'published' and private.is_family_of(player_id))));
create policy "player_evaluations: coaches write" on public.player_evaluations
  for all to authenticated
  using (private.has_module(club_id, 'training') and private.coaches_player(club_id, player_id))
  with check (private.has_module(club_id, 'training') and private.coaches_player(club_id, player_id));

revoke all on public.player_evaluations from public, anon, authenticated;
grant select, delete on public.player_evaluations to authenticated;
grant insert (id, club_id, player_id, season_id, term, scores, comment, status) on public.player_evaluations to authenticated;
grant update (scores, comment, status) on public.player_evaluations to authenticated;
grant all on public.player_evaluations to service_role;

-- ---------------------------------------------------------------------
-- 4. Lesiones
-- ---------------------------------------------------------------------
create table public.injuries (
  id                 uuid primary key default gen_random_uuid(),
  club_id            uuid not null,
  player_id          uuid not null,
  kind               text not null check (kind in ('muscle', 'ligament', 'bone', 'contusion', 'tendon', 'other')),
  body_part          text not null check (char_length(btrim(body_part)) between 2 and 60),
  happened_on        date not null,
  expected_return_on date,
  -- When they were back to normal; null while injured.
  returned_on        date,
  notes              text check (notes is null or char_length(notes) <= 500),
  created_by         uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  check (expected_return_on is null or expected_return_on >= happened_on),
  check (returned_on is null or returned_on >= happened_on)
);
create index injuries_player_idx on public.injuries (player_id, happened_on desc);
create index injuries_club_open_idx on public.injuries (club_id) where returned_on is null;
create trigger injuries_set_updated_at before update on public.injuries
  for each row execute function private.set_updated_at();
create trigger injuries_prevent_club_change before update of club_id on public.injuries
  for each row execute function private.prevent_club_change();

alter table public.injuries enable row level security;
create policy "injuries: coaches and family read" on public.injuries
  for select to authenticated
  using (private.has_module(club_id, 'training')
         and (private.coaches_player(club_id, player_id) or private.is_family_of(player_id)));
create policy "injuries: coaches write" on public.injuries
  for all to authenticated
  using (private.has_module(club_id, 'training') and private.coaches_player(club_id, player_id))
  with check (private.has_module(club_id, 'training') and private.coaches_player(club_id, player_id));

revoke all on public.injuries from public, anon, authenticated;
grant select, delete on public.injuries to authenticated;
grant insert (id, club_id, player_id, kind, body_part, happened_on, expected_return_on, returned_on, notes) on public.injuries to authenticated;
grant update (kind, body_part, happened_on, expected_return_on, returned_on, notes) on public.injuries to authenticated;
grant all on public.injuries to service_role;

-- Who is injured right now, without any detail (no kind, no body part): for
-- the call-ups and the register, to anyone in the coaching staff.
create or replace function public.unavailable_players(p_club uuid)
returns table (player_id uuid, until date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_module(p_club, 'training')
          and (private.is_staff(p_club) or private.has_permission(p_club, 'competitions.manage'))) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
  select i.player_id, max(i.expected_return_on)
    from public.injuries i
   where i.club_id = p_club
     and i.happened_on <= current_date
     and (i.returned_on is null or i.returned_on > current_date)
   group by i.player_id;
end;
$$;
revoke execute on function public.unavailable_players(uuid) from public, anon;
grant execute on function public.unavailable_players(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 5. Partido en directo
-- ---------------------------------------------------------------------
alter table public.games
  add column live_started_at timestamptz,
  add column live_ended_at   timestamptz,
  add constraint games_live_order check (live_ended_at is null or (live_started_at is not null and live_ended_at >= live_started_at));
grant update (live_started_at, live_ended_at) on public.games to authenticated;

create table public.game_events (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null,
  game_id       uuid not null,
  minute        smallint not null check (minute between 0 and 200),
  kind          text not null check (kind in ('score', 'yellow', 'red', 'sub', 'note')),
  -- For scores: who scored (us or them) and how many points.
  side          text check (side is null or side in ('for', 'against')),
  points        smallint check (points is null or points between 1 and 6),
  player_id     uuid,
  -- For substitutions: the one who comes off.
  player_out_id uuid,
  note          text check (note is null or char_length(note) <= 140),
  created_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  foreign key (club_id, game_id) references public.games (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  foreign key (club_id, player_out_id) references public.players (club_id, id) on delete cascade,
  check (kind <> 'score' or (side is not null and points is not null)),
  check (kind = 'score' or (side is null and points is null)),
  check (kind not in ('yellow', 'red') or player_id is not null),
  check (kind <> 'sub' or (player_id is not null and player_out_id is not null and player_id <> player_out_id)),
  check (kind <> 'score' or side = 'for' or player_id is null),
  check (kind <> 'note' or note is not null)
);
create index game_events_game_idx on public.game_events (game_id, minute, created_at);
create trigger game_events_prevent_club_change before update of club_id on public.game_events
  for each row execute function private.prevent_club_change();

alter table public.game_events enable row level security;
-- Everyone in the club follows the match; names come through game_live().
create policy "game_events: members read" on public.game_events
  for select to authenticated
  using (private.has_module(club_id, 'competitions') and private.is_member(club_id));
create policy "game_events: managers write" on public.game_events
  for all to authenticated
  using (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'))
  with check (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'));

revoke all on public.game_events from public, anon, authenticated;
grant select, delete on public.game_events to authenticated;
grant insert (id, club_id, game_id, minute, kind, side, points, player_id, player_out_id, note) on public.game_events to authenticated;
grant all on public.game_events to service_role;

-- The live feed of a match for any member: events with a short name
-- («Lucía P.») for the players involved.
create or replace function public.game_live(p_game uuid)
returns table (
  id         uuid,
  minute     smallint,
  kind       text,
  side       text,
  points     smallint,
  player     text,
  player_out text,
  note       text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_club uuid := (select g.club_id from public.games g where g.id = p_game);
begin
  if v_club is null or not (private.is_member(v_club) and private.has_module(v_club, 'competitions')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
  select e.id, e.minute, e.kind, e.side, e.points,
         case when p.id is null then null else p.first_name || coalesce(' ' || left(p.last_name, 1) || '.', '') end,
         case when o.id is null then null else o.first_name || coalesce(' ' || left(o.last_name, 1) || '.', '') end,
         e.note, e.created_at
    from public.game_events e
    left join public.players p on p.id = e.player_id
    left join public.players o on o.id = e.player_out_id
   where e.game_id = p_game
   order by e.minute, e.created_at;
end;
$$;
revoke execute on function public.game_live(uuid) from public, anon;
grant execute on function public.game_live(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 6. Pizarra táctica
-- ---------------------------------------------------------------------
create table public.tactic_boards (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  -- {"pieces": [{"id","team","label","x","y"}], "arrows": [{"x1","y1","x2","y2"}]} with x, y in 0–100.
  data       jsonb not null default '{"pieces": [], "arrows": []}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 60000),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (club_id, id)
);
create index tactic_boards_club_idx on public.tactic_boards (club_id, updated_at desc);
create trigger tactic_boards_set_updated_at before update on public.tactic_boards
  for each row execute function private.set_updated_at();
create trigger tactic_boards_prevent_club_change before update of club_id on public.tactic_boards
  for each row execute function private.prevent_club_change();

alter table public.tactic_boards enable row level security;
create policy "tactic_boards: staff" on public.tactic_boards
  for all to authenticated
  using (private.has_module(club_id, 'training') and (private.is_staff(club_id) or private.has_permission(club_id, 'competitions.manage')))
  with check (private.has_module(club_id, 'training') and (private.is_staff(club_id) or private.has_permission(club_id, 'competitions.manage')));

revoke all on public.tactic_boards from public, anon, authenticated;
grant select, delete on public.tactic_boards to authenticated;
grant insert (id, club_id, name, data) on public.tactic_boards to authenticated;
grant update (name, data) on public.tactic_boards to authenticated;
grant all on public.tactic_boards to service_role;

revoke execute on function private.is_staff(uuid) from public, anon;
revoke execute on function private.coaches_player(uuid, uuid) from public, anon;
revoke execute on function private.valid_scores(jsonb) from public, anon;
revoke execute on function private.evaluation_published_at() from public, anon, authenticated;
-- Used inside policies and checks, so the signed-in role needs them.
grant execute on function private.is_staff(uuid) to authenticated;
grant execute on function private.coaches_player(uuid, uuid) to authenticated;
grant execute on function private.valid_scores(jsonb) to authenticated;

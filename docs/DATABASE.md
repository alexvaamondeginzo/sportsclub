# Base de datos de MAGMA (fase 2)

Estado: **diseñada y probada en local, sin aplicar a ningún proyecto de Supabase.**
Proyecto independiente: no comparte nada con la app de Auria.

## Cómo está organizada

| Migración | Qué crea |
| --- | --- |
| `0100_foundation` | Extensión `pgcrypto`, esquema `private` (no expuesto por la API), utilidades comunes |
| `0200_platform` | `profiles`, `platform_admins`, `roles`, `permissions`, `role_permissions`, `modules`, `plans`, `plan_modules` + datos de referencia |
| `0300_clubs_and_membership` | `clubs`, `club_branding`, `club_subscriptions`, `club_modules`, `club_members`, `invitations`, `seasons`; funciones `is_member`, `has_role`, `has_permission`, `has_module`; RPC de plataforma |
| `0400_catalogs` | `categories`, `levels`, `venues`, `courts` |
| `0500_people` | `players`, `player_guardians`, `consents`, `coach_profiles`, `groups`, `group_players`, `group_coaches`, `coach_hours`; invitaciones |
| `0600_training` | `training_schedules`, `training_sessions`, `session_rsvps`, `attendance`; `generate_sessions` |
| `0700_treasury` | `fee_plans`, `player_fee_plans`, `charges`, `payments`, vista `player_balances`; `generate_monthly_charges` |
| `0800_comms` | `announcements`, `announcement_targets`, `push_subscriptions`; `post_announcement` |
| `0900_audit` | `audit_log` y disparadores de auditoría |
| `1000_hardening` | Permisos finales, columnas editables, bloqueo de cambio de `club_id` |
| `1100_app_context` (fase 4) | Funciones de lectura para la app: `am_platform_admin`, `my_clubs`, `my_club_context`, `platform_clubs`, `platform_invite_admin`, `club_member_list` |
| `1200_members_and_permissions` (fase 5) | Permisos por club (`club_role_permissions`), gestión de miembros, nuevo enlace de invitación y registro de actividad legible |
| `1300_players_crm` (fase 6) | Invitaciones de familia desde la ficha (con parentesco y opciones), consentimientos en la app o en papel (uno activo por tipo), `player_family`, `club_player_list`, `club_staff_members` |
| `1400_training` (fase 7) | Sesiones automáticas desde el horario (8 semanas), días sin entrenamiento (`club_closures`), plazo de aviso por club (`clubs.rsvp_close_hours`), sesiones cambiadas a mano (`customized`), horas del equipo técnico al pasar lista, lecturas `club_sessions` y `session_roster`, y el trabajo diario |
| `1500_treasury` (fase 8) | Ajustes de tesorería por club (`treasury_settings`: cargos automáticos, día de vencimiento, inicio de temporada, datos del recibo e IBAN), cargos de cualquier periodicidad, estado del cargo solo mediante pagos o funciones, pagos inmutables y numerados, cargos sueltos en bloque, lecturas para el panel |
| `1600_branding` (fase 9) | Bucket público `club-assets` para logotipos (PNG, JPG o WebP, máx. 1 MB; sin SVG), escritura solo por la administración de cada club y dentro de su carpeta; el logotipo tiene que estar en la carpeta del club; `white_label` (sin «Con SportsClub»), que solo cambia la plataforma con `set_club_white_label`; `my_club_context` lo incluye |
| `1700_announcements` (fase 10) | Avisos: quién ha leído cada uno (`announcement_reads`, cada persona marca los suyos), destinatarios previstos (`announcement_audience`), avisos fijados, `my_announcements`, `my_unread_announcements`, `announcement_readers`, `mark_announcement_read` |
| `1800_bookings` (fase 10) | Reservas de pistas (módulo premium): normas por club (`booking_settings`), `court_bookings` con restricción de exclusión (dos reservas nunca se solapan), los entrenamientos bloquean su pista, `book_court`, `cancel_booking`, `court_day` (sin nombres ajenos), `my_bookings`; permiso `bookings.manage` |
| `club_site` (fase W2, `20261118000100`) | **Desde R1 sin pantallas, salvo `club_sites.hero_path` (foto de portada de «Inicio», en Ajustes del club); las tablas se conservan con sus datos hasta decidir borrarlas.** Era la web pública de cada club: `club_sites` (publicada o no, portada, secciones en orden, «quiénes somos» en español e inglés, redes, inglés activado, solicitudes activadas; se crea sola con cada club), `site_posts` (noticias con dirección única por club, borradores sin `published_at`, foto de portada en la carpeta del club), `sponsors` (principal, oro, colaborador; logotipo en la carpeta del club), `trial_requests` (solicitudes de prueba: nueva, contactada, prueba fijada, alta, lista de espera, descartada), `groups.capacity` y `groups.show_on_site`. `submit_trial_request` (solo el servidor): club y web públicos, grupo del club, lista de espera si el grupo está lleno, máximo 5 por hora por IP (cifrada) y 100 por hora por club. Las solicitudes se borran un año después de cerrarse y nunca duran más de dos. Permiso `site.manage` (admin por defecto) |
| `brand_gnz` (`20261120000100`) | El plan único pasa a llamarse «MAGMA» (antes «SportsClub»); precios, módulos y suscripciones no cambian |
| `site_hero` (fase W2, `20261119000100`) | `club_sites.hero_path`: foto de portada de la web, solo en la carpeta del club (`<club>/hero-<marca de tiempo>.webp|jpg|png`). Quien tiene `site.manage` puede subir archivos `hero-` además de `news-` y `sponsor-` |
| `three_profiles` (R2, `20261123000200`) | Tres perfiles fijos: asistentes → entrenadores, rol `assistant` eliminado, permisos de entrenador a los valores de la plataforma en todos los clubes y ninguno personalizable |
| `club_sport` (R2, `20261123000300`) | `clubs.sport`: un deporte por club (fútbol, fútbol sala, baloncesto, voleibol, rugby, bádminton, pádel, tenis, atletismo, gimnasia). Se lee de la lista antigua `sports` cuando está claro; si no, queda vacío y lo elige la administración en Ajustes. `create_club` recibe `p_sport`; `my_club_context` lo devuelve |
| `player_trial_status` + `player_file` (R2, `20261123000400`/`0500`) | Estado de jugador «A prueba» (`trial`): sale en las listas y la asistencia de su grupo, pero no genera cuotas ni entra en la invitación en bloque hasta «Confirmar alta». `player_notes`: observaciones del entrenador; las leen y escriben el admin y los entrenadores del jugador (siempre en su nombre), las borra su autor o quien gestiona jugadores; las familias nunca las ven |
| `training_r3` (R3, `20261123000600`) | `add_trial_player`: quien pasa lista en la sesión añade a alguien que viene a probar (queda «a prueba», en el grupo y presente; nombre repetido → 23505). `session_roster` devuelve `trial`. `clubs.training_reminders` (correo «¿Vienes?» el día del entrenamiento, apagado por defecto). `cron_training_reminders`: a las 03:00 UTC, para las sesiones de ese día con la convocatoria abierta, una fila por jugador sin respuesta y por persona que responde por él (familia que gestiona y recibe avisos, o el propio jugador); cada envío queda en `private.training_reminders` para no repetirlo (se borra a los 60 días). `rsvp_link_info` / `rsvp_by_link`: leen y guardan la respuesta de un enlace firmado; solo `service_role` |
| `google_names` (`20261123000700`) | El perfil toma el nombre de `full_name` o, si no viene, de `name` (lo que manda Google al entrar con Google) |
| `sport_categories` (`20261123000800`) | Natación (`natacion`) como deporte. `private.sport_categories`: las categorías habituales de cada deporte en España, por edad. Un club con deporte y sin categorías las recibe solas (al crearse, al elegir deporte y, al aplicar la migración, los que ya existían); `load_sport_categories` (admin) añade las que falten sin tocar las propias |
| `competitions` (`20261124000100`) | R5. Módulo `competitions` (en el plan) y permiso `competitions.manage` (administración y entrenadores). `games` (partidos: rival, casa/fuera, fecha, equipo, estado `game_status`, resultado obligatorio si está jugado) y `game_players` (convocado, titular, minutos, goles/puntos, asistencias, tarjetas). `meets` (competiciones; piscina de 25 o 50 m en natación) y `meet_results` (una marca por deportista y prueba: tiempo en ms o distancia en cm). Calendario y resultados para todo el club; filas de cada jugador solo para quien puede verlo (`can_see_player`) |
| `brand_magma` (`20261124000200`) | El plan único pasa a llamarse «MAGMA» y queda sin precio (`monthly_price_cents` null) mientras se decide cómo se vende |
| `gym_scores` (`20261124000300`) | Gimnasia: `meet_results.score_milli` (nota en milésimas; más es mejor). Cada marca es tiempo, distancia o nota, solo una |
| `volcano` (`20261125000100`) | Volcano, el asistente. Módulo `volcano` (en el plan, encendido en todos los clubes; la plataforma lo apaga por club). `volcano_chats`: conversaciones de cada persona (`user_id`, `club_id` o null para la consola de la plataforma, título, mensajes en jsonb con tope de 512 KB). RLS: solo su dueño las lee, crea, cambia y borra; crear o escribir exige `private.can_use_volcano` (miembro con el módulo, o plataforma si el club es null). Ni la dirección del club ni la plataforma las ven. No cambian de dueño ni de club. `cron_cleanup` borra las que llevan 30 días sin uso. `rate_limit` acepta `volcano` (mensajes al día) y `volcano_burst`. `export_my_data` las incluye |
| `consent_kinds` (`20261125000150`) | Dos consentimientos más: `travel` (viajes y desplazamientos) y `health` (datos de salud) |
| `records_and_protection` (`20261125000200`) | Fase 1 (Cabildo). Ficha: `players.sex`, `municipality`, `adapted`. `player_care`: contacto de emergencia y salud (alergias, enfermedades, medicación); la salud solo con el consentimiento `health` en vigor (retirarlo la borra); lo ven directiva, entrenadores del jugador y familia; auditoría sin contenido. `club_documents` + bucket privado `club-files` (`<club>/<uuid>.<ext>`, 10 MB, PDF o imagen): documentos de jugador, miembro, club o gasto con caducidad; el archivo se lee exactamente cuando su fila. Protección de menores: `clubs.protection_delegate` (directiva o entrenador activo), contacto, `certificate_months`; `protection_requests` (las lee quien pidió y el delegado, o la directiva sin delegado activo) y `protection_notes` (solo el delegado); `protection_contact`, `protection_request_author`, `protection_handler_emails` (servidor). `expenses` con factura y línea de subvención. `season_report(club, desde, hasta)`: cifras de la memoria (deportistas por sexo, categoría y municipio; actividad; competición; protección; cuentas si hay acceso a pagos) |
| `fantasy` (`20261126000100`) | Módulo `fantasy` (en el plan). `fantasy_profiles` (alias único y dorsal por jugador) y `fantasy_positions` (historial; una posición nueva vale desde ahora y solo una vez cada 30 días). `private.fantasy_breakdown` calcula los puntos de fútbol y fútbol sala; `fantasy_standings(deporte, categoría)` da la clasificación entre clubes (solo alias y club, jornadas cerradas) y `fantasy_player_games(jugador)` los partidos puntuados de un jugador. Ver `docs/FANTASY.md` |
| `institutions` (`20261126000200`) | Fase 2 (Cabildo). Tablas de **institución** (llevan `institution_id`, no `club_id`): `institutions` (Cabildo, ayuntamiento…; `subsidy_keyword` para encontrar los gastos imputados a sus subvenciones), `institution_members` (administración o personal técnico; nunca se queda sin administración), `institution_invitations` (equipo o cuenta de un centro; token con hash, 14 días, correo confirmado y que coincida). `club_institution_links`: la directiva del club vincula (es la autorización) y desvincula; al desvincular se borran sus franjas. Instalaciones: `facilities` → `facility_spaces` → `facility_slots` (franja semanal para un club vinculado o un uso con nombre; dentro del horario; nunca se solapan, error `23P01`). Juegos Escolares: `schools` y `school_members`, `school_editions` (borrador, inscripción, en juego, terminada), `school_competitions` (deporte, categoría, modalidad, puntos), `school_teams` (de un centro o de un club; solo cuántas chicas y chicos, sin nombres; el centro o club inscribe mientras está abierta y puede retirarse, solo la institución acepta), `school_matches`. Funciones: `create_institution`, `platform_institutions`, `institution_invite`, `accept_institution_invitation`, `my_institution_places`, `institution_clubs`, `institution_people`, `institution_report(institución, desde, hasta)` (solo cifras de clubes vinculados, por meses completos; cualquier cifra de 1 o 2 personas sale como `-1`, «<3»; «otro» va con «sin indicar»). Desvincular retira también sus equipos escolares. La palabra de subvenciones solo la pone la plataforma |
| `stickers` (`20261127000100`, `20261127000200`) | Módulo `stickers` (en el plan) y consentimiento `stickers`. `players.photo_path` (bucket privado `player-photos`). `sticker_cards` (catálogo común: clubes, jugadores del Fantasy, estadios y especiales; `of_club_id` es el club del cromo), `sticker_packs` (un sobre por jugador y semana, con su nivel 1–5 según la jornada), `sticker_pack_cards` y `sticker_collection`. `sticker_open_pack` y `sticker_album`. Ver `docs/CROMOS.md` |
| `families` (`20261128000100`, `20261128000200`) | Fase 3 (familias). Avisos al móvil: políticas y permisos de `push_subscriptions` (cada persona, sus dispositivos) y funciones solo de servidor `session_push_recipients` y `callup_push_recipients` (familias que reciben comunicaciones y la cuenta del propio jugador). Calendario: `calendar_feeds` (un enlace por persona y club, solo el hash), `rotate_calendar_feed`, `calendar_feed_events(token)` (solo servidor; sus jugadores por nombre de pila, 30 días atrás a 6 meses). Inscripción online: `clubs.registrations_open` y `registration_note`, `registration_requests` (sin datos de salud; una persona menor la inscribe siempre su familia), `registration_form` y `submit_registration` (solo servidor, límite por dirección y por club), `approve_registration` (ficha, grupo, consentimientos marcados con el método nuevo `online` e invitación, en una transacción). Carnet: `player_cards` (versión), `renew_player_card`, `verify_player_card` (solo servidor; nombre, primer apellido, club, categoría y temporada) |
| `1900_tournaments` (fase 10) | Torneos (módulo premium): individual o parejas; eliminatoria, liguilla, grupos + eliminatoria y americano; `enter_tournament` (familias, con cuota en Tesorería), `update_entry`, `withdraw_entry`, `set_tournament_status`, `save_draw` (el sorteo lo calcula la app), `record_result` / `clear_result` (el ganador avanza solo), `tournament_entry_list` (nombres cortos para otras familias); permisos `tournaments.manage` y `tournaments.results` |

## Las cinco reglas de aislamiento

1. **`club_id NOT NULL`** en todas las tablas de club.
2. **Claves foráneas compuestas `(club_id, id)`**: la base de datos rechaza unir filas de dos clubes, aunque lo intente el propietario de la base de datos.
3. **RLS en todas las tablas**, con funciones en `private` (`SECURITY DEFINER`, `search_path` vacío).
4. **Ninguna fila cambia de club** (disparador `*_prevent_club_change` en cada tabla de club).
5. **Permisos explícitos.** El proyecto se crea con *Automatically expose new tables* desactivado, y la migración `1000_hardening` concede a mano lo necesario. Las pruebas pasan con la opción activada y desactivada. **`anon` no tiene ningún privilegio**; `authenticated` solo puede editar columnas concretas donde una fila mezcla datos editables y protegidos.

## Roles y permisos

Un rol es un paquete de permisos. `role_permissions` guarda los **valores por defecto** de la plataforma; cada club tiene su propia copia en `club_role_permissions` (fase 5), que se crea al dar de alta el club y que el administrador puede ajustar. `private.has_permission` y `my_club_context` leen la copia del club.

**Desde R2 (noviembre 2026) hay tres perfiles fijos**: Administrador (`admin`), Entrenador (`coach`) y Jugador / familia (`guardian` y `player`, separados por dentro por la protección de los menores). El rol `assistant` ya no existe (migración `20261123000200_three_profiles`: cada asistente pasó a entrenador con sus grupos, horas y perfil). Ningún rol es personalizable (`roles.customizable = false`), así que `set_role_permission` y `reset_role_permissions` responden 22023 y no hay pantalla de permisos. Lo de abajo describe los límites que siguen en la base de datos.

Límites de la personalización (en la base de datos, no solo en la interfaz):

- Solo se pueden cambiar los roles marcados `roles.customizable` (desde R2, ninguno).
- Solo se pueden conceder permisos marcados `permissions.assignable`. `club.manage`, `members.manage` y `audit.read` son **exclusivos del administrador**: nadie puede darse más poder a sí mismo ni a otros.
- El **administrador tiene siempre todos los permisos**, diga lo que diga la tabla, para que un club no pueda bloquearse.
- Tutores y jugadores no reciben permisos generales; lo que ven sale de la propiedad (sus datos y los de sus hijos).

Valores por defecto:

| Permiso | admin | coach | assistant |
| --- | :-: | :-: | :-: |
| `club.manage`, `members.manage`, `audit.read` | ✔ | | |
| `players.read.all`, `players.write` | ✔ | | |
| `players.read.assigned` | ✔ | ✔ | ✔ |
| `coaches.manage`, `groups.manage` | ✔ | | |
| `groups.roster.assigned` | ✔ | ✔ | |
| `training.manage.all` | ✔ | | |
| `training.manage.assigned` | ✔ | ✔ | |
| `attendance.record.all` | ✔ | | |
| `attendance.record.assigned` | ✔ | ✔ | ✔ |
| `treasury.read.all`, `treasury.write` | ✔ | | |
| `comms.send.all` | ✔ | | |
| `comms.send.assigned` | ✔ | ✔ | |

`player` y `guardian` no tienen permisos de club: lo que ven sale de la propiedad (su ficha, sus tutelados). Por defecto los entrenadores no ven la tesorería; un club puede permitírselo.

El superadministrador de plataforma **no ve datos de clubes** por la API: gestiona clubes, planes y módulos mediante RPC (`create_club`, `set_club_status`, `set_club_module`). En la auditoría solo ve entradas de nivel plataforma.

## Funciones (RPC) para la app

| Función | Quién | Qué hace |
| --- | --- | --- |
| `create_club(name, slug, admin_email, plan, timezone)` | Superadmin | Crea el club, su marca, la suscripción (los módulos siguen al plan) y la invitación del primer admin. Devuelve el token una sola vez |
| `set_club_status`, `set_club_module` | Superadmin | Suspender/activar clubes y módulos |
| `create_invitation(club, email, role, player_ids)` | Quien tenga `members.manage` | Devuelve el token (la app lo envía por correo). Solo se guarda su hash |
| `accept_invitation(token)` | Usuario con correo **confirmado** e igual al invitado | Crea la membresía y, si es tutor, lo enlaza a sus tutelados. Un solo uso, caduca a los 7 días |
| `club_staff(club)` | Cualquier miembro | Lista de staff con nombres |
| `generate_sessions(club, desde, hasta)` | Quien gestione los entrenamientos de ese grupo | Crea las sesiones del horario semanal en la zona horaria del club, saltando días sin entrenamiento y horas ya pasadas. Idempotente. Normalmente no hace falta: guardar un horario ya crea 8 semanas |
| `save_session(club, sesión, grupo, día, inicio, fin, sede, pista, entrenador, nota)` | `training.manage.all`, o `.assigned` en sus grupos | Crea una sesión extra o cambia una (en la zona horaria del club). Una sesión cambiada a mano ya no la mueve el horario |
| `club_sessions(club, desde, hasta)` | Según RLS | Sesiones visibles con grupo, lugar, entrenador y recuentos (plantilla, avisos de que no van, lista pasada) y si quien llama puede gestionarla o pasar lista |
| `session_roster(sesión)` | Quien pueda pasar lista o gestionar esa sesión | Jugadores del grupo con su aviso y su asistencia |
| `cron_generate_sessions()` | Solo `service_role` (el trabajo diario) | Mantiene 8 semanas de sesiones por delante en todos los clubes |
| `generate_monthly_charges(club, mes, día_vencimiento)` | `treasury.write` | (Fase 2, se mantiene) Crea las cuotas mensuales del mes. La app usa `generate_charges` |
| `generate_charges(club, día)` | `treasury.write` | Crea los cargos del periodo que contiene ese día (por defecto, hoy en la zona del club) para todas las cuotas asignadas: mensuales, trimestrales y anuales (por temporada) y de pago único. Idempotente |
| `cron_generate_charges()` | Solo `service_role` | El trabajo diario: lo mismo en los clubes con cargos automáticos |
| `create_charges(club, jugadores, concepto, tipo, importe, vencimiento, nota)` | `treasury.write` | Un cargo suelto a varios jugadores del club a la vez |
| `void_charge(cargo, waived\|cancelled, motivo)`, `reopen_charge(cargo)` | `treasury.write` | Perdonar lo pendiente, anular un cargo sin pagos o volver a cobrarlo |
| `club_charges`, `club_payments`, `treasury_summary`, `treasury_debtors` | Según RLS | Cargos y pagos con nombres, totales del panel y morosos. Las familias solo ven lo suyo; los entrenadores, nada |
| `post_announcement(club, título, cuerpo, destinatarios)` | `comms.send.*` | Crea el aviso y sus destinatarios en una sola operación |
| `my_clubs()` | Cualquier usuario | Sus clubes (también los suspendidos, marcados) con sus roles |
| `my_club_context(slug)` | Miembro activo | Roles, permisos, módulos y marca del club en una sola consulta; `NULL` si no es miembro (la app responde 404) |
| `am_platform_admin()` | Cualquier usuario | Si es superadmin (para la interfaz) |
| `platform_clubs()` | Superadmin | Clubes con recuentos agregados, sin datos personales de sus miembros |
| `platform_invite_admin(club, email)` | Superadmin | Nueva invitación de administrador; anula las anteriores pendientes para ese correo |
| `club_member_list(club)` | `members.manage` | Miembros con nombre y correo |
| `club_member_detail(club, user)` | `members.manage` | Un miembro: roles, estado, alta y último acceso |
| `set_member_roles(club, user, roles)` | `members.manage`, nunca sobre uno mismo | Fija los roles de staff (admin, entrenador, asistente); los de tutor y jugador no se tocan aquí |
| `set_member_status(club, user, estado)` | `members.manage`, nunca sobre uno mismo | Suspende o reactiva todos sus roles |
| `remove_member(club, user)` | `members.manage`, nunca sobre uno mismo | Quita a la persona del club (todos sus roles); queda en la auditoría |
| `leave_club(club)` | Cualquier miembro | Salir del club. El último administrador no puede |
| `regenerate_invitation(invitación)` | `members.manage` | Anula una invitación pendiente y devuelve un enlace nuevo |
| `club_permission_matrix(club)` | Cualquier miembro | Roles × permisos: activo, por defecto y si se puede cambiar |
| `set_role_permission`, `reset_role_permissions` | `members.manage` | Cambia un permiso de un rol personalizable, o lo devuelve a los valores por defecto |
| `club_activity(club, antes_de, límite)` | `audit.read` | Registro de actividad de miembros, invitaciones, permisos y ajustes, con nombres |
| `invite_family(club, jugador, correo, rol, parentesco, gestiona, avisos)` | `players.write` y módulo de jugadores | Invitación de tutor (o del propio jugador adulto) vinculada a una ficha; sustituye la pendiente para esa persona y jugador |
| `invite_pending_families(club, solo_contar, límite)` | `players.write` y módulo de jugadores | Invita de golpe a las familias que faltan: jugadores activos con correo, sin familia vinculada ni invitación abierta. Hermanos con el mismo correo → una invitación; mayores de 18 → invitación propia. `solo_contar` no escribe nada (para el aviso de la lista). Máx. 200 por llamada |
| `player_family(club, jugador)` | Quien pueda ver al jugador | Tutores y cuenta propia; las invitaciones pendientes solo para `players.write`. **Un tutor solo se ve a sí mismo**, no los datos de contacto de los otros tutores |
| `club_player_list(club)` | Según RLS | Jugadores visibles con sus grupos y número de tutores |
| `club_staff_members(club)` | `groups.manage` | Equipo técnico con su id de miembro, para asignarlo a grupos |

Las membresías solo nacen al aceptar una invitación o con `set_member_roles` (sobre alguien que ya es miembro): no hay política de inserción directa. El club nunca se queda sin un administrador activo (disparador `protect_last_admin`).

## Datos personales (RGPD)

- Sin DNI, sin campos médicos y sin texto libre sin propósito en las fichas.
- Consentimientos versionados y revocables (`consents`); un consentimiento solo puede revocarse, nunca reescribirse.
- La auditoría guarda valores completos en membresías, módulos y dinero, pero **solo nombres de campos** cuando cambian datos de jugadores e invitaciones.

## Pruebas

```bash
# Con PostgreSQL 15+ y pgTAP locales (lo usado en esta fase)
PGHOST=... PGPORT=... PGUSER=... scripts/test-db.sh

# En la fase 3, con la Supabase CLI (Docker): supabase test db
```

`supabase/test-harness/` contiene un sustituto mínimo de lo que Supabase ya trae (roles, `auth.users`, `auth.uid()`), solo para ejecutar las pruebas fuera de Supabase. No es una migración.

Resultado actual: **20 ficheros, 433 pruebas, todas en verde** (PostgreSQL 16 y 17, en CI). Cubren:

- **Guardas de estructura.** RLS en todo, `club_id` obligatorio, nada para `anon`, funciones seguras.
- **Aislamiento genérico.** Recorre todas las tablas con `club_id` como cada rol del otro club. Una tabla nueva queda cubierta sin escribir otra prueba.
- **Escrituras cruzadas e intentos de mezclar clubes.**
- **Permisos de cada rol.**
- **Módulos desactivados y plataforma.**
- **Invitaciones.** Correo distinto, sin confirmar, reutilización, caducidad y revocación.
- **Generación de sesiones y cuotas, pagos y saldos.**
- **Auditoría y suspensión de clubes.**
- **Funciones de lectura de la app** (fase 4): cada una devuelve solo datos de las membresías de quien la llama.
- **CRM de jugadores** (fase 6): invitaciones de familia (quién puede, vinculación, opciones), un tutor ve solo a sus hijos y no los contactos de otros tutores, consentimientos (quién los da y cómo, uno activo por tipo, nunca se reescriben, historial), un entrenador lista solo los jugadores de sus grupos.
- **Entrenamientos y asistencia** (fase 7): días sin entrenamiento que cancelan y restauran sesiones, horarios que generan y mueven solo las sesiones no tocadas a mano, sesiones extra solo en los grupos propios, plazo de aviso del club, sesiones completadas solo cuando ya han empezado, horas del entrenador una vez por sesión (y que desaparecen si se cancela), quién ve la lista y que el trabajo diario no lo puede llamar nadie desde la app.
- **Avisos** (fase 10): a quién llega cada aviso, que un entrenador solo escriba a sus grupos, no leídos, marcar como leído solo lo propio y lo que se puede leer, quién lo ha leído solo para quien lo envía, fijar solo con `comms.send.all`.
- **Reservas** (fase 10): sin módulo no hay reservas, horario, franjas, duración, antelación, máximo por persona, solapes imposibles, entrenamientos que bloquean, nombres ocultos, bloqueos solo del club, plazos de anulación, normas solo del club.
- **Torneos** (fase 10): borradores invisibles, inscripción de familias solo de sus jugadores y una vez, cuota en Tesorería y su anulación al darse de baja, nombres cortos, sorteo solo con inscripciones del torneo y una sola vez, resultados solo del club y entrenadores, ganador que avanza, partidos anteriores protegidos, torneo cerrado.
- **Marca propia** (fase 9): bucket público y sin SVG, subir solo a la carpeta del propio club y sin subcarpetas, entrenadores y otros clubes sin acceso, logotipo solo de la carpeta propia, `white_label` solo desde la plataforma.
- **Tesorería** (fase 8): ajustes (quién los lee y cambia, IBAN válido), cargos por periodicidad y temporada, que no se dupliquen, que una asignación terminada no se cobre, que nadie marque un cargo como pagado a mano, pagos que no superan lo debido, numeración de recibos, pagos inmutables, perdonar, anular y reabrir, cargos en bloque solo a jugadores del club, y quién ve qué.
- **Web del club** (fase W2, `019`): solo `site.manage` cambia la web, las noticias, los patrocinadores y las solicitudes; un entrenador y otro club, nada; nadie anónimo lee las tablas; las rutas de fotos solo en la carpeta del club; `submit_trial_request` rechaza clubes sin web publicada, grupos de otro club y el exceso de solicitudes, y pone en lista de espera con el grupo lleno; limpieza de solicitudes antiguas.
- **Correo** (fase 12): los destinatarios de un aviso son exactamente quienes lo ven en la app, menos su autor y las familias sin comunicaciones; solo el servidor puede pedir la lista.
- **Seguridad y privacidad** (fase 11): límites de uso (máximo, por persona y acción, solo acciones conocidas), descargar mis datos (lo propio y nada de otras familias, y nada tras salir del club), borrar la cuenta (bloqueos de único administrador, invitaciones borradas) y cada hallazgo de la revisión independiente.
- **Miembros y permisos por club** (fase 5): copia de permisos por club, límites de la personalización, que un cambio afecte solo a ese club, nadie se cambia a sí mismo, el último administrador no puede irse, suspender corta el acceso, quitar deja rastro, nuevo enlace de invitación y registro de actividad solo para administradores.

## Fallos que encontraron las pruebas (ya corregidos)

1. Un entrenador no podía crear un aviso con `insert … returning`: la política de lectura no veía la fila recién insertada. Se comprueba el autor en la propia fila y se añade `post_announcement`.
2. Tras esa corrección, un autor seguía leyendo sus avisos con el club suspendido. Ahora se exige además membresía activa.

Encontrados en la revisión manual posterior (con prueba añadida):

3. `accept_invitation` aceptaba correos sin confirmar.
4. El superadmin podía leer en la auditoría datos de miembros y pagos de los clubes.

Encontrados en la revisión independiente de la fase 11 (otro agente, sobre una copia de la base de datos; todos con prueba en `017`):

5. *(Alto)* «Descargar mis datos» entregaba la ficha de un niño a un tutor ya quitado del club. Ahora solo con vínculo activo, y al salir de un club se borran los vínculos de tutor y de cuenta propia.
6. Redirección abierta tras el login con rutas como `/.//otro-sitio` (la ruta normalizada se vuelve a comprobar).
7. Un logotipo con `%2e%2e` en la ruta podía hacer leer otros archivos de Storage con la clave de servidor. Ruta con forma exacta y lectura por URL pública.
8. Un entrenador podía cambiar sus horas o hacerlas pasar por automáticas, y pasar lista de una sesión futura le sumaba horas. Ahora solo añade las suyas, y las automáticas llegan cuando la sesión ha empezado.
9. Con `tournaments.manage` se podían crear cargos de cualquier importe. Poner precio de inscripción exige `treasury.write`; el autor del torneo es siempre quien lo crea.
10. Con `players.write` alguien podía invitarse a sí mismo como tutor y ver la tesorería de esa familia. Ya no hay autoinvitaciones de familia.
11. Borrar un pago reutilizaba su número de recibo, y los cargos se podían borrar. Contador que solo sube; los cargos no se borran.
12. Un consentimiento o una invitación retirados se podían reactivar. La retirada es definitiva.
13. Un miembro suspendido podía volver aceptando una invitación pendiente. Suspender anula sus invitaciones y nadie levanta su propia suspensión.
14. Un entrenador podía fijar avisos o fecharlos a su gusto al crearlos. Fecha del servidor y fijar solo con `comms.send.all`.
15. Los límites de uso solo estaban en la app. Ahora también en la base de datos.

Índices añadidos en la fase 11 tras revisar las claves foráneas y las consultas de cada pantalla: asistencia y respuestas por jugador, inscripciones por jugador y pareja, cargos por cuota, horarios por grupo, sesiones por entrenador, avisos por autor y destinatarios por grupo y jugador.

## Recordatorios de pago (automatización A)

Migración `20261121000100_payment_reminders`. El cron nocturno (`/api/cron/daily`), después de crear los cargos del periodo:

- `cron_payment_reminders()` decide qué cargos pendientes necesitan aviso: 3 días antes del vencimiento, a los 3 y a los 10 días de retraso (ventanas de varios días, así una noche sin cron se recupera). Cada etapa se envía una sola vez y nunca hacia atrás; queda anotada en `private.charge_reminders`. Reciben el aviso los familiares vinculados con «recibe comunicaciones» y la cuenta del propio deportista, con correo confirmado. Un correo por familia con todos sus cargos.
- `cron_treasury_digest()` los lunes (hora del club) manda a administradores y roles con `treasury.write` un resumen: atrasados, lo que vence esa semana y recordatorios enviados. Una vez por club y semana (`private.treasury_digests`).
- Se activan o desactivan por club en Pagos › Ajustes (`treasury_settings.payment_reminders`, activado por defecto). Si el correo no está configurado, el cron no llama a estas funciones, para no marcar como enviado nada que no salió.
- Las dos funciones solo las ejecuta el servidor (`service_role`); las tablas de registro están en el esquema `private`. El registro se borra pasado un año (`cron_cleanup`).
- Pruebas: `supabase/tests/021_payment_reminders.test.sql` y `tests/unit/email.test.ts`.

## MAGMA for VIP Clubs (solicitudes desde la página de inicio)

Migración `20261122000100_vip_leads`. La mitad derecha de la página de inicio es para clubes que quieren una web 100 % a medida: dejan club, deporte, localidad, nombre, correo y WhatsApp.

- `vip_leads` guarda las solicitudes (el teléfono, solo dígitos con prefijo, como lo necesitan los enlaces de WhatsApp). Nadie inserta directamente: el servidor valida el formulario y llama a `submit_vip_lead()` con la clave de servicio; la función limita a 5 por hora desde una conexión y 200 por hora en total.
- Solo los administradores de la plataforma las leen y cambian su estado (nueva, contactado, cliente, descartado), en la consola `/platform`.
- Cada solicitud manda un correo a `LEADS_EMAIL` (por defecto avlab.main@gmail.com), con «Responder» dirigido al club y un botón que abre WhatsApp con un primer mensaje personalizado ya escrito.
- Pruebas: `supabase/tests/022_vip_leads.test.sql`, `tests/unit/vip-lead.test.ts`, `tests/e2e/phasevip-home.spec.ts`.

## Instituciones (fase 2)

- Quién ve qué: el equipo de la institución ve todo lo suyo; un centro ve su cuenta, las ediciones abiertas, los equipos y el calendario de su institución; la directiva de un club vinculado, lo mismo para su club. Un club ve sus propias franjas y la instalación donde están, nunca las de otros clubes.
- El panel nunca lee nombres: `institution_report` agrega en el servidor y oculta las celdas pequeñas. La institución tampoco puede leer `players` ni ninguna tabla del club: solo la función.
- `supabase/tests/033_institutions.test.sql` (73 pruebas): alta, invitaciones, vínculo, panel sin nombres, franjas (solape, horario, club no vinculado), centros y Juegos Escolares (inscribir, aceptar, plazo, retirar, resultados) y desvincular.

## Familias (fase 3)

- `supabase/tests/034_families.test.sql` (37 pruebas): dispositivos propios, destinatarios de avisos, calendario (hash, grupos propios, nombre de pila, enlace nuevo anula el viejo), inscripción (cerrada, menor que se inscribe solo, grupo de otro club, nadie salvo el servidor la envía, solo quien edita jugadores aprueba, aprobación completa y una sola vez) y carnet (familia, renovar anula el QR viejo, datos mínimos).

## Deportes (fase 4)

Migración `20261129000100_sports.sql`:

- **Lucha canaria** como deporte (clubes, Juegos Escolares y sus seis categorías).
- **Fichas por deporte** en `game_players`: baloncesto (`points_1/2/3`, `fouls`), rugby (`tries`, `conversions`, `penalty_goals`, `drop_goals`) y lucha canaria (`agarradas`, `eliminated`). En baloncesto y rugby la app guarda también los puntos del jugador en `goals`, para que las gráficas de la temporada sirvan igual.
- **`game_periods`**: marcador por cuartos (y prórrogas), sets o partes. Si se apuntan, el resultado final se calcula con ellos (en voleibol, sets ganados).
- **Sanciones por tarjetas**: `clubs.yellow_card_cycle` (2–10, por defecto 5). Las sanciones no se guardan: se calculan con las fichas (`src/modules/competitions/suspensions.ts`): ciclo de amarillas por competición, doble amarilla y roja directa, 1 partido cada una, cumplido en el siguiente partido jugado de esa competición y ese equipo.
- **`concussions`**: dato de salud. Lo ven quien gestiona la competición y la familia del jugador (o él mismo); solo lo escribe quien gestiona la competición. `private.concussion_return_on` aplica la guía de World Rugby para el rugby no profesional (21 días con el golpe como día 0 y alta médica; menores de 19, además 14 días sin síntomas; sin fecha de nacimiento, como menor) y un disparador impide convocar a quien sigue en el protocolo. La misma regla, en `src/modules/competitions/concussion.ts`.
- **Marcas**: `meet_results.wind_ms` (la app avisa con más de +2,0 m/s), `d_score_milli`, `e_score_milli` y `penalty_milli` (la nota tiene que ser D + E − penalización); relevos en `meet_relays` y `meet_relay_legs` (cuatro postas, nadie repite).
- **`qualifying_standards`**: las mínimas que fija el club (prueba, marca, y opcionalmente sexo, categoría, piscina y fecha límite).
- **`racket_ranking_matches(club)`**: los partidos jugados de los torneos que el que pregunta puede ver, con los jugadores de cada lado; el ranking Elo se calcula en la app (`src/modules/tournaments/ranking.ts`).
- `supabase/tests/035_sports.test.sql` (45 pruebas): lucha canaria, fichas y periodos (quién lee y escribe), ciclo de amarillas, conmociones (fechas, no convocar, quién ve), viento, D + E, relevos, mínimas y ranking.

## Entrenador (fase 5)

Migración `20261130000100_coach.sql`:

- **`exercise_templates`**: biblioteca base de MAGMA (91 ejercicios: 7 generales y 7 por deporte). Tabla global de solo lectura (en la lista de excepciones del test 001).
- **`exercises`**: los ejercicios propios de cada club. Los lee el cuerpo técnico; los añade quien gestiona entrenamientos; los cambia o borra su autor o la dirección.
- **`session_plan_items`**: el plan de cada sesión (parte, minutos, nombre, descripción). Se guarda una copia del ejercicio, así el plan no cambia si luego se edita la biblioteca. Lo leen y escriben los entrenadores del grupo de la sesión (y lo leen quienes pasan lista en ella).
- **`player_evaluations`**: una por jugador, temporada y trimestre; notas 1–5 por criterio en `scores` (`private.valid_scores`), comentario y estado `draft`/`published` (`published_at` lo pone un disparador). La escriben y leen los entrenadores del jugador (`private.coaches_player`) y la dirección; la familia solo la ve publicada.
- **`injuries`**: tipo, zona, fechas y notas. Dato de salud: entrenadores del jugador, dirección y su familia. `unavailable_players(club)` dice al resto del cuerpo técnico quién está lesionado y hasta cuándo, sin más detalle (para convocatorias y pasar lista).
- **`game_events`** y `games.live_started_at/live_ended_at`: el partido en directo. Escribe quien gestiona la competición; lo lee cualquier miembro del club, con nombres cortos («Lucía P.») a través de `game_live(game)`. Al terminar, la app rellena resultado y fichas con lo apuntado.
- **`tactic_boards`**: jugadas de la pizarra (fichas y flechas en coordenadas 0–100, como mucho 60 KB). Solo el cuerpo técnico.
- `supabase/tests/036_coach.test.sql` (41 pruebas).

## Pago online (Stripe Connect)

Migración `20261201000100_online_payments.sql`:

- **`club_payment_accounts`**: la cuenta conectada de cada club (`acct_…`, cuentas v2 con panel completo de Stripe; el club paga las comisiones de Stripe y es el comercio) y el estado de su capacidad de cobro con tarjeta. Solo la escribe el servidor; la lee la tesorería del club.
- **`clubs.online_payments_enabled`**: la directiva decide cuándo las familias ven «Pagar con tarjeta».
- **`online_payments`**: cada sesión de Stripe Checkout (recibo, importe, cuenta, estado `open`/`paid`/`failed`/`expired`/`paid_on_closed`). La crea el servidor; la ven la tesorería y la familia del jugador.
- **`record_online_payment()`** (solo el servidor, desde el webhook firmado): comprueba sesión, cuenta e importe y apunta el cobro en `payments` (método `online`, referencia = la sesión) una sola vez (índice único). Si el recibo se anuló mientras tanto, lo marca `paid_on_closed` para devolverlo desde Stripe.
- `supabase/tests/037_online_payments.test.sql` (20 pruebas).

## Alta directa y quién paga cada club

Migración `20261210000100_self_signup.sql`:

- `club_subscriptions.billing`: `self` (se dio de alta solo y paga con tarjeta), `institution` (lo paga una institución) o `invoice` (a medida, factura). También `signed_up_by` y `terms_accepted_at`. Los clubes ya vinculados a una institución pasan a `institution`; el resto, a `invoice`.
- `plans.trial_days` (30): días de prueba del alta directa. El precio sigue en `plans.monthly_price_cents` y `plans.is_public` abre o cierra el alta directa.
- `private.club_billing(club)`: modo, estado, fin de la prueba, si tiene tarjeta y `read_only` (solo clubes `self`: prueba o último mes pagado acabados hace más de 7 días sin pago). Va en `my_club_context` como `billing`; la app impide cambios al equipo del club en solo lectura (`authorizeClubAction`).
- `signup_club(nombre, dirección, deporte, zona horaria)`: cualquier persona con correo confirmado; crea el club en prueba con ella de administradora. Máximo 3 por persona. `club_slug_available` comprueba la dirección.
- `club_subscription(club)` (administradores), `platform_set_pricing`, `platform_set_billing` y `platform_billing` (plataforma).
- Stripe copia el estado de cada suscripción con `/api/stripe/billing` (solo toca clubes `self`); pagar pasa el club de `trial` a `active`.
- Pruebas: `supabase/tests/045_self_signup.test.sql` (20).

## Fotos y vídeos del equipo

Migración `20261209000100_photos.sql` (módulo `photos`, en el plan base; permiso `photos.manage`, de administración y entrenadores):

- `photo_albums`: álbum de un grupo (`group_id`) o de todo el club (`group_id` null), con título, fecha y descripción.
- `album_items`: fotos (`path` en el bucket privado `club-photos`, WebP; la miniatura está al lado con `-t.webp`) y vídeos como enlace `https` (`url`), nunca subidos. `hidden` + `hidden_reason` (`consent` o `request`). Máximo 500 por álbum.
- `photo_tags`: jugadores que salen en una foto. Un trigger impide etiquetar a quien no tiene el consentimiento `image_rights` en vigor; retirarlo oculta las fotos donde sale (`hidden_reason = 'consent'`).
- `photo_removal_requests`: la familia pide retirar una foto de su hijo; la foto se oculta en el momento. Con auditoría.
- Quién ve: un álbum de grupo, quien ve el grupo (`can_see_group`: dirección, sus entrenadores y las familias de sus jugadores); uno del club, todos los miembros. Las fotos ocultas, solo quien gestiona el álbum (`private.can_manage_album`: `photos.manage` y, o bien `club.manage`, o bien entrenar ese grupo).
- Funciones: `create_album`, `update_album`, `delete_album` (devuelve las rutas para borrar los ficheros), `add_album_photo` (devuelve la ruta donde subir; la app borra la fila si la subida falla), `add_album_video`, `delete_album_item`, `set_photo_tags`, `album_players` (quién se puede etiquetar y si tiene consentimiento), `request_photo_removal`, `restore_album_item` (vuelve a mostrarla sin las etiquetas de quien ya no tiene consentimiento), `club_albums` (con portada y recuentos) y `photo_removal_queue`.
- `orphan_club_photos`: ficheros sin su fila, que el cron diario borra por la API de Storage.
- Pruebas: `supabase/tests/044_photos.test.sql` (28).

## Domiciliación bancaria (SEPA)

Migración `20261208000100_sepa.sql` (módulo de pagos). La app no habla con el banco: genera el fichero de la remesa (pain.008.001.02, SEPA Core) y el club lo sube a su banca online.

- `treasury_settings.sepa_creditor_id` (identificador de acreedor, comprobado con mod-97 en la app) y `sepa_bic` (opcional; sin él el fichero lleva `NOTPROVIDED`). Hace falta también el IBAN del club.
- `payment_method` gana el valor `direct_debit` («Domiciliación»).
- `sepa_mandates`: jugador, titular, IBAN, referencia única por club, fecha de firma, si se firmó en la app, `active`/`revoked` y la fecha del primer cobro (decide FRST o RCUR). Un solo mandato en vigor por jugador. Con auditoría. Lo leen quien tiene `treasury.read.all` y la familia del jugador.
- `sepa_batches` (`generated` → `collected`, o `cancelled`) y `sepa_batch_items` (recibo, mandato, importe, FRST/RCUR, `included`/`returned`/`skipped` y el pago que generó).
- Funciones: `save_sepa_mandate` (club o familia que gestiona al jugador; sustituye el mandato en vigor; la familia recibe una referencia `MAGMA-AAMMDD-…`), `revoke_sepa_mandate`, `create_sepa_batch(club, cobro ≥ hoy+2, vencen hasta)` (recibos pendientes con mandato que no estén en otra remesa preparada), `cancel_sepa_batch`, `collect_sepa_batch` (un pago `direct_debit` por recibo, con su justificante; salta los que ya no están pendientes) y `return_sepa_item` (borra el pago y el recibo vuelve a pendiente).
- El fichero se genera en `src/modules/sepa/xml.ts` (texto al juego de caracteres SEPA, importes con punto, agrupado por FRST/RCUR).
- Pruebas: `supabase/tests/043_sepa.test.sql` (20) y `tests/unit/sepa.test.ts`.

## Tienda y equipaciones

Migración `20261207000100_shop.sql` (módulo de pagos):

- `shop_products`: prenda, precio, tallas (`text[]`, hasta 30), si se personaliza (nombre y dorsal) y si está a la venta. La escribe quien tiene `treasury.write`; la lee todo el club.
- `shop_orders`: jugador, prenda, talla, cantidad (1–10), personalización, precio unitario del momento, estado (`ordered` → `with_supplier` → `delivered`, o `cancelled`) y el recibo (`charge_id`).
- `place_order`: la familia que gestiona al jugador, el propio jugador o quien lleva los pagos; crea el recibo (`one_off`, vence en 7 días). `set_order_status`: el club mueve el estado; la familia solo cancela mientras está «pedido». Cancelar anula el recibo si no tiene pagos.
- `shop_supplier_list`: pedidos nuevos agrupados por prenda, talla y personalización.
- Pruebas: `supabase/tests/042_shop.test.sql` (18).

## Panel de la directiva

Migración `20261206000100_club_alerts.sql` (solo `club.manage`):

- `club_alerts(club)`: `absence` (en activo, 3 o más entrenamientos con lista pasada en 28 días y asistencia por debajo de 1/3, con el último día que vino), `debt` (recibos vencidos hace más de 30 días, por jugador), `document` (licencia, reconocimiento, seguro, DNI y certificado negativo que caducan en 30 días o ya caducaron; el último de cada tipo) y `registration` (inscripciones online sin revisar).
- `club_growth(club)`: jugadores en activo, al inicio de la temporada (mes de inicio de Pagos → Ajustes), altas y bajas de la temporada y del mes.
- Pruebas: `supabase/tests/041_club_alerts.test.sql` (11).

Migración `20261226000100_club_evolution.sql` (solo `club.manage`):

- `club_evolution(club)`: los últimos 12 meses (el actual incluido), por mes: jugadores en activo el último día del mes (hoy en el mes en curso), asistencias y plazas de los entrenamientos con lista pasada, y, si el club usa Pagos, lo cargado con vencimiento en el mes (sin anulados ni condonados) y lo cobrado en el mes. Lo pinta el Panel en «Últimos 12 meses»; antes de aplicar la migración el Panel simplemente no muestra las gráficas.
- Pruebas: `supabase/tests/046_club_evolution.test.sql` (7).

## Encuestas

Migración `20261205000100_polls.sql`. Una encuesta va siempre dentro de un aviso y hereda su público, su aviso al móvil y su correo.

- `announcement_polls` (pregunta, una o varias opciones, anónima o con nombres, `closes_at`), `poll_options` (2–10, sin repetir) y `poll_votes` (una fila por opción y cuenta).
- Los votos no se escriben ni se leen directamente (solo cada uno los suyos): `add_poll` (solo el autor del aviso), `vote_poll` (quien puede leer el aviso; cambia el voto mientras siga abierta), `close_poll` (autor o directiva), `poll_results` (recuentos visibles tras votar, al cerrar o siempre para autor y directiva; a ellos también el tamaño del público) y `poll_voters` (nombres, solo en encuestas con nombres y solo para autor y directiva).
- Pruebas: `supabase/tests/040_polls.test.sql` (22).

## Descuentos y plazos

> **Diciembre de 2026: los descuentos automáticos salen de la app** (`20261211000100_no_auto_discounts`). Cada club decide cómo cobra a cada familia con el importe propio de la ficha económica; las reglas se ponen a cero y la pantalla Pagos → Descuentos desaparece. Lo de abajo sigue en la base de datos, sin uso, y el pago a plazos funciona igual.

Migración `20261204000100_discounts.sql`:

- **Reglas del club** en `treasury_settings`: `sibling_second_pct`, `sibling_third_pct` y `large_family_pct` (0–100). No se suman: se aplica el mayor.
- **Hermanos** (`private.club_sibling_ranks`): jugadores en activo que comparten tutor (`player_guardians`) o el mismo correo de contacto, también a través de otro hermano. El mayor es el 1.º; después, por fecha de nacimiento.
- **Familia numerosa**: `players.large_family` y `players.large_family_until` (caducidad opcional del título).
- **Cuotas**: `fee_plans.discounts_apply` (si admite descuentos) e `installments` (1–12; solo anual y una vez). `player_fee_plans.installments` cambia los plazos de un jugador. Un `custom_amount_cents` manda sobre las reglas.
- **Recibos**: `charges.discount_cents`, `discount_reason` («Descuento hermanos (−10 %)»), `installment` e `installments`. Cada plazo es un recibo con su propio mes (`period`); el primero lleva los céntimos que sobran.
- `private.generate_charges_for` pasa a ejecutarse como propietario (lee tutores y ajustes para calcular descuentos); solo se llega a ella por `generate_charges` (comprueba `treasury.write`) y el trabajo diario.
- `club_discount_preview(club)`: quién es hermano de quién y el descuento de hoy, para la pantalla Pagos → Descuentos (`treasury.read.all`).
- `club_charges` devuelve además `discount_cents` y `discount_reason`.
- Pruebas: `supabase/tests/039_discounts.test.sql` (24).

## Seguridad de las cuentas

Migración `20261202000100_security.sql`:

- **`private.is_platform_admin()`**: está en `platform_admins`. Desde `20261212000100_no_mfa` ya no exige una sesión con segundo paso (`aal2`); **`platform_admin_status()`** devuelve `none` / `ok`.
- **`private.session_activity`** y **`touch_session()`**: última actividad de cada sesión (por `session_id` del JWT); devuelve `expired` tras 12 h sin uso para quien tiene permisos de dirección (`private.has_elevated_access`) o 30 días para el resto.
- **`private.known_devices`** y **`register_device()`**: hash con clave de cada navegador en el que ha entrado una persona (`first` / `known` / `new`), los 20 más recientes.
- **`private.anon_attempts`** y **`anon_rate_limit(bucket, max, window, count)`**: contador de intentos de visitantes sin cuenta (solo `service_role`); con `count = false` solo mira.
- Políticas explícitas «sin acceso» en `private.charge_reminders` y `private.treasury_digests`.
- `supabase/tests/038_security.test.sql` (18 pruebas) y una guardia nueva en `001_schema_guards`.

## Clubes de demostración (solo desarrollo)

`supabase/seed-demo.sql` crea tres clubes inventados con la web publicada: CD Atlántico (fútbol), Lucha Canaria Malpaís y Atletismo Jable (`/club/demo-…`). Grupos con plazas, horarios, un torneo para la cuenta atrás, noticias (una en borrador) y patrocinadores. Sin personas, jugadores ni dinero; correos `example.com`. Se niega a ejecutarse si no se pone antes `set sportsclub.allow_demo = 'yes'`, y no repite clubes que ya existen. Instrucciones y cómo borrarlos, en la cabecera del fichero.

## Pendiente para fases siguientes

- Aplicar las migraciones con la Supabase CLI a un proyecto nuevo en la UE (fase 3).
- Políticas de Storage (logos públicos por `club_id/`, documentos privados).
- Fuera del MVP: `player_history`, `coach_availability`, reservas, torneos, inventario.
- Precio: un único plan `base` («MAGMA») con todos los módulos y sin límite de jugadores; sin precio en la app desde noviembre de 2026 (venta por club, por decidir). Quitar la marca MAGMA es un extra de +25 € que activa la plataforma; el descuento de los clubes fundadores va en la factura.

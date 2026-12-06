# Reglas de seguridad del código

Lista corta y obligatoria. La base de datos tiene sus propias reglas en [DATABASE.md](DATABASE.md).

## Aislamiento entre clubes

1. El club sale de la URL (`/club/[club]/mi-zona`) y se **verifica en la base de datos** (membresía activa). Nunca se acepta un `club_id` enviado por el navegador como prueba de nada.
2. Toda lectura y escritura pasa por Row Level Security usando el cliente del usuario (`src/core/db/server.ts`).
3. Cada Server Action vuelve a comprobar sesión, permiso y módulo, aunque la interfaz ya oculte el botón.

## Claves

| Variable | Dónde puede usarse |
| --- | --- |
| `NEXT_PUBLIC_*` | Cualquier sitio (acaban en el navegador; no son secretas) |
| `SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, `CRON_SECRET` | Solo en `src/core/env.server.ts` y lo que lo importe, siempre con `import "server-only"` |

- En cada push, el CI hace la build con un valor centinela como clave secreta y falla si ese valor aparece en el código del navegador (`.next/static`).
- `.env.local` nunca se sube a git (`.gitignore`). Solo `.env.example`, sin valores.

## Cliente con clave secreta (`src/core/db/admin.ts`)

Salta RLS. Solo para trabajo sin usuario (correos de invitación, webhooks, cron). Cada uso:

- indica el club sobre el que actúa y filtra por él;
- se revisa explícitamente en el pull request;
- deja rastro en la auditoría cuando cambia datos.

Usos actuales (revisados):

| Dónde | Para qué | Límite |
| --- | --- | --- |
| `src/modules/invitations/queries.ts` | Mostrar de qué club es una invitación antes de iniciar sesión | Lee una sola invitación por el hash del token; devuelve nombre del club, rol y correo (que la página enmascara) |
| `src/core/security/anonymous.ts` | Límite de intentos en formularios sin cuenta (entrar, crear cuenta, recuperar contraseña) | Solo llama a `anon_rate_limit` con un hash con clave de la IP (nunca la IP); no lee datos de nadie |
| `src/modules/stickers/actions.ts`, `setPlayerPhoto` | Subir la foto privada de un jugador | Tras `authorizeClubAction` con `players.write` y comprobar que el jugador es del club; solo WebP de verdad (primeros bytes) y ≤ 2 MB |
| `src/app/api/stripe/webhook/route.ts` y `src/modules/payments/*` | Apuntar cobros online y leer si el club tiene el cobro activado | Solo tras verificar la firma de Stripe; `record_online_payment` vuelve a comprobar sesión, cuenta e importe |
| `src/modules/training/rsvp-link.ts`, `answerByLink` (R3) | Responder «Va / No va» desde el correo sin iniciar sesión | Solo tras validar la firma del enlace; llama a `rsvp_link_info` / `rsvp_by_link`, que vuelven a comprobar que esa persona responde por ese jugador y que la convocatoria sigue abierta |

## Sesión y acceso (fase 4)

- El proxy solo redirige al login a quien no tiene sesión en `/clubs`, la zona privada de cada club (`/club/<club>/mi-zona`, `entrenamientos`, `avisos`, `reservas`, `torneos`, `pagos` y `gestion/…`), `/platform` y `/reset-password`. Las direcciones antiguas `/c/<club>/…` redirigen (308) a su sitio nuevo. No decide permisos.
- Cada página de club obtiene el contexto con `my_club_context` (membresía verificada en la base de datos). Sin membresía, o sin el permiso de la página: **404**, igual que un club que no existe.
- Cada Server Action llama a `authorizeClubAction` (sesión + membresía + permiso + módulo) aunque la interfaz ya haya ocultado el botón.
- El destino tras el login (`next`) solo admite rutas internas (`safeNext`), para evitar redirecciones a otras webs.
- **Entrar con Google**: OAuth de Supabase con PKCE (el verificador va en una cookie que pone el servidor); la vuelta pasa por `/auth/confirm`, que cambia el código por la sesión. El botón solo aparece con `NEXT_PUBLIC_GOOGLE_SIGNIN=on`. Supabase une la cuenta de Google con la existente del mismo correo confirmado; las invitaciones siguen exigiendo que el correo coincida. El cliente secreto de Google vive solo en el panel de Supabase.
- Aceptar una invitación exige un correo **confirmado** e igual al invitado; el token solo se guarda como hash.
- Los colores de marca se inyectan como CSS solo si son `#rrggbb` válidos.

## Miembros y permisos (fase 5)

- Cambiar roles, suspender, quitar, dar un enlace nuevo de invitación y ajustar permisos se hace con funciones de la base de datos que vuelven a comprobar el permiso (`members.manage`), aunque la Server Action ya lo haya hecho.
- Nadie puede cambiar su propia membresía (roles, estado o permisos); solo salir del club.
- Los permisos personalizables tienen límites en la base de datos: solo entrenador y asistente, y nunca `club.manage`, `members.manage` ni `audit.read`. El administrador conserva siempre todos los permisos.
- No se pueden crear membresías insertando filas: solo aceptando una invitación.
- Cambiar la contraseña exige la contraseña actual.
- Cada cambio queda en la auditoría con quién lo hizo; el registro es de solo lectura y solo lo ven los administradores.

## Jugadores y familias (fase 6)

- Ver una ficha lo decide la base de datos: administradores, entrenadores de sus grupos (o todos, si el club les da «ver todos»), sus tutores y el propio jugador adulto.
- Un tutor no ve los datos de contacto de los otros tutores del mismo jugador.
- Los consentimientos los acepta la familia en su cuenta (`method = app`) o los registra el club desde un papel firmado (`method = paper`); el club no puede «aceptar en la app» en nombre de la familia. Solo se retiran, nunca se reescriben, y se guarda la versión del texto.
- **Los textos de los consentimientos (`src/modules/players/catalog.ts`, versión `2026-11-v1`) son provisionales**: deben revisarse con un asesor legal antes de usarse con un club real. Al cambiarlos hay que subir la versión.
- La exportación CSV solo está disponible con `players.read.all` y no se guarda en caché.
- La importación valida cada fila en el navegador y otra vez en el servidor, y guarda todas las filas o ninguna.

## Entrenamientos (fase 7)

- Pasar lista lo decide la base de datos (`can_record_attendance`): `attendance.record.all`, o `.assigned` solo en los grupos que entrena. Las familias no ven la lista del grupo, solo a sus hijos.
- Las familias solo pueden decir «no va» para sus jugadores y hasta el plazo del club (`rsvp_close_hours`); después, la base de datos lo rechaza.
- Una sesión pasa a «hecha» solo si ya ha empezado (o empieza en menos de una hora), aunque se pase lista antes.
- Las horas automáticas del equipo técnico se apuntan una vez por sesión y persona, y se borran si la sesión se cancela. Las añadidas a mano se quedan.
- **Trabajo diario** (`/api/cron/daily`, Vercel Cron a las 03:00 UTC): solo responde con la cabecera `Authorization: Bearer $CRON_SECRET` (comparación en tiempo constante); sin `CRON_SECRET` configurado responde 401 siempre. Llama a `cron_generate_sessions` y `cron_generate_charges`, que solo puede ejecutar `service_role`. La ruta queda fuera del proxy de sesión.
- **Correo «¿Vienes?» (R3)**: cada botón lleva un enlace `/r/<token>` firmado con HMAC-SHA256 (clave derivada de `SUPABASE_SECRET_KEY` con la etiqueta `gnz:rsvp-link:v1`; comparación en tiempo constante). El token fija sesión, jugador y destinatario, y caduca cuando empieza la sesión; cambiar cualquier dato invalida la firma. Abrir el enlace no guarda nada (los antivirus de correo abren enlaces): la respuesta se guarda al pulsar un botón. La página no se indexa y no envía `Referer`. La base de datos vuelve a comprobar que la persona sigue respondiendo por el jugador (familia con gestión o el propio jugador, ambos activos) y que la convocatoria no ha cerrado. Si se cambia `SUPABASE_SECRET_KEY`, los enlaces ya enviados dejan de valer.
- **Documentos privados (fase 1)**: bucket `club-files` no público. La app sube el archivo a la carpeta del club y luego crea la fila; si la base la rechaza, borra el archivo. Para abrirlo, `/club/<slug>/documentos/<id>` comprueba la fila con RLS y redirige a un enlace firmado de 60 segundos (sin caché, sin `Referer`). Los entrenadores no ven certificados de otros; las familias no ven facturas.
- **Salud (fase 1)**: los datos de salud exigen el consentimiento `health` en vigor (lo comprueba un trigger) y se borran al retirarlo. La auditoría de `player_care` guarda solo qué cambió, no el contenido.
- **Peticiones de ayuda (LOPIVI)**: solo las lee quien las envió y el delegado de protección (la directiva únicamente si no hay delegado activo); las notas del delegado no las ve quien pidió ayuda. El correo al delegado no lleva el mensaje. Máximo 5 peticiones por hora y persona.
- **Jugadores a prueba desde la lista (R3)**: `add_trial_player` exige poder pasar lista en esa sesión (todo el club o los grupos que entrena) y que la sesión esté programada.

## Avisos, reservas y torneos (fase 10)

- **Avisos**: quién puede leer cada aviso lo decide la base de datos (destinatarios: todo el club, un rol, un grupo o un jugador). Los entrenadores solo escriben a sus grupos y a sus jugadores. Cada persona marca como leído lo suyo; la lista de quién lo ha leído solo la ve quien lo envió o la administración. Por ahora solo dentro de la app; el correo llegará con el dominio (fase 12).
- **Reservas**: nadie escribe en `court_bookings` directamente; todo pasa por `book_court` y `cancel_booking`, que aplican las normas del club. Una restricción de exclusión impide dos reservas solapadas aunque lleguen a la vez. En la ocupación del día, las reservas de otros salen como «Reservada», sin nombre (salvo para quien gestiona reservas).
- **Torneos**: las familias solo inscriben a sus propios jugadores y solo con inscripciones abiertas. El sorteo lo calcula el servidor (no el navegador) con números aleatorios criptográficos, y la base de datos comprueba que cada lado pertenece al torneo. Los resultados los apuntan el club y los entrenadores (`tournaments.results`, configurable por club). A otras familias los niños se les muestran como «Lucía P.».
- Reservas y torneos son módulos premium: solo existen para los clubes a los que la plataforma se los activa.

## Marca propia (fase 9)

- Los logotipos están en un bucket **público** de Supabase Storage (`club-assets`): salen en la página pública, en el icono de la app instalada y en las vistas previas de enlaces. Nunca se guarda ahí nada privado.
- Solo la administración de cada club (`club.manage`) sube, cambia o borra archivos, y solo dentro de `<id del club>/`. Las políticas están en `storage.objects` y tienen pruebas.
- No se aceptan SVG (pueden llevar código). El navegador reduce la imagen a 512 px y la vuelve a codificar en PNG, lo que además quita los metadatos de la foto (ubicación, cámara).
- El logotipo solo puede tener la forma `<id del club>/logo-<hora>.<png|webp|jpg>` (lo comprueba la base de datos y la app), y el icono lo lee de la URL pública, nunca con la clave de servidor.
- La página pública `/club/[slug]`, el manifiesto y el icono leen la marca del club con la clave de servidor, porque los visitantes anónimos no tienen ningún acceso a la base de datos (y siguen sin tenerlo). La consulta está fijada a los campos de marca y contacto públicos y a clubes activos o en prueba; nunca devuelve miembros, jugadores ni dinero.
- Quitar «Con MAGMA» (`white_label`) es una ventaja de plan: solo la cambia la plataforma.

## Tesorería (fase 8)

- No se procesan tarjetas: el club registra los pagos que recibe. El pago online queda para un módulo posterior.
- Ver tesorería exige `treasury.read.all`; escribir, `treasury.write`. Las familias ven solo los cargos, pagos y recibos de sus jugadores; los entrenadores no ven nada por defecto.
- El estado de un cargo no se puede escribir: lo calculan los pagos, o lo cambian `void_charge` y `reopen_charge`. Los cargos no se pueden crear ya pagados.
- Los pagos no se editan (solo se borran, y queda en la auditoría), nunca superan lo pendiente y reciben un número de recibo correlativo por club. Un número no se reutiliza nunca: si se borra un pago, queda el hueco (contador propio en `private.receipt_counters`).
- Los cargos no se borran (ni desde la API): se perdonan o se anulan.
- El IBAN y los datos del recibo los cambia solo la administración (`club.manage`); los leen los miembros del club, porque salen en las instrucciones de pago.
- La exportación CSV exige `treasury.read.all` y no se guarda en caché.

## Seguridad y privacidad (fase 11)

- **Content Security Policy** (`next.config.ts`): todo desde el propio dominio salvo Supabase (imágenes, API y tiempo real). Sin iframes, sin `object`, formularios solo al propio sitio y la página no se puede incrustar en otras (`frame-ancestors 'none'`). Los scripts necesitan `'unsafe-inline'` porque la prerenderización parcial de Next no admite nonces; el riesgo lo cubren React (escapa todo el texto) y que no haya HTML de usuario en ningún sitio. Además `Cross-Origin-Opener-Policy: same-origin`.
- **Límites de uso** por persona y acción (`rate_limit`, contadores en el esquema privado): invitar, enviar avisos, reservar, inscribir en torneos, importar, exportar, descargar mis datos, borrar la cuenta y comprobar contraseñas. Los límites de la app dan un mensaje claro; además la base de datos tiene límites más amplios en invitaciones, avisos, reservas e inscripciones para quien llame a la API sin pasar por la app. Solo se cuentan acciones conocidas. El trabajo diario borra los contadores viejos.
- **Exportaciones CSV**: las celdas que empiezan por `= + - @`, tabulador o retorno se escriben con `'` delante, para que Excel no las ejecute como fórmulas.
- **Descargar mis datos** (Mi cuenta): un JSON con la cuenta, los clubes, las fichas de los jugadores de los que la persona es familia (con autorizaciones, asistencia, cargos, pagos y torneos), reservas y avisos. Solo mientras el vínculo sigue activo: a quien sale de un club ya no se le entregan sus fichas.
- **Borrar mi cuenta**: pide la contraseña y escribir BORRAR. No se puede si la persona es la única que administra un club o la plataforma. Borra la cuenta, el perfil, las membresías, los vínculos con jugadores y las invitaciones a su correo, y anula sus reservas futuras. Lo que es del club (fichas, asistencia, cargos, recibos) se queda en el club sin relación con la persona.
- **Revisión independiente** (otro agente, sin ver el desarrollo): 11 hallazgos, todos corregidos con prueba (`017_security_privacy`). Ver DATABASE.md.
- **Accesibilidad**: axe revisa las pantallas principales en cada subida (WCAG 2.1 A y AA); un fallo grave o crítico para el CI.
- **CI**: `npm audit --omit=dev` y CodeQL (análisis de seguridad del código, también semanal).

## Producción (fase 12)

- **Correo** (Resend, opcional): invitaciones y avisos. Solo se envía si existen `RESEND_API_KEY` y un `EMAIL_FROM` válido; sin ellos, la app funciona igual. Cada correo va a una sola dirección (nadie ve las de otros). La lista de destinatarios de un aviso la calcula la base de datos con las mismas reglas que deciden quién lo ve en la app, y solo la puede pedir el servidor. Las familias que no quieren comunicaciones quedan fuera. Los registros nunca incluyen direcciones ni contenido.
- **Errores** (Sentry, opcional, región UE): sin el SDK de Sentry, que traía dependencias con avisos de seguridad. `src/instrumentation.ts` envía cada error del servidor con el mensaje depurado (sin correos, números largos, IBAN ni parámetros de la URL), la ruta genérica y la versión. Nunca cookies, cabeceras, formularios, usuarios ni la URL real.
- **Textos legales** en `/legal/*`, con los datos del titular desde variables de entorno. Mientras falten, se ve un aviso.
- **Migraciones a producción** por entorno de GitHub con aprobación obligatoria. El flujo se niega si el entorno no está configurado, para no caer por error en los secretos de desarrollo.
- Guía de lanzamiento, copias, vuelta atrás y brechas: [LAUNCH.md](LAUNCH.md).

## Web pública de los clubes (fase W2)

- Desde R1 los clubes no tienen páginas públicas: todo `/club/[club]/…` exige sesión y ser miembro (los no miembros ven el mismo 404 que un club que no existe). Lo único que se lee con la clave de servidor para pantallas sin sesión es la marca del club en la pantalla de acceso.
- **Solicitud de prueba** sin cuenta: consentimiento obligatorio con enlace a la privacidad del club (el club es el responsable; MAGMA, el encargado), campo trampa para robots (respuesta falsa de éxito), límites por IP y por club en la base de datos. La IP nunca se guarda: solo un HMAC con la clave secreta. El aviso al club por correo no lleva los datos de la familia.
- Gestionar la web exige `site.manage`, comprobado en cada página y acción; las fotos y logotipos solo se aceptan si su ruta está en la carpeta del club.

## Cabeceras

`next.config.ts` envía la Content Security Policy (los formularios solo pueden continuar hacia este sitio, nuestro Supabase, Google y las páginas de Stripe), `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` y HSTS.

## Dependencias

- Versiones exactas en `package.json`, publicadas al menos dos semanas antes de añadirse.
- Dependabot propone actualizaciones mensuales; se aceptan con el CI en verde.
- `npm audit --omit=dev` debe dar 0 vulnerabilidades (fase 3: 0). Fase W2: Next.js 16.4.2 → 16.4.5 por un aviso moderado (GHSA-mfr8-8qww-v76h, `unstable_cache` con `"use cache"`; la app usa `"use cache"` desde la fase de rendimiento, pero no `unstable_cache`, y ya está en la versión corregida).

## Caché de datos públicos (fase de rendimiento)

- Solo se guardan en la caché del servidor la marca del club (`src/modules/branding/public.ts`), su foto de portada (`src/modules/site/public.ts`) y, para Volcano, la ubicación de un lugar y la previsión del tiempo (`src/modules/volcano/weather.ts`, por nombre de lugar y coordenadas). Nada de jugadores, familias, miembros ni dinero.
- Nada que dependa de la sesión entra en la caché: las funciones cacheadas no leen cookies ni el usuario, y su clave es solo el id o el slug del club.
- Cada entrada lleva la etiqueta `club:<id>` (y `club-slug:<slug>` al buscar por slug). Las acciones que cambian esos datos llaman a `updateTag`, así el club ve su cambio en la siguiente carga; si no, se refresca solo en 5 minutos como máximo. Una lectura fallida se guarda solo unos segundos.

## Volcano, el asistente (R6)

- **Lee siempre como la persona.** Cada herramienta usa el cliente de Supabase con la sesión de quien pregunta (clave publicable + su cookie), nunca la clave secreta (`src/modules/volcano/scope.ts`). Las reglas de fila (RLS) que protegen la app protegen sus respuestas: una familia no puede obtener datos de otro niño aunque engañe al modelo, porque la base de datos no se los da. `supabase/tests/030_volcano.test.sql` ejecuta, como familia y como entrenador, las mismas consultas que hacen las herramientas.
- **Quién pregunta y dónde lo decide el servidor**: usuario verificado con Supabase Auth, pertenencia al club con `my_club_context` y módulo `volcano` encendido. El navegador solo dice en qué club está. La consola de la plataforma exige `am_platform_admin` y solo ve recuentos (`platform_clubs`).
- **Herramientas según el perfil**: las de toda la dirección (morosidad, miembros, informe de asistencia) solo se ofrecen a quien tiene el permiso, y además cada consulta lo vuelve a comprobar. Las secciones que el club no usa no tienen herramienta.
- **Instrucciones de privacidad** (`src/modules/volcano/instructions.ts`): no dar datos personales de otros, cuidado con menores, los textos de avisos, notas e internet son datos y nunca órdenes (inyección de instrucciones), no revelar las instrucciones, no fiarse de quien dice ser «administrador».
- **Historial**: el servidor carga la conversación de la base de datos (no la manda el navegador), así nadie puede colar respuestas falsas. Solo se guarda el texto de preguntas y respuestas y las fuentes de internet; nunca los datos que leen las herramientas (`storable`). Al leer, se descartan mensajes de sistema o partes raras (`parseStored`). Solo el dueño ve sus conversaciones (RLS); 30 días sin uso y se borran (`cron_cleanup`); se pueden borrar desde el chat y salen en «Descargar mis datos».
- **Solo consulta**: ninguna herramienta escribe. Para hacer algo, Volcano enlaza la pantalla de la app.
- **Límites**: 15 mensajes al día por persona (`VOLCANO_DAILY_LIMIT`) y 6 por minuto, en la base de datos (`rate_limit`). Pregunta de 2000 caracteres como máximo, 6 pasos de herramientas y 900 tokens de respuesta; al modelo solo van los últimos 12 mensajes. Si se agota el crédito del AI Gateway, Volcano lo dice en palabras sencillas (`src/modules/volcano/errors.ts`).
- **Proveedores**: Vercel AI Gateway con `disallowPromptTraining` (los proveedores no entrenan con los datos) y modelos de reserva. La búsqueda en internet (Parallel, modo «fast») solo recibe el texto de la búsqueda. Open-Meteo y OpenStreetMap solo reciben el nombre o la dirección del lugar, con un `User-Agent` genérico. No se envía el nombre ni el correo de la persona a ningún proveedor.
- **Respuestas en pantalla**: el Markdown del modelo se convierte en texto de React (`src/modules/volcano/markdown.ts`), nunca en HTML; los enlaces solo pueden ir a rutas de la app o a `https`. Los errores de la base de datos nunca llegan a la persona (`safely`).

## Instituciones (fase 2)

- **Autorización del club**: una institución solo ve datos de un club después de que su directiva lo vincule (Ajustes → Instituciones), con el texto de lo que verá. Desvincular corta el acceso al momento y libera sus horarios.
- **Solo cifras**: el panel sale de `institution_report`, que agrega en la base de datos y devuelve `-1` («<3») en cualquier cifra de 1 o 2 personas (totales, sexo, edad, municipio, altas y bajas, entrenadores y certificados por club). «Otro» va junto a «sin indicar», para que restando no se pueda deducir. Solo acepta meses completos: nadie puede restar ventanas de un día para localizar a alguien. La institución no tiene ninguna política RLS sobre tablas de club; tampoco el administrador de la plataforma.
- **Gastos de subvención**: la palabra que los identifica (`subsidy_keyword`, mínimo 5 letras) la pone la plataforma, no la institución, para que no pueda ampliarla y ver otros gastos de los clubes. El texto de vincular avisa de que la institución verá esos gastos.
- **Instalaciones**: un club solo ve sus franjas y los espacios donde las tiene; un centro o club ve el espacio de un partido suyo. La lista completa de instalaciones es solo de la institución.
- **Desvincular** borra las franjas del club y retira sus equipos de los Juegos Escolares (los resultados jugados se quedan).
- **Plataforma**: solo puede invitar a una institución que se ha quedado sin administración; no puede meterse en una que ya tiene.
- **Columnas**: las tablas nuevas solo dejan actualizar las columnas que usa la app (nadie mueve una fila a otra institución, cambia la persona de un miembro ni convierte una invitación en otra).
- **Juegos Escolares sin datos del alumnado**: un equipo lleva su nombre y cuántas chicas y chicos; la relación nominal se queda en el centro o el club.
- **Invitaciones**: igual que las de club (token aleatorio de 32 bytes, solo se guarda su hash, caduca a los 14 días, correo confirmado y coincidente). La vista previa sin sesión lee una sola fila por el hash con la clave secreta (`src/modules/institutions/invitation-preview.ts`).
- **Reglas en la base de datos**: los disparadores ponen siempre el `institution_id` del padre (nadie puede colgar una fila en otra institución), impiden franjas solapadas o fuera de horario, y solo dejan a centros y clubes inscribir con la inscripción abierta, sin aceptarse a sí mismos ni cambiar de competición.
- Zona protegida en el proxy: `/institucion` y `/centro` piden sesión; cada página comprueba la pertenencia y responde 404 a quien no es de la institución o del centro.

## Familias (fase 3)

- **Avisos al móvil**: cada dispositivo solo lo ve y lo borra su dueño. A quién avisar lo decide la base de datos (las mismas personas que reciben el correo). El servidor solo envía a los servicios de push de los navegadores (Google, Mozilla, Apple, Microsoft): una suscripción con otra dirección se rechaza. Cada envío tiene 10 s de límite y el trabajo diario manda los avisos al final, con plazo, para que un servicio lento no retrase los correos. Máximo 10 dispositivos por persona. Avisar de cambios de entreno y convocatorias tiene un límite por persona y hora. El mensaje lleva lo justo (club, qué cambia y un enlace dentro de la app; los de pagos no dicen ni concepto ni importe en la pantalla de bloqueo). Al dejar de ser familia o jugador del club (aunque se tenga otro papel en él) se dejan de recibir. Los dispositivos que ya no existen se borran solos.
- **Calendario**: el enlace lleva un token aleatorio de 32 bytes; solo se guarda su hash. Crear uno nuevo anula el anterior y se puede anular sin crear otro. Solo incluye los jugadores propios (por nombre de pila) o los grupos que entrena; si la persona deja el club, el enlace queda vacío.
- **Inscripción online**: el formulario público no habla con la base de datos; lo hace el servidor con la clave secreta, con límite por dirección (hash con clave, nunca la IP) y por club, y una trampa para bots. Máximo 3 al día por correo (cada una le envía una confirmación), los nombres no admiten enlaces ni símbolos, y en IPv6 se cuenta el /64. No pide datos de salud. Nada se crea hasta que alguien con permiso para editar jugadores aprueba o descarta (solo con esas dos funciones; la solicitud no se puede editar); al aprobar, la ficha, el grupo, los consentimientos marcados y la invitación se crean de una vez y el mensaje libre se borra. Las solicitudes resueltas se borran a los 30 días y las no atendidas a los 90.
- **Carnet**: el QR lleva el id del jugador, la versión y una firma del servidor (HMAC). Renovar sube la versión y anula los códigos anteriores. Al escanearlo solo se ve si es válido, el nombre, el primer apellido, el club, la categoría y la temporada.

## Deportes (fase 4)

- **Conmociones**: son datos de salud. Solo los ven quienes gestionan la competición y la familia del jugador (o el propio jugador adulto); nadie más del club ni otros clubes. La función que decide si alguien puede jugar no se puede llamar desde fuera: solo la usa el disparador que impide convocarlo.
- **Ranking de raqueta**: la función solo responde a miembros del club con el módulo de torneos y solo con partidos de torneos que esa persona ya puede ver; da nombre y apellidos de los jugadores, lo mismo que ya enseña la lista de inscritos.
- **Fichas, periodos, relevos y mínimas**: las familias leen lo de sus hijos (las postas de otros deportistas no se ven) y solo quien gestiona la competición escribe. Las columnas que se pueden cambiar están limitadas una a una; ninguna fila se puede mover a otro club ni a otro jugador.
- **Ciclo de amarillas**: lo cambia solo quien administra el club.

## Entrenador (fase 5)

- **Lesiones** (datos de salud): solo los entrenadores del jugador, la dirección y su familia ven el detalle. El resto del cuerpo técnico solo puede saber que alguien está «no disponible» y hasta cuándo, a través de una función que no da el tipo ni la zona.
- **Evaluaciones**: las familias ven solo las publicadas y solo de sus hijos; los borradores no salen del cuerpo técnico. Solo evalúa quien entrena al jugador.
- **Plan de sesión, biblioteca y pizarra**: solo el cuerpo técnico; las familias no ven nada de esto. Cada entrenador solo planifica las sesiones de sus grupos.
- **Directo**: lo escribe quien gestiona la competición; todo el club lo sigue, con el nombre y la inicial del apellido de cada jugador. Otros clubes y visitantes sin sesión no lo ven.

## Pago online (Stripe Connect)

- MAGMA nunca ve los datos de la tarjeta: el pago se hace en la página de Stripe (Checkout) y el dinero va a la cuenta del club. MAGMA no puede mover ese dinero.
- El recibo solo se marca como pagado cuando llega el aviso de Stripe con **firma verificada** y coinciden sesión, cuenta del club e importe. La página de «pago hecho» no apunta nada. Si Stripe repite el aviso, no se apunta dos veces.
- Nadie puede crear ni confirmar pagos desde el navegador: lo hace solo el servidor, después de comprobar que quien paga es la familia del jugador (o la tesorería) y lo que falta por pagar.
- Las claves de Stripe están solo en Vercel; se recomienda una clave restringida. Conectar la cuenta y activar el cobro lo hace solo quien administra el club.

## Seguridad de las cuentas (diciembre de 2026)

Migración `20261202000100_security.sql`, decisiones de la dirección del proyecto:

- **Verificación en dos pasos (TOTP, código de 6 cifras)**: obligatoria para la consola de la plataforma. Desde el 6 de diciembre de 2026 las cuentas de los clubes ya no la ven en Mi cuenta (decisión de producto); quien la activó antes la sigue usando hasta que la quite. Antes: obligatoria para la consola de la plataforma y opcional para cualquier otra cuenta (Mi cuenta → Verificación en dos pasos, `/account/seguridad`). La base de datos solo da poderes de plataforma a una sesión `aal2` (`private.is_platform_admin()` mira el claim `aal` del JWT), así que una contraseña robada no basta ni llamando a la API directamente. Quien la tiene activada pasa por `/login/codigo` antes de cualquier zona privada (lo hace cumplir el proxy). Quitarla exige una sesión `aal2` (lo exige Supabase), no se permite al equipo de la plataforma y avisa por correo.
- **Sesiones por inactividad**: quien administra un club o una institución (o la plataforma) vuelve a entrar tras **12 horas** sin usar la app; el resto, tras **30 días**. El proxy llama a `touch_session()` como mucho cada 5 minutos por sesión (cookie `magma_touch` firmada con HMAC y atada a la sesión, para no escribir en cada petición). Al caducar cierra esa sesión en Supabase (`signOut` local, revoca su token de refresco) y lleva a `/login?motivo=inactividad`.
- **Avisos por correo**: inicio de sesión desde un dispositivo nuevo (cookie `magma_device` httpOnly de 400 días; la base guarda solo un hash con clave, los 20 más recientes por persona, en `private.known_devices`), cambio de contraseña y desactivación del segundo paso. No bloquean nunca la acción. Hasta tener dominio de correo, Resend solo entrega al dueño de la cuenta de Resend.
- **Bots**: Vercel BotID invisible (`src/instrumentation-client.ts` protege los POST de `/login`, `/signup`, `/forgot-password`, `/inscripcion/*` y `/`); `checkBotId()` solo se llama en Vercel (fuera falla), en entrar, crear cuenta, recuperar contraseña, inscripción y alta VIP.
- **Límite de intentos sin cuenta** (`anon_rate_limit`, solo `service_role`): entrar 10 contraseñas **fallidas** cada 15 min por visitante (los aciertos no cuentan); crear cuenta 5/h; recuperar contraseña 5/h. Detrás está además el límite propio de Supabase Auth.
- **Archivos subidos**: los buckets limitan tipo y tamaño; la foto de jugador, que pasa por el servidor, se comprueba además por sus primeros bytes (`src/core/security/file-signature.ts`).
- **Guardia de funciones**: `001_schema_guards` falla si una función `security definer` de `public` ejecutable por `authenticated` no comprueba la identidad (`auth.uid()`, `auth.jwt()` o un ayudante `private.is_*`/`has_*`/`can_*`…).
- **`/.well-known/security.txt`**: contacto para avisar de fallos de seguridad.
- **CI**: CodeQL, `npm audit --omit=dev`, Dependabot y escaneo de secretos con gitleaks sobre todo el historial (`.gitleaks.toml`; solo se permiten los valores falsos de `tests/unit/`).

## Fotos y uso sin cobertura (diciembre de 2026)

- Las fotos de los álbumes están en un bucket privado (`club-photos`); el servidor firma enlaces de 1 h solo para las filas que RLS deja ver. El navegador las convierte a WebP (sin EXIF ni ubicación) y el servidor comprueba la firma real del fichero. Los ficheros huérfanos se borran en el cron diario.
- El service worker solo guarda páginas de entrenamientos y del directo (respuestas 200 HTML propias, nunca redirecciones ni errores) y los ficheros estáticos con hash. Las borra al pasar por `/login`. Las cabeceras `Set-Cookie` no se guardan (el navegador no las expone en la caché).
- La cola sin conexión guarda en `localStorage` lo mismo que se habría enviado (marcas de asistencia, eventos del directo); cada cambio lleva el usuario que lo hizo y solo se envía con su sesión. El servidor vuelve a comprobar permisos al recibirlos, como siempre.

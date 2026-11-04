# Reglas de seguridad del código

Lista corta y obligatoria. La base de datos tiene sus propias reglas en [DATABASE.md](DATABASE.md).

## Aislamiento entre clubes

1. El club sale de la URL (`/c/[club]`) y se **verifica en la base de datos** (membresía activa). Nunca se acepta un `club_id` enviado por el navegador como prueba de nada.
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

## Sesión y acceso (fase 4)

- El proxy solo redirige al login a quien no tiene sesión en `/clubs`, `/c/…`, `/platform` y `/reset-password`. No decide permisos.
- Cada página de club obtiene el contexto con `my_club_context` (membresía verificada en la base de datos). Sin membresía, o sin el permiso de la página: **404**, igual que un club que no existe.
- Cada Server Action llama a `authorizeClubAction` (sesión + membresía + permiso + módulo) aunque la interfaz ya haya ocultado el botón.
- El destino tras el login (`next`) solo admite rutas internas (`safeNext`), para evitar redirecciones a otras webs.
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

## Avisos, reservas y torneos (fase 10)

- **Avisos**: quién puede leer cada aviso lo decide la base de datos (destinatarios: todo el club, un rol, un grupo o un jugador). Los entrenadores solo escriben a sus grupos y a sus jugadores. Cada persona marca como leído lo suyo; la lista de quién lo ha leído solo la ve quien lo envió o la administración. Por ahora solo dentro de la app; el correo llegará con el dominio (fase 12).
- **Reservas**: nadie escribe en `court_bookings` directamente; todo pasa por `book_court` y `cancel_booking`, que aplican las normas del club. Una restricción de exclusión impide dos reservas solapadas aunque lleguen a la vez. En la ocupación del día, las reservas de otros salen como «Reservada», sin nombre (salvo para quien gestiona reservas).
- **Torneos**: las familias solo inscriben a sus propios jugadores y solo con inscripciones abiertas. El sorteo lo calcula el servidor (no el navegador) con números aleatorios criptográficos, y la base de datos comprueba que cada lado pertenece al torneo. Los resultados los apuntan el club y los entrenadores (`tournaments.results`, configurable por club). A otras familias los niños se les muestran como «Lucía P.».
- Reservas y torneos son módulos premium: solo existen para los clubes a los que la plataforma se los activa.

## Marca propia (fase 9)

- Los logotipos están en un bucket **público** de Supabase Storage (`club-assets`): salen en la página pública, en el icono de la app instalada y en las vistas previas de enlaces. Nunca se guarda ahí nada privado.
- Solo la administración de cada club (`club.manage`) sube, cambia o borra archivos, y solo dentro de `<id del club>/`. Las políticas están en `storage.objects` y tienen pruebas.
- No se aceptan SVG (pueden llevar código). El navegador reduce la imagen a 512 px y la vuelve a codificar en PNG, lo que además quita los metadatos de la foto (ubicación, cámara).
- La página pública `/club/[slug]`, el manifiesto y el icono leen la marca del club con la clave de servidor, porque los visitantes anónimos no tienen ningún acceso a la base de datos (y siguen sin tenerlo). La consulta está fijada a los campos de marca y contacto públicos y a clubes activos o en prueba; nunca devuelve miembros, jugadores ni dinero.
- Quitar «Con SportsClub» (`white_label`) es una ventaja de plan: solo la cambia la plataforma.

## Tesorería (fase 8)

- No se procesan tarjetas: el club registra los pagos que recibe. El pago online queda para un módulo posterior.
- Ver tesorería exige `treasury.read.all`; escribir, `treasury.write`. Las familias ven solo los cargos, pagos y recibos de sus jugadores; los entrenadores no ven nada por defecto.
- El estado de un cargo no se puede escribir: lo calculan los pagos, o lo cambian `void_charge` y `reopen_charge`. Los cargos no se pueden crear ya pagados.
- Los pagos no se editan (solo se borran, y queda en la auditoría), nunca superan lo pendiente y reciben un número de recibo correlativo por club.
- El IBAN y los datos del recibo los cambia solo la administración (`club.manage`); los leen los miembros del club, porque salen en las instrucciones de pago.
- La exportación CSV exige `treasury.read.all` y no se guarda en caché.

## Cabeceras

`next.config.ts` envía `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` y HSTS. La Content Security Policy completa llega en la fase 11.

## Dependencias

- Versiones exactas en `package.json`, publicadas al menos dos semanas antes de añadirse.
- Dependabot propone actualizaciones mensuales; se aceptan con el CI en verde.
- `npm audit --omit=dev` debe dar 0 vulnerabilidades (fase 3: 0).

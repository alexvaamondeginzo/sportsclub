# Clubes de demostración

Un club por deporte (`demo-futbol`, `demo-tenis`, `demo-natacion`…) con datos de ejemplo de todo lo que usa ese deporte, para ver la app desde cada perfil. Todo es inventado y el nombre del club lleva «Demo».

## Qué trae cada club

- Temporada 2026/27, sus categorías, niveles, sede y campos/pistas/calles.
- Dos grupos con horario (dos días por semana), 19 jugadores (uno «a prueba»), sesiones de las últimas cinco semanas con asistencia y de las dos próximas con respuestas, un día cerrado (Navidad) y una sesión suspendida.
- Cuotas: mensual, matrícula y licencia; septiembre y octubre pagados, noviembre a medias.
- Avisos (uno fijado y uno para un solo grupo).
- Fase 1 (Cabildo): sexo y municipio de cada jugador (Leo practica deporte adaptado), contacto de emergencia, consentimientos de datos, imagen y viajes (registrados en papel), alergia de Marta con su consentimiento de salud, el entrenador como delegado de protección y siete gastos de la temporada, tres imputados a «Cabildo · deporte base 2026/27». Los documentos (certificados, reconocimientos) no se cargan: hay que subirlos desde la app.
- **Deportes de equipo** (fútbol, fútbol sala, baloncesto, voleibol, rugby, lucha canaria): 16 partidos (12 jugados con convocatoria, titulares y estadísticas; uno próximo con convocatoria; otro sin ella). Sin torneos ni reservas.
- **Raqueta** (bádminton, pádel, tenis): liga social terminada con todos sus resultados, torneo de Navidad con inscripción abierta, normas de reserva y pistas reservadas. Sin Competición.
- **Marcas** (natación, atletismo, gimnasia): cuatro competiciones con marcas que mejoran (natación con piscina de 25 y 50 m; gimnasia con notas por aparato) y una próxima.

## Cuentas

Se crean a mano en Supabase → Authentication → **Add user → Create new user**, marcando **Auto Confirm User** y con la contraseña que decidáis (no se guarda en ningún sitio del repo):

| Correo | Perfil |
| --- | --- |
| `avlab.main+<deporte>directiva@gmail.com` | Administrador del club |
| `avlab.main+<deporte>entrenador@gmail.com` | Entrenador de los dos grupos |
| `avlab.main+<deporte>jugador@gmail.com` | Jugador (Daniel Ortega) y familiar de su hermana Marta |

`<deporte>`: `futbol`, `futbolsala`, `baloncesto`, `voleibol`, `rugby`, `luchacanaria`, `badminton`, `padel`, `tenis`, `atletismo`, `gimnasia`, `natacion`. Los correos con `+…` llegan al buzón de `avlab.main@gmail.com`, que además entra como administrador en todos los clubes demo.

## Crear o repetir

Ejecutar `supabase/demo/demo_clubs.sql` en el SQL Editor de Supabase (o con `psql`). Crea los clubes que falten y enlaza las cuentas que existan; al final lista qué cuentas faltan. Se puede repetir cuantas veces haga falta: no duplica nada.

## Cabildo de demostración (fase 2)

Después de `demo_clubs.sql`, ejecutar `supabase/demo/demo_cabildo.sql` (también se puede repetir). Crea «Cabildo de Lanzarote (demo)» en `/institucion/cabildo-demo`, con `avlab.main@gmail.com` como administración, y:

- los 11 clubes demo vinculados (el panel muestra sus cifras y los gastos imputados a «Cabildo»);
- tres instalaciones (Pabellón Insular Demo, Ciudad Deportiva Demo y Pistas de raqueta de Tías) con las franjas semanales de cada club, mantenimiento y Juegos Escolares los sábados;
- seis centros educativos inventados, sin cuentas (se invitan desde Centros);
- «Juegos Escolares 2026/27 (demo)» con inscripción abierta: fútbol sala alevín mixto, baloncesto infantil femenino y voleibol infantil mixto, con equipos de centros y de clubes, partidos jugados y por jugar, y un equipo pendiente de aceptar.

Los certificados de los entrenadores no se cargan (son archivos): para que el panel cuente alguno, el entrenador lo sube desde Protección y ayuda → Tu certificado.

## Familias (fase 3)

`supabase/demo/demo_families.sql` (después de `demo_clubs.sql`, repetible) abre la inscripción online en los 11 clubes demo con una nota y deja dos solicitudes nuevas en cada uno (una en inglés). Para verlas: cuenta de directiva → Jugadores → «Inscripciones online». El formulario público está en `/inscripcion/demo-<deporte>` (y `?lang=en`).

El carnet, el enlace de calendario y los avisos al móvil se crean desde cada cuenta (Mi semana): van firmados o ligados a un dispositivo, así que no se cargan por SQL. Los avisos necesitan las claves VAPID en Vercel (LAUNCH, paso 8).

## Deportes (fase 4)

La lucha canaria es un deporte más: al repetir `demo_clubs.sql` se crea «CL Demo Lucha Canaria» (`/club/demo-lucha-canaria`, cuentas `avlab.main+luchacanaria…`), con luchadas de 9 luchadores y resultados tipo 9-6.

Después, `supabase/demo/demo_sports.sql` (repetible, solo rellena lo que falta) completa las fichas de cada deporte:

- **Baloncesto**: marcador por cuartos y, por jugador, puntos de 1, 2 y 3 y faltas.
- **Voleibol**: los sets de cada partido (el resultado 3-1, 3-2… cuadra con ellos).
- **Rugby**: marcador por partes, ensayos y conversiones, y dos conmociones en «Conmociones»: una ya cerrada y otra abierta (ese jugador no se puede convocar hasta que tenga el alta).
- **Fútbol y fútbol sala**: una roja directa; «Tarjetas y sanciones» calcula solo las amarillas acumuladas y quién está sancionado.
- **Lucha canaria**: agarradas ganadas y luchadores tumbados de cada luchador.
- **Atletismo**: viento en el salto de longitud (alguna marca con más de +2,0, «no homologable»), tres mínimas y un relevo 4 × 60 m.
- **Natación**: dos mínimas y un relevo 4 × 50 libre. **Gimnasia**: notas D + E y dos mínimas.
- **Raqueta**: el ranking (Torneos → Ranking) sale solo de las ligas que ya había; no hay que cargar nada.

En el Cabildo demo (`demo_cabildo.sql`, repetible), la lucha canaria tiene su «Terrero de lucha» en la Ciudad Deportiva (martes y jueves para el club) y una competición escolar alevín mixta con tres centros y el club, con las seis luchadas ya jugadas.

## Entrenador (fase 5)

`supabase/demo/demo_coach.sql` (después de `demo_clubs.sql`; repetible):

- **Biblioteca**: dos ejercicios propios en cada club, además de la base de MAGMA.
- **Plan de sesión** en las sesiones de la semana pasada, esta y la siguiente (calentamiento, dos ejercicios del deporte y estiramientos).
- **Evaluaciones del 1.er trimestre** de todos los jugadores: más o menos la mitad publicadas (siempre las de Daniel y Marta, para verlas con la cuenta de jugador en «Seguimiento») y el resto en borrador.
- **Lesiones**: una abierta (sale en pasar lista y al convocar) y otra ya curada en cada club.
- **Directo**: el último partido jugado de fútbol y de fútbol sala tiene su minuto a minuto (goles y una amarilla), que cuadra con el resultado y las fichas.
- **Pizarra**: la jugada «Salida de balón (demo)» en cada club de equipo.

## Grabaciones para vídeos y tutoriales

Los vídeos de redes y los tutoriales de cada apartado se graban con la app real en un club inventado (CD Arenales, fútbol, y un club más por deporte: CB Marea, CV Oleaje, CR Titanes, Club Pádel Brisa, CN Corales y CG Aurora), sobre una base de datos local que se crea y se tira en cada grabación. Nunca toca Supabase de desarrollo ni de producción.

- Los datos salen de `tests/recordings/demo.ts`; cada escena es un `tests/recordings/<nombre>.rec.ts`.
- Tutoriales: `tutadmin` (directiva), `tutcoach` (entrenador), `tutplayer` (jugador y familia; su primera escena, sin grabar, deja un álbum, un aviso con encuesta, la evaluación y la convocatoria de Adrián) y `tutsport` (Partidos o Competiciones de cada deporte y Torneos de pádel).
- Se lanzan desde GitHub → Actions → **Grabar vídeos de la app**: en «spec» el nombre del archivo (p. ej. `tutadmin`) y, si solo hacen falta algunas escenas, en «only» parte de su nombre separado por `|` (p. ej. `avisos|tienda`).
- Cada grabación deja sus fotogramas en vídeo (`<toma>.mp4`) y sus marcas de paso (`<toma>.json`) en la rama `rec-<spec>`, que se reemplaza en cada ejecución.
- Si un paso falla (un botón que no está), se corta de la toma y la grabación sigue; el `.json` lo apunta en `skipped`.
- Tutorial de la app: uno solo por perfil (directiva, entrenador, jugador y familia), por temas cortos que se aprenden probándolos con datos inventados; no guarda nada en el club. Se abre solo la primera vez que alguien llega a Inicio (queda anotado en su cuenta, `tutorial_seen`) y después se ve desde «Mi cuenta». Los temas y sus textos están en `src/modules/tutorials/chapters.ts` y las prácticas, en `components/practice.tsx`. No usa capturas: si cambia una pantalla, se cambia su práctica.
- Las capturas de `public/tutorials/` son de los tutoriales por apartado que hubo antes; la app ya no las usa. Salen de `capadmin`, `capcoach`, `capplayer` y `capsport`, con `tests/recordings/shots.ts`. Cada captura es la pantalla del móvil (1170×2532) con su título y, por cada explicación, la caja de la parte a la que se refiere (medida justo antes y después de la captura; si algo se ha movido, se repite). Los textos se escriben en el propio spec: objetivos, diciendo para qué sirve cada parte.
- Para actualizarlos: lanzar el workflow con cada uno de los cuatro specs, descargar sus ramas `rec-<spec>` en una carpeta y ejecutar `node scripts/tutorials.mjs <carpeta>`. Escribe `public/tutorials/<id>/` (las imágenes y `tutorial.json`, un paso por explicación con el recuadro ajustado a lo que se ve y el mismo margen por los cuatro lados) y lista las explicaciones que no encontraron su parte.

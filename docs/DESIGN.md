# Sistema de diseño

> **MAGMA (noviembre 2026).** Toda la app, también la de cada club (`.site`), usa el **fondo negro** `#0b0b0c`, texto blanco cálido `#f7f6f3`, gris de apoyo `#a1a1a6` (7,6:1) y el **naranja magma** `#ff6a1a` (6,7:1 sobre negro) para el botón principal, el foco y los acentos. Las tarjetas de los clubes (`.panel`, `.site-card`) son un gris un punto más claro (`#141416`) con una línea fina. El color del club entra como `--site-brand` (rellenos con texto blanco), `--site-brand-deep` (degradados) y `--site-brand-light` (texto y líneas sobre negro: sección activa del menú). La cabecera única es `ClubHeader` (una sola barra con las secciones de esa persona, en el orden de `src/modules/registry.ts`).
>
> **Logo.** `MagmaLogo` (`src/components/brand/magma-logo.tsx`, trazados en `magma-paths.ts`): MAGMA con la **G en naranja** (un anillo abierto cuya barra lleva el **volcán**); con `tagline` añade «gestión de clubes deportivos»; con `mark` dibuja solo la G (icono, favicon). La animación (las letras suben desde el suelo, el anillo naranja se dibuja y el volcán asoma sobre la barra) suena al entrar, en la consola de plataforma, al abrir la app instalada y en el «Con MAGMA» del pie. Respeta «reducir movimiento». Los trazados salen tal cual del pack «MAGMA_logo_final» (originales en `public/brand/`). Los iconos (`src/app/icon.svg`, `apple-icon.png`, `favicon.ico`) son la G naranja sobre negro.
>
> **Pulido (diciembre 2026).**
> - **Modo claro** opcional en la app del club. Cada persona lo elige en su menú, en «Apariencia»: Oscuro (por defecto), Claro o Como el dispositivo. Se guarda en ese dispositivo (`localStorage`, clave `magma-theme`) y un script en `<head>` (`src/modules/site/theme-script.ts`) pone `html[data-theme="light"]` antes de pintar. Los tokens claros están en `globals.css`. En claro, el naranja de texto y foco pasa a `#c2410c` y el color del club usa `--site-brand`. Una zona con foto, como la portada de Inicio, sigue oscura con `.on-dark`. Los colores de líneas y menú son variables (`--line-strong`, `--line-hover`, `--nav-dim`, `--nav-icon`, `--glass`, `--glass-line`): no se escriben a mano.
> - **Dos columnas en ordenador**: `.split` con dos `<div>` de secciones pone las dos mitades de una ficha larga (jugador, sesión, partido) lado a lado desde 1280 px; si una mitad queda vacía, la otra ocupa todo el ancho.
> - **Pantallas vacías**: `EmptyState` (icono, título, una frase y, si toca, el botón para empezar).
> - **Borrar**: `ConfirmButton` pide un segundo toque con una frase de lo que pasa.
> - **Gráficas del Panel**: `src/components/charts/month-charts.tsx`, sin librerías y con tabla oculta para lectores de pantalla.

> Lo que sigue es la referencia histórica del primer estilo (blanco y negro); los componentes siguen las mismas reglas de forma.

Blanco y negro, inspirado en la web de un gran club de fútbol: muy pocos elementos en pantalla, tipografía condensada enorme en mayúsculas, contornos finos en lugar de cajas grises, y el color del club solo donde identifica al club.

## Colores

| Token | Valor | Uso |
| --- | --- | --- |
| Negro | `#000000` | Fondo de toda la aplicación y navegación |
| Blanco | `#FFFFFF` | Texto, botón principal, franja de secciones, bloque con el nombre del club |
| `--muted-foreground` | `#A6A6A6` | Texto de apoyo (8,6:1 sobre negro) |
| `--border` | blanco al 16 % | Contornos de las tarjetas y líneas finas entre filas |
| `--input` | blanco al 32 % | Línea inferior de los campos; blanca al escribir |
| `--destructive` | `#FF7B72` | Errores y acciones destructivas |

## El color del club

El club elige dos colores en Ajustes (`src/core/branding/theme.ts`):

- **Principal** (`--brand-fill`): la pista de la portada del club, su distintivo en la lista de clubes y la primera tarjeta de "Tu club". Si es tan oscuro que no se distingue del negro, se aclara lo justo (contraste 3:1) sin cambiar el tono.
- **Secundario** (`--brand-secondary`): el entorno de la pista en la portada.

Botones, foco, interruptores y marcas de sección activa son blancos en todos los clubes.

## Tipografía

- **Barlow Condensed** (500–800): títulos, navegación, botones, insignias y cifras, siempre en mayúsculas.
- **Barlow** (400–600): texto, etiquetas, tablas y correos electrónicos.

Se sirven desde el propio proyecto (`@fontsource/*`), subconjunto latino.

## Componentes

- **Botones**: rectos. Principal blanco con texto negro; secundario con contorno blanco que se rellena al pasar el ratón.
- **Campos**: sin caja, una sola línea inferior que se vuelve blanca al escribir.
- **Tarjetas** (`.panel` y mosaicos): contorno fino redondeado sobre negro, sin relleno. Los mosaicos grandes llevan el nombre sobreimpreso abajo.
- **Listas y tablas**: filas separadas por líneas finas, cabecera en mayúsculas condensadas, la fila se aclara al pasar el ratón.
- **Página** (`.page`): ancho máximo 1400 px y margen superior que deja sitio al bloque blanco del nombre del club.

## Navegación

- **Una sola barra superior** (desde R1) con las secciones que la persona puede abrir, en este orden: Inicio, Jugadores, Entrenamientos, Torneos, Reservas, Pagos, Avisos, Equipo. Los ajustes del club van en el menú de la cuenta. Sin buscador.
- **Grupos / Equipos** (R3) se abren desde Entrenamientos (botón con la palabra del deporte; «Mis grupos» / «Mis equipos» para el entrenador). Si el club no tiene el módulo de entrenamientos, siguen en la barra.
- **Móvil**: las cuatro primeras secciones abajo y el resto en «Más».

## Fase 1: lo que pide la administración

- **Ficha**: sexo, municipio (sugiere los de Lanzarote) y deporte adaptado. «Emergencia y salud» y «Documentos» en la ficha; la familia los rellena desde su móvil.
- **Protección y ayuda** (menú de la cuenta, para todos): quién es el delegado, 112 y Fundación ANAR, formulario «Pedir ayuda», protocolo del club, «Tu certificado» para el equipo técnico y, para la directiva, el cumplimiento (certificados en vigor) y la designación del delegado.
- **Gastos** (Pagos → Gastos) con factura y subvención; **Memoria de temporada** (Ajustes o Pagos) imprimible y en CSV.

## Fase 3: familias

- **Mi semana** (barra, para familias y jugadores): lo pendiente arriba (pagos vencidos, autorización obligatoria que falta), la semana día a día con entrenamientos (con «va / no va»), partidos (con la convocatoria) y pagos que vencen, y abajo «Avisos en este móvil» y el enlace de calendario.
- **Carnet**: una tarjeta por jugador con los colores del club y el QR; «Ver lo que sale al escanearlo» y renovar.
- **Inscripción online** (`/inscripcion/<club>`, también `?lang=en`): con la marca del club; se elige quién inscribe, deportista, contacto y autorizaciones con su texto completo plegado. Es la única parte de la app en inglés.
- **Inscripciones** (directiva, desde Jugadores y Ajustes): solicitudes nuevas con aprobar e invitar o descartar, el enlace y el QR para carteles, y abrir o cerrar con una nota.

## Fase 2: instituciones

- **Zona de la institución** (`/institucion/<slug>`): pestañas Panel, Instalaciones, Juegos Escolares, Centros y Equipo. Se entra desde «Tus clubes», con su propia tarjeta.
- **Panel**: cifras grandes arriba, tablas por edad y sexo, municipio, deporte y club, y los gastos imputados a sus subvenciones. Curso escolar, año actual o anterior. Se imprime y se descarga en CSV. Explica siempre que no hay nombres y qué significa «<3».
- **Instalaciones**: tarjeta por instalación con el % de ocupación; dentro, la semana tipo (días × espacios), la ocupación por club y el formulario para asignar franjas.
- **Juegos Escolares**: edición → competiciones → equipos (aceptar), calendario con resultados y clasificación. El centro (`/centro/<id>`) y el club (`Juegos Escolares` en Ajustes) ven lo mismo en modo lectura y un «Inscribir un equipo» mientras está abierta.
- En el club: «Instituciones» en Ajustes (vincular y desvincular) y «Horarios en instalaciones municipales» al final de Entrenamientos para el equipo técnico.

## Pasar lista (R3)

- Cuatro botones por jugador; el elegido se colorea: Presente blanco, Tarde ámbar, Justificado gris con borde, Falta rojo. Así se ve de un vistazo quién falta.
- «Añadir jugador a prueba» al final de la lista: nombre, apellidos y teléfono opcional. Queda en el grupo con la etiqueta «A prueba».
- Correo «¿Vienes?»: se activa en Entrenamientos → Días sin entrenamiento → Convocatoria. Llega la mañana del entrenamiento a quien no ha respondido, con «Va» y «No va»; la página del enlace pide confirmar con un botón.

## Rendimiento

- Todas las páginas usan Partial Prerendering: el armazón llega al instante y lo que depende de la sesión se transmite después, dentro de `Suspense`.
- Los datos públicos del club van cacheados con `"use cache"` y etiquetas por club (ver `docs/SECURITY.md`).
- La foto de portada de «Inicio» (se sube en *Ajustes del club*) se sirve con `next/image` (AVIF/WebP, tamaño según la pantalla; la portada con `preload`). Las fotos subidas tienen nombre único, así que se cachean 30 días sin riesgo de ver una versión antigua.
- Nada de librerías pesadas en el navegador sin necesidad: el cliente de Supabase se carga solo al subir una imagen y zod no llega a las páginas (constantes compartidas en `statuses.ts`, `audience.ts`, `timezones.ts`; `src/core/env.ts` valida a mano).
- Medición: Moto G4 con la CPU 4× más lenta, compilación de producción (ver el informe de la fase).

## Vocabulario (fase I1)

Un mismo nombre en el menú, el título y los mensajes:

- **Pagos**: la sección de dinero del club (antes «Tesorería»). Las familias y los deportistas ven en la misma dirección **Mis pagos**: lo que tienen pendiente, cómo pagarlo y sus justificantes. Ahí llevan los recordatorios de pago.
- **Tipo de cuota**: lo que se cobra cada periodo (p. ej. «Cuota mensual escuela, 30 €»).
- **Recibo**: lo que debe un jugador por un concepto y una fecha (antes «cargo»).
- **Justificante de pago**: el documento de un pago ya hecho (antes «recibo»).

## Inicio por persona (fase I2)

La primera sección del inicio es **Hoy** (`src/modules/site/components/home-today.tsx`), distinta para cada uno:

- **Familias y deportistas**: el próximo entrenamiento con «va / no va», lo que tienen pendiente de pagar (lleva a «Mis pagos») y los avisos sin leer. Debajo, sus jugadores, los entrenamientos de las dos próximas semanas y sus pagos.
- **Equipo técnico y directiva**: tarjetas con lo que pide atención, solo las que cada uno puede ver (entrenamientos de hoy, recibos atrasados, solicitudes de prueba nuevas, avisos sin leer, invitaciones pendientes, jugadores activos) y la lista de sesiones de hoy con **Pasar lista** a un toque.
- La guía de primeros pasos solo aparece mientras falte algo, con barra de progreso. «Tu club» es una cuadrícula compacta con las mismas secciones que el menú de cada persona; las familias no la ven.

## Deporte del club

Cada club tiene un deporte (`clubs.sport`, `src/core/sports.ts`). Cambia las palabras de la app: «campo» (fútbol, rugby), «pista» (fútbol sala, baloncesto, voleibol, raqueta, atletismo) o «gimnasio» (gimnasia); «Equipos» en los deportes de equipo y «Grupos» en el resto. Se usa `ctx.terms` en las pantallas; nunca se escribe «pista» a mano fuera de Reservas. A partir de R5 decidirá también si el club tiene Partidos, Torneos o Competiciones.

- Cada deporte trae sus categorías (fútbol: prebenjamín… sénior; baloncesto: babybasket… sénior; natación: prebenjamín… máster…). En Catálogos, «Cargar categorías de <deporte>» añade las que falten.
- Natación: «piscina» y «Grupos»; sus pruebas y marcas, en Competiciones (R5).

## Competición (R5)

Módulo `competitions`, incluido en el plan. La sección de la barra cambia de nombre según el deporte (`navLabel`):

- **Partidos** (deportes de equipo): rival, casa/fuera, fecha, lugar, competición y equipo. En cada partido: **convocatoria** con titulares (por defecto los jugadores del equipo; «Ver todos» para traer a otros), **resultado** y **estadísticas** de cada convocado: minutos, goles o puntos, asistencias y tarjetas (no en baloncesto ni voleibol). **Estadísticas** reúne la temporada: balance V-E-D, goles a favor y en contra, racha actual y mejor racha, últimos 5, gráfica de resultados partido a partido y gráficas de minutos, goles, asistencias y titularidades por jugador (filtrable por equipo).
- **Competiciones** (natación y atletismo): cada competición (en natación, con piscina de 25 o 50 m) lleva las **marcas** de sus deportistas por prueba (tiempo o distancia; se escriben como en las actas: «1:02.34», «5,42»). Se marca la «Mejor marca» y **Marcas personales** muestra la mejor de cada uno por prueba (y piscina) con su evolución. Gimnasia: nota por aparato.
- Deportes de raqueta: su competición siguen siendo los **Torneos**.
- **Fichas por deporte (fase 4)**: cada deporte apunta lo suyo (`src/modules/competitions/sport-rules.ts`). Fútbol y fútbol sala: minutos, goles, asistencias y tarjetas. Baloncesto: tiros libres, canastas de 2, triples (los puntos se suman solos), asistencias y faltas (con 5, «eliminado por faltas»), y marcador por cuartos con dos prórrogas. Voleibol: puntos y sets (el resultado sale de los sets). Rugby: ensayos, conversiones, golpes de castigo, drops y tarjetas, y marcador por partes. Lucha canaria: agarradas ganadas y luchadores tumbados; el resultado son los luchadores eliminados de cada equipo (12-9).
- **Tarjetas y sanciones** (fútbol y fútbol sala): amarillas acumuladas por competición, quién está sancionado y dónde cumplió; el ciclo se cambia ahí mismo (administración). En la convocatoria sale en rojo «Sancionado: 1 partido por cumplir».
- **Conmociones** (rugby): apuntar el golpe, el día sin síntomas y el alta; la página dice cuándo puede volver y qué falta. En la convocatoria, ese jugador sale en gris con el motivo y no se puede marcar.
- **Marcas (fase 4)**: viento en velocidad y saltos horizontales («+2,4 m/s · no homologable» en rojo), nota D + E − penalización en los aparatos de artística, **Relevos** en cada competición (cuatro postas) y **Mínimas** que pone el club: la marca que llega lleva la etiqueta «Mínima: Campeonato de Canarias» (no cuentan las de viento no homologable).
- **Ranking de raqueta** (Torneos → Ranking): individual, dobles por jugador y parejas, con sistema Elo a partir de los partidos jugados en los torneos.
- Todo el club ve el calendario y los resultados; convocatoria, estadísticas y marcas de cada jugador solo las ve quien puede ver a ese jugador (dirección, sus entrenadores y su familia). Escriben administración y entrenadores (`competitions.manage`).

## Entrenador (fase 5)

- En **Entrenamientos**, el cuerpo técnico tiene cuatro botones nuevos: Biblioteca, Evaluaciones, Lesiones y Pizarra.
- **Plan de la sesión** (en cada sesión): ejercicios por partes (calentamiento, parte principal, vuelta a la calma) con sus minutos y el total frente a la duración de la sesión («se pasa de tiempo»). Se añaden de la biblioteca (los del club primero y luego los de MAGMA del deporte) o escritos a mano, se suben, bajan o quitan, y se puede copiar el plan de otra sesión del mismo grupo.
- **Biblioteca**: la base de MAGMA para el deporte del club y los ejercicios propios («Del club»), por partes de la sesión.
- **Evaluaciones**: por trimestre, la lista de jugadores de cada grupo con su estado (sin evaluar, borrador, publicada y la media). En cada jugador, cinco criterios del deporte con botones del 1 («A mejorar») al 5 («Excelente»), comentario para la familia, «Guardar borrador» o «Publicar para la familia», y la evolución trimestre a trimestre con flechas de subida o bajada.
- **Lesiones**: lesionados ahora e historial; «Actualizar o dar el alta» con el día desde el que está recuperado. En pasar lista y en la convocatoria sale en rojo «Lesionado · vuelta prevista el …» (avisa, no bloquea).
- **Pizarra**: campo, pista o red según el deporte; fichas propias (color del club) y rivales con número, balón, flechas continuas o discontinuas (pase), mover con el ratón, el dedo o las flechas del teclado, borrar y «Empezar de cero». Las jugadas se guardan con nombre.
- **Directo** (en cada partido): «Llevar el partido en directo» → «Empezar el directo». Marcador grande, minuto que corre solo (se puede corregir), jugador, botones por deporte («Gol», «Canasta de 2», «Triple», «Ensayo»…, y lo mismo del rival), tarjetas, cambios y notas, minuto a minuto con opción de borrar una línea, y «Terminar partido», que rellena resultado y fichas. Todo el club lo sigue con el aviso rojo «En directo» en la ficha del partido; la página se actualiza sola cada 10 segundos.
- **Seguimiento** (familias y jugadores, en la barra): evaluaciones publicadas con su evolución y el último comentario del entrenador, y las lesiones.

## Pago online

- **Pagos → Cobro online** (tesorería): mientras MAGMA no tenga Stripe configurado, avisa de que se está terminando de activar. Después: «Conectar con Stripe» (abre el alta de Stripe), «Seguir con el alta» si falta algo, y con la cuenta lista «Activar / Desactivar el pago online» y «Abrir el panel de Stripe». Debajo, los últimos pagos online y, en rojo, los pagados sobre un recibo anulado (para devolverlos).
- **Familias** (Mis pagos): «Pagar con tarjeta» en cada recibo pendiente; paga lo que falta en la página de Stripe y vuelve con «Pago hecho»: el recibo pasa a pagado solo en unos segundos, con su justificante.

## Volcano, el asistente (R6)

- Botón pequeño con el logo de Volcano (un globo de conversación con el volcán naranja dentro, opción «Bocadillo» elegida en noviembre de 2026; el globo se dibuja y el volcán sube al abrir el chat) y la palabra «Volcano» (en el móvil solo el icono) **arriba a la izquierda** de la barra de cada club, delante del escudo, y en la cabecera de la consola de la plataforma. Al tocarlo, el chat se abre desde la izquierda: panel de 28 rem en el ordenador, pantalla completa en el móvil.
- Saludo con el nombre, cuatro preguntas sugeridas según el perfil, el deporte y las secciones del club (`src/modules/volcano/suggestions.ts`), y el campo para escribir (Intro envía, Mayús+Intro salta de línea). Mientras consulta, dice qué está mirando («Consultando el calendario…», «Consultando el tiempo…»). Las respuestas llevan negritas, listas, enlaces «Cómo llegar» a Google Maps, enlaces a la pantalla de la app (cierran el panel) y las fuentes de internet como etiquetas.
- «Conversaciones guardadas» (reloj) y «Nueva conversación» (+) en la cabecera del panel; cada conversación se puede borrar, o todas. Debajo del campo, siempre: usa solo lo que tú puedes ver y puede equivocarse.
- El código del chat se descarga solo al abrir el panel (`next/dynamic`), así no pesa en el resto de páginas.
- Sin clave del AI Gateway, el panel abre igual y explica que se está terminando de conectar.

## Formularios (fase I3)

- **Fechas siempre dd/mm/aaaa** (`src/components/forms/date-field.tsx`): el campo de fecha nativo sigue el idioma del navegador (a menudo mm/dd/yyyy). Se escriben los números y las barras salen solas, o se abre el calendario con el botón. El formulario sigue recibiendo yyyy-mm-dd. `TextField type="date"` lo usa automáticamente.
- **«(opcional)»** junto a la etiqueta (`optional` en `TextField`, `SelectField` y fechas) en los formularios largos: se marca lo que puede quedar vacío, que es la minoría.
- **Filtros que se aplican solos** (`AutoFilterForm`): elegir una opción actualiza la lista al momento, y el buscador tras una pausa al escribir. Sin JavaScript sigue siendo un formulario normal.
- **Bloques plegables y «Guardar» siempre visible** (`FormSection`, `StickySubmit`) en los formularios largos (ajustes de la web, ajustes de pagos). Un bloque con un error se abre solo.

## Web pública (fase I4)

- En el móvil, quien visita la web sin sesión tiene siempre abajo el botón **«Prueba gratis»**; se aparta mientras el formulario de prueba está en pantalla.
- El formulario de prueba pide primero solo lo necesario (deportista, correo y grupo). Año de nacimiento, teléfono, tutor y mensaje van en un bloque plegable «Añadir más datos (opcional)», que se abre solo si alguno tiene un error.
- Las lecturas públicas cacheadas lanzan un error si la base de datos falla, en vez de devolver «nada»: un error nunca se guarda en la caché, así que un fallo momentáneo no puede mostrar «web no publicada» durante minutos.

## Seguridad de la cuenta (diciembre de 2026)

- **Código de verificación** (`/login/codigo`): ya no se muestra (sin verificación en dos pasos desde el 7 de diciembre de 2026); queda solo mientras la base de datos no tenga la migración `20261212000100`.
- **Mi cuenta → Verificación en dos pasos**: quitada el 7 de diciembre de 2026; `/account/seguridad` lleva a Mi cuenta.
- **Sesión cerrada por inactividad**: el login lo explica en una línea («hemos cerrado tu sesión para proteger tus datos»).
- Los mensajes de bloqueo (demasiados intentos, posible robot) dicen qué hacer: esperar unos minutos o recargar.

## Descuentos y plazos (diciembre de 2026)

> Los descuentos automáticos se quitaron el 6 de diciembre de 2026: ya no hay pantalla de Descuentos, ni casilla de familia numerosa, ni «Se le aplican los descuentos del club». Quedan los plazos y el importe propio por jugador.

- **Pagos → Descuentos**: tres porcentajes (2.º hermano, 3.º y siguientes, familia numerosa) y debajo, para comprobarlo, las familias de hermanos que detecta la app (orden y descuento de cada uno) y quién está marcado como familia numerosa.
- **Tipos de cuota**: casilla «Se le aplican los descuentos del club» y, en las cuotas anuales o de una vez, «Cómo se paga» (de una vez o en 2–12 plazos mensuales). La lista dice «en 3 plazos · sin descuentos» cuando aplica.
- **Ficha económica**: casilla «Familia numerosa» con la fecha de caducidad del título, y «Pago a plazos» al asignar una cuota. Cada recibo con descuento lo dice, también a la familia y en el justificante.

## Encuestas (diciembre de 2026)

- **Nuevo aviso → Encuesta**: casilla «Añadir una encuesta al aviso»; al marcarla, pregunta, opciones (2–10, «Añadir opción» y «Quitar»), «Se pueden elegir varias», «Con nombres» y fecha de cierre opcional.
- **En el aviso**: la pregunta, el estado («Abierta hasta el…», «Cerrada») y las opciones como botones grandes. Tras votar, barras con votos y porcentaje, marcando «(tu voto)»; se puede cambiar el voto mientras esté abierta. Quien la creó ve además «votos/destinatarios», los nombres si es con nombres y «Cerrar la encuesta».
- **Lista de avisos**: «con encuesta» junto a la fecha.

## Panel del club (diciembre de 2026)

- **Inicio de la directiva**: casilla «Alertas» con el número de cosas por mirar (en rojo si hay alguna), que lleva al panel.
- **Panel del club** (`/gestion/panel`, también en el menú de la cuenta): cuatro cifras (jugadores en activo con la diferencia desde el inicio de temporada, altas, bajas y deuda de más de 30 días), un aviso si hay inscripciones por revisar y tres listas: «Han dejado de venir» (con el último día que vino), «Recibos atrasados» (con lo que debe) y «Documentos que caducan». Cada nombre lleva a su ficha.

## Tienda (diciembre de 2026)

- **Tienda** en la barra (clubes con pagos): tarjetas de prendas con precio, tallas y «Pedir …», que abre talla, cantidad y «Nombre y dorsal» si se personaliza. Si la familia tiene varios hijos, elige para quién.
- **Quien lleva los pagos**: «Nueva prenda», «Editar» y «Retirar de la venta» en cada tarjeta, la tabla «Para el proveedor» (con CSV) y los pedidos en curso con «Marcar: encargado al proveedor / entregado» y «Cancelar pedido».
- **Familias**: «Tus pedidos» con su estado y el del recibo; pueden cancelar mientras no se haya encargado.

## Domiciliación (diciembre de 2026)

- **Pagos → Ajustes**: bloque «Domiciliación bancaria (SEPA)» con el identificador de acreedor y el BIC.
- **Familias** (Mis pagos y la ficha del jugador): «Domiciliación bancaria», un renglón por hijo con «Domiciliar sus recibos» (titular, IBAN, texto legal del mandato y casilla de aceptación) o la cuenta enmascarada (`ES91 •••• 1332`) con «Quitar domiciliación».
- **Ficha económica**: sección «Domiciliación» con el mandato en vigor y «Apuntar un mandato firmado en papel» / «Cambiar la cuenta».
- **Pagos → Remesas**: preparar una remesa (fecha de cobro y recibos que vencen hasta) y la lista de remesas con estado y total. En cada remesa: «Descargar fichero SEPA», los pasos para subirlo al banco, «Marcar como cobrada», «Anular la remesa» y, ya cobrada, «Devuelto» en cada recibo.

## Fotos (diciembre de 2026)

- **Fotos** en la barra: álbumes en tarjetas con portada, equipo (o «Todo el club»), fecha y recuentos. Quien gestiona: «Nuevo álbum» (título, fecha, equipo) y, si hay, «Peticiones de retirada» arriba.
- **Álbum**: cuadrícula de miniaturas; al tocar una se abre el visor arriba (`?foto=…#visor`) con anterior/siguiente, «Descargar», quién sale y, para quien gestiona, «¿Quién sale?» (los jugadores sin consentimiento de imagen aparecen desactivados), «Volver a mostrarla» y «Borrar la foto». Las familias ven «¿Sale tu hijo o hija y prefieres que no?» → «Pedir que se retire».
- **Subir**: «Subir fotos» abre la galería o la cámara del móvil, admite varias; el navegador las pasa a WebP (1600 px y miniatura de 480 px, sin la ubicación) y las sube una a una con «Subiendo 3 de 12…».
- **Vídeos**: «Enlace del vídeo» (https) y título; se listan con el origen («En YouTube», «En Google Drive»…).
- **Inicio** (quien gestiona fotos): tarjeta «Fotos por revisar» cuando una familia pide retirar una foto.

## Sin cobertura (diciembre de 2026)

- **Qué funciona sin señal**: pasar lista y apuntar el directo de un partido. Lo apuntado queda en el móvil (`localStorage`, cola `magma-offline-queue-v1`, `src/core/offline/queue.ts`) y se envía solo al volver la conexión (cada 20 s mientras quede algo, y al recuperar la red).
- **Aviso** (abajo, en todas las páginas del club): «Sin conexión · 2 cambios guardados en el móvil. Se enviarán solos.», «Enviando…», «Enviar ahora» y, si algo no entra, el motivo con «Entendido».
- **Lista**: «Sin conexión: la lista queda guardada en el móvil…». La última versión de cada lista sustituye a la anterior. Al enviarla lleva la hora en que se pasó: si otra persona marcó a un jugador después, gana esa marca y el entrenador lo ve («Otra persona cambió después a Lucía Pérez: se queda su marca.»). «Añadir jugador a prueba» necesita conexión.
- **Directo**: cada botón funciona sin señal; el marcador grande ya cuenta lo pendiente y debajo sale «En el móvil, pendiente de enviar» con cada línea (se puede quitar). Cada evento lleva un id creado en el móvil: enviarlo dos veces lo guarda una vez. Borrar una línea sin señal queda en «Se borrará al volver la conexión». «Terminar partido» espera a que no quede nada pendiente y a tener conexión.
- **Abrir páginas sin señal** (`public/sw.js`): el service worker guarda la última versión de las páginas de entrenamientos, de cada sesión y del directo, con sus scripts y estilos. El inicio prepara sola las sesiones de hoy de quien pasa lista y la lista de partidos, los directos de las próximas 24 h. Otra página sin conexión muestra `public/offline.html`. Al ir a `/login` (cerrar sesión) se borran las páginas guardadas; los cambios pendientes solo se envían con la sesión de quien los hizo.

## Alta directa (diciembre de 2026)

- **Tres puertas al mismo MAGMA**: institución (Cabildo), a medida (formulario «Cuéntanos tu club») y alta directa (`/alta`). Cada club guarda quién paga y puede cambiar de puerta sin perder nada.
- **`/alta`**: «Gratis durante 30 días, sin tarjeta. Después, X € al mes…». Sin sesión: «Crear cuenta» / «Ya tengo cuenta» (vuelven aquí). Con sesión: nombre del club (propone la dirección), dirección, deporte, dónde está y aceptar las condiciones → «Crear mi club».
- **Primeros pasos** (`/gestion/empezar`): barra de progreso y pasos que se marcan solos (escudo, grupos, jugadores, familias, entrenadores, horario, cuotas, tarjeta), con el enlace a cada sitio; al final, «¿Prefieres que te lo montemos nosotros?». En el inicio, tarjeta «Primeros pasos 3/8» mientras dura la prueba.
- **Suscripción** (menú de la cuenta, administradores): estado, precio, fin de la prueba o próximo cobro, «Añadir tarjeta» (Stripe Checkout; no se cobra hasta que acaba la prueba) y «Gestionar el pago y las facturas» (portal de Stripe). Si lo paga una institución o es a medida, lo dice y no hay botones.
- **Aviso** bajo la barra: «Te quedan 5 días de prueba gratis», «No se ha podido cobrar…» o, en rojo, «solo lectura». Los entrenadores ven por qué no pueden cambiar nada.
- **Consola**: «Precio y alta directa» (precio, días de prueba, alta abierta), columna «Pago» en la lista de clubes y «Forma de pago» en cada club.

## Orden y limpieza (10 de diciembre de 2026)

Reglas que pidió la dirección para que toda la app se vea limpia y premium. Valen para cualquier pantalla nueva.

- **Título en una línea.** `PageHeader` ajusta el tamaño al ancho (hasta 24 letras); los títulos más largos (un nombre, un partido) pasan a dos líneas más pequeñas.
- **Sin explicaciones en letra pequeña.** Ni bajo el título ni bajo los subtítulos ni como ayuda de los formularios. Quedan los avisos de lista vacía, los datos de esa pantalla (`meta`: fecha, lugar, correo), las reglas de formato (contraseña, dirección del club) y los avisos antes de algo que no se puede deshacer. Lo que hay que saber pero no a diario (datos de salud, cómo se calculan cuotas o remesas, protocolo de conmociones, quién atiende protección) va plegado al final en `HowItWorks` («Cómo funciona»). Lo más importante de la app se explica una sola vez, en el tutorial general; ningún apartado lleva el suyo.
- **Cajas (`.chip`).** Filtros, pestañas, acciones secundarias, descargas, «volver» (`BackLink`, con ‹) y anterior/siguiente (‹ ›) son cajas con borde fino; la elegida va rellena (`aria-current` o `.chip-on`). Nada de pastillas redondas ni enlaces subrayados para esto.
- **Un botón principal por página**, a la altura del título en el ordenador y debajo en el móvil. El resto de acciones de la cabecera, en una fila de cajas que en el móvil se desliza de lado (`.page-actions`); los filtros largos igual (`.chip-row`).
- **Menú de arriba en el ordenador:** seis apartados y el resto en «Más» (las secciones «próximamente» nunca ocupan uno de los seis).
- **Cifras (`.figures`):** un solo bloque compacto, de dos en dos en el móvil y en fila desde el portátil; `data-cols="3"` para tres.
- **Tablas:** en el móvil cada fila es una tarjeta con el nombre de cada columna (`Table` copia los títulos; `stack={false}` lo desactiva).
- **Ajustes del club** en pestañas (Nombre y colores, Escudo y portada, Deporte), por `?seccion=`.

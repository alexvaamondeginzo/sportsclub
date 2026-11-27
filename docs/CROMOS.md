# MAGMA Cromos

Álbum de cromos digitales ligado al Fantasy (de momento, fútbol y fútbol sala).

## Sobres

Cada lunes, al cerrarse la jornada (lunes 00:00, hora de Canarias), cada jugador del Fantasy que jugó tiene un sobre. Su calidad depende de los **puntos de esa jornada** dentro de su liga (deporte + categoría), no de la general:

| Sobre | Para | Cromos | Legendaria · Épica · Rara |
|---|---|---|---|
| Magma | el 5 % mejor | 6 | 10 % · 30 % · 40 % |
| Lava | el 15 % siguiente | 5 | 4 % · 20 % · 40 % |
| Roca | el 60 % central | 5 | 1 % · 8 % · 31 % |
| Ceniza | el 15 % siguiente | 4 | 0,5 % · 5 % · 25 % |
| Arena | el 5 % final | 3 | 0 % · 3 % · 20 % |

El resto de cada sobre son cromos comunes. Se abre desde *Cromos* («Abrir sobre») y los cromos entran solos en la colección (con «Nuevo» o «×2» si está repetido). Solo hay un sobre por jugador y semana. En ligas pequeñas los porcentajes se aplican igual: de 2 jugadores, el primero se lleva el Magma y el segundo el Roca.

## Cromos

- **Clubes** (raros): uno por club con MAGMA del deporte, con su logo y su color.
- **Estadios** (épicos): las instalaciones municipales que cargan las instituciones.
- **Jugadores** (comunes): los del Fantasy. Con el consentimiento «Cromos de MAGMA» de la familia salen con **foto y nombre** (nombre e inicial del apellido); sin él, solo con su **alias** y sin foto.
- **Especiales** (épicos o legendarios): los que añada MAGMA (pendiente: pantalla en la consola de plataforma).

## Fotos de los jugadores

- Se suben desde la ficha del jugador (*Foto*), solo quien puede editar fichas. Se reducen a 600 px en WebP en el navegador.
- Se guardan en un bucket **privado** (`player-photos`) y la app las firma en el servidor durante una hora, solo cuando la base de datos permite enseñarlas (consentimiento).

## Base de datos

Migraciones `20261127000100_sticker_consent.sql` (consentimiento `stickers`) y `20261127000200_stickers.sql`: `sticker_cards` (catálogo común), `sticker_packs`, `sticker_pack_cards` y `sticker_collection`; `sticker_open_pack(jugador)` abre el sobre de la semana y `sticker_album(jugador)` devuelve el álbum con lo que tiene. Pruebas en `supabase/tests/033_stickers.test.sql`.

## Ideas para después

Momentos de la jornada (gol de la semana, portería a cero), leyendas, islas y municipios, equipaciones, cromos numerados o de edición limitada, insignias de logros, intercambio de repetidos entre compañeros y premios por completar páginas.

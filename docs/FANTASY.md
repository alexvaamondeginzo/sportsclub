# MAGMA Fantasy

Liga estilo fantasy en la que cada jugador compite consigo mismo: suma puntos con lo que hace en el campo. **De momento: fútbol y fútbol sala.** El resto de deportes, abajo como propuesta.

## Cómo funciona

- **Liga:** por deporte y categoría (fútbol · Infantil, fútbol sala · Cadete…), con los jugadores de **todos los clubes de MAGMA**. Fuera del propio club solo se ven el **alias** y el **club**, nunca el nombre.
- **Perfil de juego:** el jugador (o su familia) entra en la liga desde *Fantasy* con un alias (por defecto, iniciales + dorsal: «LP10»), su dorsal y su posición. Entrar es voluntario.
- **Posición:** la elige el jugador. Cuenta desde que la elige (nunca hacia atrás) y solo se puede cambiar **una vez cada 30 días**.
- **Datos:** salen de *Partidos* (lo que el entrenador apunta del acta): minutos, goles, tarjetas y el resultado. Sin trabajo extra.
- **Clasificación:** cuenta hasta la última jornada cerrada (lunes a domingo, hora de Canarias). Los partidos de la semana en curso se ven en el perfil como «jornada en curso».
- **Base de datos:** migración `20261126000100_fantasy.sql` (perfiles, historial de posiciones, `fantasy_breakdown` con el desglose de puntos, `fantasy_standings` y `fantasy_player_games`). Pruebas en `supabase/tests/032_fantasy.test.sql`.

## Puntos: fútbol y fútbol sala

| | Portero | Defensa | Centrocampista | Delantero |
|---|---|---|---|---|
| Gol | +10 | +6 | +4 | +3 |
| Portería a cero (si juega) | +5 | +4 | +2 | +1 |
| Cada 2 goles en contra (si juega) | −4 | −3 | −2 | −1 |

- Minutos: desde 60 (20 en fútbol sala) +2; menos +1; no jugar 0.
- Amarilla −1 · doble amarilla −2 en total · roja directa −3.
- Fuera por ahora (no salen en el acta): asistencias, penaltis parados o fallados, goles en propia.

## Propuesta para el resto de deportes (solo con lo que sale en el acta)

**Baloncesto** (sin posiciones: las estadísticas no dependen de ella)
- Cada 2 puntos anotados +1 · triple +1 extra.
- Jugar +1 · 15 minutos o más +2 (si el acta lleva minutos; si no, solo «jugó»).
- Victoria del equipo +1.
- Eliminado por 5 faltas −2 · técnica o antideportiva −2 · descalificante −4.

**Voleibol** (el acta no recoge puntos por jugador)
- Cada set en pista +1.
- Victoria 3-0 o 3-1 +3 · 3-2 +2 · derrota 2-3 +1.
- Amonestación −1 · penalización −2 · expulsión −3.

**Rugby**
- Ensayo +5 · conversión +1 · golpe de castigo o drop +2.
- Minutos: 40 o más +2; menos +1.
- Amarilla −2 · roja −4. Victoria +2, empate +1.

**Bádminton, pádel y tenis** (con los torneos de MAGMA)
- Partido ganado +3 · perdido ganando un set +1.
- Ganar a un cabeza de serie +2.
- Ronda alcanzada: campeón +10, final +6, semifinal +4, cuartos +2.
- No presentarse −3.

**Natación y atletismo** (con las marcas de Competiciones)
- Participar en una prueba +1.
- Marca personal +5 · mejorarla más de un 2 % +2 extra.
- Puesto: 1º +6, 2º +4, 3º +2.
- Descalificación −2.

**Gimnasia** (con las notas por aparato)
- Participar +1 · mejor nota personal en un aparato +5.
- Puesto: 1º +6, 2º +4, 3º +2.

## Pendiente de decidir

- Si la liga debe ser por categoría o por la competición real (la liga insular, la regional…), cuando haya muchos clubes del mismo deporte.
- Premios o insignias por jornada y por temporada.
- Cuándo empieza y termina la temporada (reinicio de puntos).

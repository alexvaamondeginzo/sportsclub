/**
 * Turns database and Supabase errors into messages for the person using
 * the app: plain Spanish, no SQL, no internal details.
 */
type PgLikeError = { code?: string | null; message?: string | null } | null | undefined;

const KNOWN_MESSAGES: Array<[RegExp, string]> = [
  [/concussion_protocol/i, "Algún jugador sigue en el protocolo de conmoción y todavía no puede jugar. Míralo en «Conmociones»."],
  [/invalid or expired invitation/i, "Esta invitación no es válida, ya se ha usado o ha caducado."],
  [/different email/i, "Esta invitación es para otro correo electrónico."],
  [/confirm your email/i, "Confirma tu correo electrónico antes de aceptar la invitación."],
  [/at least one active admin/i, "El club tiene que conservar al menos un administrador."],
  [/invalid timezone/i, "La zona horaria no es válida."],
  [/clubs_slug_key|duplicate key.*slug/i, "Ya existe un club con esa dirección. Elige otra."],
  [/needs at least one player/i, "Indica al menos un jugador para la invitación de tutor."],
  [/do not belong to this club/i, "Alguno de los jugadores no pertenece a este club."],
  [/cannot change your own membership/i, "No puedes cambiar tu propio acceso. Pide a otro administrador que lo haga."],
  [/remove them instead/i, "Marca al menos un rol. Para que deje de tener acceso, quítalo del club."],
  [/only staff roles/i, "Desde aquí solo se asignan roles del equipo técnico."],
  [/not a member of this club/i, "Esta persona ya no es miembro del club."],
  [/reserved for admins/i, "Ese permiso es exclusivo de los administradores."],
  [/cannot be customised/i, "Los permisos de ese rol no se pueden cambiar."],
  [/already been used/i, "Esta invitación ya se ha usado."],
  [/already has an account/i, "Este jugador ya tiene su propia cuenta."],
  [/only guardian and player invitations/i, "Desde la ficha solo se invita a tutores o al propio jugador."],
  [/not a guardian member|not a player member/i, "Esa cuenta no está vinculada al club con ese rol."],
  [/member is not staff/i, "Esa persona no es del equipo técnico."],
  [/must end after it starts/i, "La hora de fin tiene que ser posterior a la de inicio."],
  [/the range must be/i, "El periodo es demasiado largo."],
  [/player already entered/i, "Ese jugador ya está inscrito en este torneo."],
  [/registration is closed/i, "Las inscripciones de este torneo están cerradas."],
  [/the tournament is full/i, "El torneo ya está completo."],
  [/singles entries have no partner/i, "En un torneo individual no hay pareja."],
  [/player not found/i, "Ese jugador no está activo en el club."],
  [/the draw is made/i, "El sorteo ya está hecho."],
  [/every pair needs two players/i, "Falta la pareja de alguna inscripción. Complétala antes de sortear."],
  [/invalid draw/i, "El sorteo no es válido. Vuelve a intentarlo."],
  [/a match needs a winner/i, "El partido necesita un ganador: revisa los sets."],
  [/the next match is already played/i, "El siguiente partido ya se ha jugado: borra antes ese resultado."],
  [/the match is not ready/i, "Todavía no se sabe quién juega este partido."],
  [/the tournament is not being played/i, "El torneo no está en juego."],
  [/the tournament is closed/i, "El torneo está cerrado."],
  [/invalid status change/i, "Ese cambio de estado no es posible ahora."],
  [/only drafts or cancelled tournaments can be deleted/i, "Solo se pueden borrar borradores o torneos cancelados."],
  [/invalid result/i, "Resultado no válido."],
  [/the court is busy/i, "Esa pista ya está ocupada a esa hora. Elige otra franja u otra pista."],
  [/outside opening hours/i, "Fuera del horario de reservas del club."],
  [/bookings start on the slot grid/i, "Las reservas empiezan en las franjas del club."],
  [/invalid booking length/i, "Esa duración no está permitida en este club."],
  [/too far ahead/i, "Todavía no se puede reservar ese día: el club abre las reservas con menos antelación."],
  [/bookings must be in the future/i, "Esa hora ya ha pasado."],
  [/too many active bookings/i, "Ya tienes el máximo de reservas activas que permite el club. Anula una o espera a que pase."],
  [/too late to cancel/i, "Ya no se puede anular: el plazo del club ha pasado. Habla con el club."],
  [/bookings are made by the club/i, "En este club las reservas las hace el propio club."],
  [/a club booking needs a title/i, "Escribe para qué es el bloqueo o la reserva del club."],
  [/court not found/i, "Esa pista no existe o no está activa."],
  [/an announcement needs at least one target/i, "Elige a quién va el aviso."],
  [/payment exceeds the amount due/i, "El pago es mayor que lo que queda por pagar de ese recibo."],
  [/cannot register a payment on a/i, "Ese recibo está perdonado o anulado: no admite pagos."],
  [/charge with payments cannot be cancelled/i, "Ese recibo ya tiene pagos: no se puede anular. Puedes perdonar lo que falta."],
  [/only pending charges can be/i, "Solo se pueden perdonar o anular recibos pendientes."],
  [/only waived or cancelled charges/i, "Ese recibo no está perdonado ni anulado."],
  [/players are not in this club/i, "Algún jugador elegido no es de este club."],
  [/choose between 1 and 1000 players/i, "Elige entre 1 y 1000 jugadores."],
  [/rate limited/i, "Has hecho esto demasiadas veces seguidas. Espera un rato y vuelve a intentarlo."],
  [/only treasury managers can set an entry fee/i, "Solo quien gestiona los pagos puede poner un precio de inscripción. Deja el precio en 0 o pídeselo."],
  [/only club-wide senders can pin/i, "Solo quien envía avisos a todo el club puede fijarlos."],
  [/you cannot invite yourself/i, "No puedes invitarte a ti mismo como familiar. Pídeselo a un administrador."],
  [/membership of this club is suspended/i, "Tu acceso a este club está suspendido. Habla con el club."],
  [/a revocation cannot be undone/i, "Una retirada no se puede deshacer: crea uno nuevo."],
  [/the account is the only admin/i, "Eres la única persona que administra un club: nombra antes a otro administrador."],
];

export function friendlyDbError(error: PgLikeError, fallback = "No se ha podido completar la operación."): string {
  if (!error) return fallback;
  const message = error.message ?? "";
  for (const [pattern, text] of KNOWN_MESSAGES) {
    if (pattern.test(message)) return text;
  }
  switch (error.code) {
    case "42501":
      return "No tienes permiso para hacer esto.";
    case "23505":
      return "Ya existe un registro con esos datos.";
    case "23514":
    case "22023":
      return "Algún dato no es válido. Revisa el formulario.";
    default:
      return fallback;
  }
}

/** Supabase Auth error messages, translated. */
export function friendlyAuthError(error: { message?: string; code?: string } | null | undefined): string {
  const message = error?.message ?? "";
  const code = error?.code ?? "";
  if (code === "invalid_credentials" || /invalid login credentials/i.test(message))
    return "Correo o contraseña incorrectos.";
  if (code === "email_not_confirmed" || /email not confirmed/i.test(message))
    return "Todavía no has confirmado tu correo. Revisa tu bandeja de entrada.";
  if (code === "weak_password" || /password/i.test(message) && /weak|short|characters/i.test(message))
    return "La contraseña no cumple los requisitos de seguridad.";
  if (code === "over_email_send_rate_limit" || /rate limit/i.test(message))
    return "Se han enviado demasiados correos. Espera unos minutos y vuelve a intentarlo.";
  if (code === "same_password") return "La nueva contraseña tiene que ser distinta de la anterior.";
  return "No se ha podido completar la operación. Inténtalo de nuevo.";
}

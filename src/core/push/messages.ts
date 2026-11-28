/** What a phone notification says. Short, never more than the e-mail would. */
export type PushMessage = { title: string; body: string; url: string; tag: string };

const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);

export function announcementPush(input: { clubName: string; slug: string; announcementId: string; title: string }): PushMessage {
  return {
    title: input.clubName,
    body: clip(`Nuevo aviso: ${input.title}`, 140),
    url: `/club/${input.slug}/avisos/${input.announcementId}`,
    tag: `ann-${input.announcementId}`,
  };
}

export function sessionPush(input: {
  clubName: string;
  slug: string;
  groupName: string;
  when: string; // «martes 2 de diciembre, 18:00»
  change: "cancelled" | "changed";
  reason?: string | null;
}): PushMessage {
  const body =
    input.change === "cancelled"
      ? `Cancelado el entrenamiento de ${input.groupName} del ${input.when}${input.reason ? `: ${input.reason}` : "."}`
      : `Cambia el entrenamiento de ${input.groupName}: ahora el ${input.when}.`;
  return { title: input.clubName, body: clip(body, 160), url: `/club/${input.slug}/mi-semana`, tag: `session-${input.groupName}-${input.when}` };
}

export function callupPush(input: { clubName: string; slug: string; gameId: string; names: string[]; opponent: string; when: string }): PushMessage {
  const who = input.names.length <= 1 ? (input.names[0] ?? "Tu jugador") : `${input.names.slice(0, -1).join(", ")} y ${input.names.at(-1)}`;
  return {
    title: input.clubName,
    body: clip(`${who} ${input.names.length > 1 ? "están convocados" : "está convocado"} contra ${input.opponent}, el ${input.when}.`, 160),
    url: `/club/${input.slug}/mi-semana`,
    tag: `callup-${input.gameId}`,
  };
}

export function paymentPush(input: { clubName: string; slug: string; chargeId: string; description: string; amount: string; overdue: boolean }): PushMessage {
  return {
    title: input.clubName,
    // Generic on the lock screen: what and how much is in the app.
    body: input.overdue ? "Tienes un pago pendiente. Ábrelo para ver el detalle." : "Tienes un pago que vence pronto. Ábrelo para ver el detalle.",
    url: `/club/${input.slug}/pagos`,
    tag: `charge-${input.chargeId}`,
  };
}

/** Stripe's subscription states, folded into the four MAGMA keeps. */
export function mapStripeStatus(status: string): "trialing" | "active" | "past_due" | "canceled" {
  switch (status) {
    case "trialing":
      return "trialing";
    case "active":
      return "active";
    case "canceled":
    case "incomplete_expired":
      return "canceled";
    default:
      // past_due, unpaid, incomplete, paused: money is owed.
      return "past_due";
  }
}

/** Stripe Checkout accepts a trial only if it ends at least 48 hours from now: shorter rests are charged at once. */
export function checkoutTrialEnd(trialEndsAt: string | null, now = Date.now()): number | undefined {
  if (!trialEndsAt) return undefined;
  const end = Date.parse(trialEndsAt);
  return end - now > 49 * 3_600_000 ? Math.floor(end / 1000) : undefined;
}

export type BillingState = {
  mode: "self" | "institution" | "invoice";
  status: "trialing" | "active" | "past_due" | "canceled";
  trialEndsAt: string | null;
  periodEnd: string | null;
  hasCard: boolean;
  readOnly: boolean;
};

const DAY = 86_400_000;

/** Whole days left until a date (0 on the day itself). */
export function daysLeft(iso: string | null, now = Date.now()): number | null {
  if (!iso) return null;
  return Math.max(0, Math.ceil((Date.parse(iso) - now) / DAY));
}

/**
 * The notice a club's admins see at the top of every page, if any: the
 * trial ending soon without a card, a failed payment, or read-only.
 */
export function billingNotice(b: BillingState | null, now = Date.now()): { tone: "info" | "warning" | "blocked"; text: string } | null {
  if (!b || b.mode !== "self") return null;
  if (b.readOnly) return { tone: "blocked", text: "La suscripción está sin pagar: el club está en solo lectura. Añade la tarjeta para seguir usándolo." };
  if (b.status === "past_due") return { tone: "warning", text: "No se ha podido cobrar la suscripción. Revisa la tarjeta para que el club no quede en solo lectura." };
  if (b.status === "trialing" && !b.hasCard) {
    const left = daysLeft(b.trialEndsAt, now);
    if (left === null) return null;
    if (b.trialEndsAt && Date.parse(b.trialEndsAt) < now) return { tone: "warning", text: "Tu prueba gratis ha terminado. Añade la tarjeta esta semana para no quedar en solo lectura." };
    if (left <= 7) return { tone: "info", text: left === 0 ? "Tu prueba gratis termina hoy. Añade la tarjeta para seguir." : `Te ${left === 1 ? "queda 1 día" : `quedan ${left} días`} de prueba gratis. Añade la tarjeta para seguir sin cortes.` };
  }
  return null;
}

/** «Club Deportivo Tías» → «club-deportivo-tias»: the club's address, as a suggestion. */
export function slugify(name: string): string {
  const s = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ñ/g, "n")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return s.length >= 3 ? s : "";
}

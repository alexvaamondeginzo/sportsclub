/** Stripe's minimum for a card payment in euros. */
export const MIN_ONLINE_CENTS = 50;

/** What is still owed on a charge (never negative). */
export function outstandingCents(amount: number, payments: { amount_cents: number }[]): number {
  return Math.max(0, amount - payments.reduce((a, p) => a + p.amount_cents, 0));
}

export type PayableCharge = { status: string; amount_cents: number; paid_cents: number };

/** Can a family pay this charge online now? */
export function canPayOnline(c: PayableCharge, enabled: boolean): boolean {
  if (!enabled) return false;
  if (c.status !== "pending" && c.status !== "partially_paid") return false;
  return c.amount_cents - c.paid_cents >= MIN_ONLINE_CENTS;
}

/** The club's Stripe account: what the board sees. */
export type AccountState = "not_connected" | "pending" | "active" | "restricted";
export function accountState(row: { card_payments: string } | null): AccountState {
  if (!row) return "not_connected";
  if (row.card_payments === "active") return "active";
  if (row.card_payments === "restricted" || row.card_payments === "unsupported") return "restricted";
  return "pending";
}

export type CheckoutEvent = {
  type: string;
  account?: string | null;
  data: { object: { id: string; payment_status?: string | null; amount_total?: number | null; payment_intent?: string | { id: string } | null } };
};

/** What the webhook does with an event from a connected account. */
export function webhookAction(
  e: CheckoutEvent,
): { kind: "record"; session: string; account: string; amount: number; paymentIntent: string | null } | { kind: "close"; session: string; status: "failed" | "expired" } | { kind: "ignore" } {
  const s = e.data.object;
  if (!e.account) return { kind: "ignore" };
  if ((e.type === "checkout.session.completed" || e.type === "checkout.session.async_payment_succeeded") && s.payment_status === "paid") {
    const pi = typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? null);
    return { kind: "record", session: s.id, account: e.account, amount: s.amount_total ?? 0, paymentIntent: pi };
  }
  if (e.type === "checkout.session.async_payment_failed") return { kind: "close", session: s.id, status: "failed" };
  if (e.type === "checkout.session.expired") return { kind: "close", session: s.id, status: "expired" };
  return { kind: "ignore" };
}

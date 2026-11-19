import { paymentReminderEmail, type Rendered, type ReminderStage } from "./templates";

/** A row of public.cron_payment_reminders(): one charge and one recipient. */
export type ReminderRow = {
  club_id: string;
  slug: string;
  club_name: string;
  charge_id: string;
  stage: string;
  description: string;
  amount_due_cents: number;
  due_on: string;
  player_name: string;
  user_id: string;
  email: string;
  full_name: string | null;
  iban: string | null;
  payment_instructions: string | null;
};

const isStage = (s: string): s is ReminderStage => s === "before_3" || s === "after_3" || s === "after_10";

/** Groups the rows into one e-mail per person and club. Pure, for tests. */
export function buildReminderEmails(rows: ReminderRow[], siteUrl: string): { to: string; idempotencyKey: string; mail: Rendered }[] {
  const groups = new Map<string, ReminderRow[]>();
  for (const r of rows) {
    if (!isStage(r.stage) || r.amount_due_cents <= 0) continue;
    const key = `${r.club_id}:${r.user_id}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.values()].map((list) => {
    const first = list[0];
    const items = list
      .map((r) => ({ playerName: r.player_name, description: r.description, amountDueCents: r.amount_due_cents, dueOn: r.due_on, stage: r.stage as ReminderStage }))
      .sort((a, b) => a.dueOn.localeCompare(b.dueOn));
    const ids = list.map((r) => `${r.charge_id.slice(0, 8)}${r.stage}`).sort().join(",");
    return {
      to: first.email,
      idempotencyKey: `pay:${first.user_id}:${ids}`.slice(0, 256),
      mail: paymentReminderEmail({
        clubName: first.club_name,
        recipientName: first.full_name,
        items,
        url: new URL(`/club/${first.slug}/pagos`, siteUrl).toString(),
        iban: first.iban,
        instructions: first.payment_instructions,
      }),
    };
  });
}

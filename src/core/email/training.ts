import { trainingReminderEmail, type Rendered } from "./templates";

/** A row of public.cron_training_reminders(): one session, one player, one recipient. */
export type TrainingReminderRow = {
  club_id: string;
  slug: string;
  club_name: string;
  timezone: string;
  session_id: string;
  starts_at: string;
  ends_at: string;
  group_name: string;
  place: string | null;
  player_id: string;
  player_name: string;
  user_id: string;
  email: string;
  full_name: string | null;
};

export type LinkSigner = (data: { s: string; p: string; u: string; exp: number }) => string;

const hour = (iso: string, tz: string) =>
  new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(iso));

/**
 * Groups the rows into one e-mail per person and club. Each player and
 * session gets its own signed link, valid until the session starts.
 * Pure (the signer is passed in), for tests.
 */
export function buildTrainingEmails(
  rows: TrainingReminderRow[],
  siteUrl: string,
  sign: LinkSigner,
): { to: string; idempotencyKey: string; mail: Rendered }[] {
  const groups = new Map<string, TrainingReminderRow[]>();
  for (const r of rows) {
    const key = `${r.club_id}:${r.user_id}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.values()].map((list) => {
    const first = list[0];
    const sorted = [...list].sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.player_name.localeCompare(b.player_name));
    const items = sorted.map((r) => {
      const token = sign({ s: r.session_id, p: r.player_id, u: r.user_id, exp: new Date(r.starts_at).getTime() });
      const base = new URL(`/r/${token}`, siteUrl);
      const yes = new URL(base);
      yes.searchParams.set("a", "yes");
      const no = new URL(base);
      no.searchParams.set("a", "no");
      return {
        playerName: r.player_name,
        groupName: r.group_name,
        when: `hoy de ${hour(r.starts_at, r.timezone)} a ${hour(r.ends_at, r.timezone)}`,
        place: r.place,
        yesUrl: yes.toString(),
        noUrl: no.toString(),
      };
    });
    const ids = sorted.map((r) => `${r.session_id.slice(0, 8)}${r.player_id.slice(0, 8)}`).join(",");
    return {
      to: first.email,
      idempotencyKey: `train:${first.user_id}:${ids}`.slice(0, 256),
      mail: trainingReminderEmail({ clubName: first.club_name, recipientName: first.full_name, items }),
    };
  });
}

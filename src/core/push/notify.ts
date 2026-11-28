import "server-only";
import { createAdminClient } from "@/core/db/admin";
import type { ReminderRow } from "@/core/email/reminders";
import { dayLabel, localDate, localTime } from "@/modules/training/time";
import { announcementPush, callupPush, paymentPush, sessionPush } from "./messages";
import { pushConfigured, sendPush } from "./send";

/*
 * Who gets each notification is decided in the database (the same people
 * the e-mail goes to); these helpers only fetch them and send. None throws.
 */

const when = (iso: string, tz: string) => `${dayLabel(localDate(iso, tz))}, ${localTime(iso, tz)}`;

export async function pushAnnouncement(input: { announcementId: string; slug: string; clubName: string }): Promise<void> {
  if (!pushConfigured()) return;
  try {
    const admin = createAdminClient();
    const [{ data: a }, { data: people }] = await Promise.all([
      admin.from("announcements").select("title").eq("id", input.announcementId).single(),
      admin.rpc("announcement_email_recipients", { p_announcement: input.announcementId }),
    ]);
    if (!a || !people?.length) return;
    await sendPush(
      people.map((p) => p.user_id),
      announcementPush({ clubName: input.clubName, slug: input.slug, announcementId: input.announcementId, title: a.title }),
    );
  } catch (err) {
    console.error("announcement push failed", { error: err instanceof Error ? err.name : "unknown" });
  }
}

export async function pushSessionChange(input: {
  sessionId: string;
  slug: string;
  clubName: string;
  timezone: string;
  change: "cancelled" | "changed";
}): Promise<void> {
  if (!pushConfigured()) return;
  try {
    const admin = createAdminClient();
    const [{ data: s }, { data: people }] = await Promise.all([
      admin.from("training_sessions").select("starts_at, cancelled_reason, groups(name)").eq("id", input.sessionId).single(),
      admin.rpc("session_push_recipients", { p_session: input.sessionId }),
    ]);
    if (!s || !people?.length || new Date(s.starts_at).getTime() < Date.now()) return;
    await sendPush(
      people.map((p) => p.user_id),
      sessionPush({
        clubName: input.clubName,
        slug: input.slug,
        groupName: (s.groups as { name: string } | null)?.name ?? "tu grupo",
        when: when(s.starts_at, input.timezone),
        change: input.change,
        reason: s.cancelled_reason,
      }),
    );
  } catch (err) {
    console.error("session push failed", { error: err instanceof Error ? err.name : "unknown" });
  }
}

export async function pushCallup(input: { gameId: string; playerIds: string[]; slug: string; clubName: string; timezone: string }): Promise<void> {
  if (!pushConfigured() || input.playerIds.length === 0) return;
  try {
    const admin = createAdminClient();
    const [{ data: g }, { data: rows }] = await Promise.all([
      admin.from("games").select("opponent, starts_at, status").eq("id", input.gameId).single(),
      admin.rpc("callup_push_recipients", { p_game: input.gameId, p_players: input.playerIds }),
    ]);
    if (!g || g.status !== "scheduled" || !rows?.length || new Date(g.starts_at).getTime() < Date.now()) return;
    // One notification per person, naming all of their players called up.
    const byUser = new Map<string, string[]>();
    for (const r of rows) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r.first_name]);
    await sendPush(
      [...byUser].map(([userId, names]) => ({
        userId,
        message: callupPush({ clubName: input.clubName, slug: input.slug, gameId: input.gameId, names: [...new Set(names)].sort(), opponent: g.opponent, when: when(g.starts_at, input.timezone) }),
      })),
    );
  } catch (err) {
    console.error("callup push failed", { error: err instanceof Error ? err.name : "unknown" });
  }
}

const euros = (cents: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(cents / 100);

/** The same payment reminders the e-mails carry (rows from cron_payment_reminders). */
export async function pushPaymentReminders(rows: readonly ReminderRow[]): Promise<number> {
  if (!pushConfigured() || rows.length === 0) return 0;
  return sendPush(
    rows.map((r) => ({
      userId: r.user_id,
      message: paymentPush({
        clubName: r.club_name,
        slug: r.slug,
        chargeId: r.charge_id,
        description: r.description,
        amount: euros(r.amount_due_cents),
        overdue: !r.stage.startsWith("before"),
      }),
    })),
  );
}

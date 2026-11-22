import "server-only";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { createAdminClient } from "@/core/db/admin";
import { publicEnv } from "@/core/env";
import { sendEmails } from "./send";
import { buildReminderEmails, type ReminderRow } from "./reminders";
import { announcementEmail, invitationEmail, treasuryDigestEmail, trialRequestEmail } from "./templates";

export type { ReminderRow } from "./reminders";

const INVITATION_DAYS = 7; // invitations.expires_at default

/** Sends the invitation link; true when it left. Never throws. */
export async function emailInvitation(input: { email: string; clubName: string; role: string; url: string }): Promise<boolean> {
  try {
    const roleLabel = isRole(input.role) ? ROLE_LABELS[input.role] : "Miembro";
    const mail = invitationEmail({ clubName: input.clubName, roleLabel, url: input.url, validDays: INVITATION_DAYS });
    // The link (token) is unique per invitation: a retry never sends twice.
    const key = `inv:${input.url.slice(-24)}`;
    const res = await sendEmails([{ to: input.email, ...mail, idempotencyKey: key }]);
    return res.sent === 1;
  } catch (err) {
    console.error("invitation email failed", { error: err instanceof Error ? err.name : "unknown" });
    return false;
  }
}

/** Many invitations in one go (Resend batches of 100). Returns how many left. Never throws. */
export async function emailInvitations(input: { clubName: string; items: { email: string; role: string; url: string }[] }): Promise<number> {
  try {
    const mails = input.items.map((it) => {
      const roleLabel = isRole(it.role) ? ROLE_LABELS[it.role] : "Miembro";
      return { to: it.email, ...invitationEmail({ clubName: input.clubName, roleLabel, url: it.url, validDays: INVITATION_DAYS }) };
    });
    const key = input.items.length ? `invs:${input.items[0].url.slice(-24)}` : undefined;
    const res = await sendEmails(mails.map((m, i) => (i === 0 && key ? { ...m, idempotencyKey: key } : m)));
    return res.sent;
  } catch (err) {
    console.error("invitation emails failed", { error: err instanceof Error ? err.name : "unknown" });
    return 0;
  }
}

/** After a new link: looks up who the invitation is for and sends it again. */
export async function emailRenewedInvitation(input: { invitationId: string; clubName: string; url: string }): Promise<boolean> {
  try {
    const { data } = await createAdminClient().from("invitations").select("email, role").eq("id", input.invitationId).maybeSingle();
    if (!data) return false;
    return await emailInvitation({ email: data.email, clubName: input.clubName, role: data.role, url: input.url });
  } catch {
    return false;
  }
}

/**
 * E-mails an announcement to everyone who can read it (decided in the
 * database). Runs after the response (`after()`), so posting stays fast.
 */
export async function emailAnnouncement(input: { announcementId: string; slug: string; clubName: string }): Promise<void> {
  try {
    const admin = createAdminClient();
    const [{ data: a }, { data: people, error }] = await Promise.all([
      admin.from("announcements").select("title, body, author_id").eq("id", input.announcementId).single(),
      admin.rpc("announcement_email_recipients", { p_announcement: input.announcementId }),
    ]);
    if (!a || error || !people?.length) return;
    const { data: author } = a.author_id
      ? await admin.from("profiles").select("full_name").eq("id", a.author_id).maybeSingle()
      : { data: null };
    const url = new URL(`/club/${input.slug}/avisos/${input.announcementId}`, publicEnv().NEXT_PUBLIC_SITE_URL).toString();
    const mail = announcementEmail({ clubName: input.clubName, title: a.title, body: a.body, url, author: author?.full_name ?? null });
    const res = await sendEmails(
      people.map((p) => ({ to: p.email, ...mail, idempotencyKey: `ann:${input.announcementId}:${p.user_id}` })),
    );
    if (res.failed) console.error("announcement email partly failed", { failed: res.failed, sent: res.sent });
  } catch (err) {
    console.error("announcement email failed", { error: err instanceof Error ? err.name : "unknown" });
  }
}

/**
 * Tells the club about a new trial request: to its public contact
 * address, or to its admins when it has none. Runs after the response.
 */
export async function notifyTrialRequest(input: { slug: string; playerName: string; waitlisted: boolean }): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: club } = await admin.from("clubs").select("id, club_branding(display_name, contact_email)").eq("slug", input.slug).maybeSingle();
    if (!club) return;
    const brand = Array.isArray(club.club_branding) ? club.club_branding[0] : club.club_branding;
    let to: string[] = brand?.contact_email ? [brand.contact_email] : [];
    if (to.length === 0) {
      const { data: admins } = await admin.from("club_members").select("user_id").eq("club_id", club.id).eq("role", "admin").eq("status", "active");
      for (const a of admins ?? []) {
        const { data } = await admin.auth.admin.getUserById(a.user_id);
        if (data.user?.email) to.push(data.user.email);
      }
      to = to.slice(0, 5);
    }
    if (to.length === 0) return;
    const url = new URL(`/club/${input.slug}/gestion/web/solicitudes`, publicEnv().NEXT_PUBLIC_SITE_URL).toString();
    const mail = trialRequestEmail({ clubName: brand?.display_name ?? "Tu club", playerName: input.playerName, waitlisted: input.waitlisted, url });
    await sendEmails(to.map((address) => ({ to: address, ...mail })));
  } catch (err) {
    console.error("trial request email failed", { error: err instanceof Error ? err.name : "unknown" });
  }
}

// ---------------------------------------------------------------------
// Payments (automation A): rows come from cron_payment_reminders() and
// cron_treasury_digest(), which already decided who gets what.
// ---------------------------------------------------------------------

export async function sendPaymentReminders(rows: ReminderRow[]): Promise<number> {
  try {
    const emails = buildReminderEmails(rows, publicEnv().NEXT_PUBLIC_SITE_URL);
    const res = await sendEmails(emails.map((e) => ({ to: e.to, idempotencyKey: e.idempotencyKey, ...e.mail })));
    if (res.failed) console.error("payment reminders partly failed", { failed: res.failed, sent: res.sent });
    return res.sent;
  } catch (err) {
    console.error("payment reminders failed", { error: err instanceof Error ? err.name : "unknown" });
    return 0;
  }
}

export type DigestRow = {
  club_id: string;
  slug: string;
  club_name: string;
  user_id: string;
  email: string;
  full_name: string | null;
  overdue_count: number;
  overdue_cents: number;
  week_count: number;
  week_cents: number;
  reminders_7d: number;
};

export async function sendTreasuryDigests(rows: DigestRow[]): Promise<number> {
  try {
    const site = publicEnv().NEXT_PUBLIC_SITE_URL;
    const week = new Date().toISOString().slice(0, 10);
    const res = await sendEmails(
      rows.map((r) => ({
        to: r.email,
        idempotencyKey: `digest:${r.club_id}:${r.user_id}:${week}`,
        ...treasuryDigestEmail({
          clubName: r.club_name,
          recipientName: r.full_name,
          overdueCount: r.overdue_count,
          overdueCents: Number(r.overdue_cents),
          weekCount: r.week_count,
          weekCents: Number(r.week_cents),
          remindersSent: r.reminders_7d,
          url: new URL(`/club/${r.slug}/pagos`, site).toString(),
        }),
      })),
    );
    if (res.failed) console.error("treasury digests partly failed", { failed: res.failed, sent: res.sent });
    return res.sent;
  } catch (err) {
    console.error("treasury digests failed", { error: err instanceof Error ? err.name : "unknown" });
    return 0;
  }
}

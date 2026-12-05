import { timingSafeEqual } from "node:crypto";
import { connection, NextResponse } from "next/server";
import { createAdminClient } from "@/core/db/admin";
import { sendPaymentReminders, sendTrainingReminders, sendTreasuryDigests } from "@/core/email/notify";
import { emailConfigured } from "@/core/email/send";
import { pushPaymentReminders } from "@/core/push/notify";
import { pushConfigured } from "@/core/push/send";
import { serverEnv } from "@/core/env.server";
import { DOCUMENTS_BUCKET } from "@/modules/documents/catalog";
import { CLUB_PHOTOS_BUCKET } from "@/modules/photos/paths";

function authorized(req: Request, secret: string | undefined): boolean {
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

const noStore = { "cache-control": "no-store" };

/**
 * Daily job (Vercel Cron, see vercel.json), every night:
 *   - keeps 8 weeks of training sessions ahead for every schedule;
 *   - creates the charges of the current period (month, quarter, season)
 *     in clubs with automatic charges on;
 *   - clears old rate-limit counters, and private files that never got
 *     (or lost) their document, older than a day;
 *   - then e-mails (and pushes to phones) payment reminders to families (3 days before, 3 and
 *     10 days late) and, on Mondays, a summary to whoever manages
 *     payments, and the "¿Vienes?" e-mail for today's training (clubs
 *     that turned it on, players with no answer yet). Skipped entirely while e-mail is not configured, so no
 *     reminder is marked as sent without leaving.
 * Vercel sends `Authorization: Bearer $CRON_SECRET`; anything else gets a 401.
 * Each step runs even if the other fails; both are idempotent.
 */
export async function GET(req: Request) {
  await connection();
  if (!authorized(req, serverEnv().CRON_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: noStore });
  }
  const admin = createAdminClient();
  const [sessions, charges, cleanup] = await Promise.all([
    admin.rpc("cron_generate_sessions"),
    admin.rpc("cron_generate_charges"),
    admin.rpc("cron_cleanup"),
  ]);
  for (const [name, r] of [["sessions", sessions], ["charges", charges], ["cleanup", cleanup]] as const) {
    if (r.error) console.error(`[cron/daily] ${name}:`, r.error.message);
  }
  // Orphan private files go through the Storage API (deleting rows in SQL would leave the files).
  let orphans = 0;
  const { data: stray, error: strayError } = await admin.rpc("orphan_club_files", { p_limit: 500 });
  if (strayError) console.error("[cron/daily] orphan files:", strayError.message);
  else if (stray?.length) {
    const { error } = await admin.storage.from(DOCUMENTS_BUCKET).remove(stray.map((f) => f.name));
    if (error) console.error("[cron/daily] orphan files remove:", error.message);
    else orphans = stray.length;
  }
  const { data: strayPhotos, error: photosError } = await admin.rpc("orphan_club_photos", { p_limit: 500 });
  if (photosError) console.error("[cron/daily] orphan photos:", photosError.message);
  else if (strayPhotos?.length) {
    const { error } = await admin.storage.from(CLUB_PHOTOS_BUCKET).remove(strayPhotos.map((f) => f.name));
    if (error) console.error("[cron/daily] orphan photos remove:", error.message);
    else orphans += strayPhotos.length;
  }

  // After the charges of the period exist, so new ones are included.
  let reminders = 0;
  let digests = 0;
  let training = 0;
  let mailError = false;
  let pushes = 0;
  let reminderRows: Awaited<ReturnType<typeof admin.rpc<"cron_payment_reminders">>>["data"] = [];
  // Computing the reminders marks them as sent, so only when some channel can carry them.
  if (emailConfigured() || pushConfigured()) {
    const rem = await admin.rpc("cron_payment_reminders");
    if (rem.error) console.error("[cron/daily] reminders:", rem.error.message);
    mailError = !!rem.error;
    reminderRows = rem.data ?? [];
    if (emailConfigured()) reminders = await sendPaymentReminders(reminderRows ?? []);
  }
  if (emailConfigured()) {
    const [dig, tr] = await Promise.all([admin.rpc("cron_treasury_digest"), admin.rpc("cron_training_reminders")]);
    if (dig.error) console.error("[cron/daily] digest:", dig.error.message);
    if (tr.error) console.error("[cron/daily] training:", tr.error.message);
    mailError = mailError || !!dig.error || !!tr.error;
    [digests, training] = await Promise.all([sendTreasuryDigests(dig.data ?? []), sendTrainingReminders(tr.data ?? [])]);
  }
  // Phones last, with a deadline: a slow push service never holds up the e-mails above.
  if (reminderRows?.length) {
    pushes = await Promise.race([pushPaymentReminders(reminderRows), new Promise<number>((r) => setTimeout(() => r(-1), 60_000))]);
  }
  // Registration requests are not kept forever.
  const purged = await admin.rpc("purge_registration_requests");
  if (purged.error) console.error("[cron/daily] registrations:", purged.error.message);

  const ok = !sessions.error && !charges.error && !cleanup.error && !mailError;
  return NextResponse.json(
    { ok, sessions: sessions.data ?? null, charges: charges.data ?? null, reminders, pushes, digests, training, orphans },
    { status: ok ? 200 : 500, headers: noStore },
  );
}

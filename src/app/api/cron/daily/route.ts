import { timingSafeEqual } from "node:crypto";
import { connection, NextResponse } from "next/server";
import { createAdminClient } from "@/core/db/admin";
import { sendPaymentReminders, sendTrainingReminders, sendTreasuryDigests } from "@/core/email/notify";
import { emailConfigured } from "@/core/email/send";
import { serverEnv } from "@/core/env.server";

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
 *   - clears old rate-limit counters;
 *   - then e-mails payment reminders to families (3 days before, 3 and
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

  // After the charges of the period exist, so new ones are included.
  let reminders = 0;
  let digests = 0;
  let training = 0;
  let mailError = false;
  if (emailConfigured()) {
    const [rem, dig, tr] = await Promise.all([
      admin.rpc("cron_payment_reminders"),
      admin.rpc("cron_treasury_digest"),
      admin.rpc("cron_training_reminders"),
    ]);
    if (rem.error) console.error("[cron/daily] reminders:", rem.error.message);
    if (dig.error) console.error("[cron/daily] digest:", dig.error.message);
    if (tr.error) console.error("[cron/daily] training:", tr.error.message);
    mailError = !!rem.error || !!dig.error || !!tr.error;
    [reminders, digests, training] = await Promise.all([
      sendPaymentReminders(rem.data ?? []),
      sendTreasuryDigests(dig.data ?? []),
      sendTrainingReminders(tr.data ?? []),
    ]);
  }

  const ok = !sessions.error && !charges.error && !cleanup.error && !mailError;
  return NextResponse.json(
    { ok, sessions: sessions.data ?? null, charges: charges.data ?? null, reminders, digests, training },
    { status: ok ? 200 : 500, headers: noStore },
  );
}

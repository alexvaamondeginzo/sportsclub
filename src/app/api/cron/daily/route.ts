import { timingSafeEqual } from "node:crypto";
import { connection, NextResponse } from "next/server";
import { createAdminClient } from "@/core/db/admin";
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
 *   - clears old rate-limit counters.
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
  const ok = !sessions.error && !charges.error && !cleanup.error;
  return NextResponse.json(
    { ok, sessions: sessions.data ?? null, charges: charges.data ?? null },
    { status: ok ? 200 : 500, headers: noStore },
  );
}

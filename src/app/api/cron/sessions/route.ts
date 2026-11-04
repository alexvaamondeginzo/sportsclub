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

/**
 * Daily job (Vercel Cron, see vercel.json): keeps 8 weeks of sessions ahead for every schedule.
 * Vercel sends `Authorization: Bearer $CRON_SECRET`; anything else gets a 401.
 */
export async function GET(req: Request) {
  await connection();
  if (!authorized(req, serverEnv().CRON_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const { data, error } = await createAdminClient().rpc("cron_generate_sessions");
  if (error) {
    console.error("[cron/sessions]", error.message);
    return NextResponse.json({ ok: false }, { status: 500, headers: { "cache-control": "no-store" } });
  }
  return NextResponse.json({ ok: true, created: data ?? 0 }, { headers: { "cache-control": "no-store" } });
}

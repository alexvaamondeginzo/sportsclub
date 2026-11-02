import { connection, NextResponse } from "next/server";
import { runHealthChecks } from "@/core/health";

export async function GET() {
  await connection(); // always evaluated at request time
  const checks = await runHealthChecks();
  const ok = checks.every((c) => c.ok);
  return NextResponse.json(
    { ok, checks: checks.map(({ id, ok }) => ({ id, ok })) },
    { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}

import "server-only";
import { notFound } from "next/navigation";
import { can, requireTenant } from "@/core/tenant/context";

export async function requireTournaments(slug: string) {
  const ctx = await requireTenant(slug);
  if (!ctx.modules.has("tournaments")) notFound();
  return { ctx, manage: can(ctx, "tournaments.manage"), results: can(ctx, "tournaments.results") || can(ctx, "tournaments.manage") };
}

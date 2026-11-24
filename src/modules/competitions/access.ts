import "server-only";
import { notFound } from "next/navigation";
import { can, requireTenant } from "@/core/tenant/context";

/** The competition section: team sports (Partidos) and mark sports (Competiciones). Racket sports use Torneos. */
export async function requireCompetitions(slug: string) {
  const ctx = await requireTenant(slug);
  if (!ctx.modules.has("competitions") || ctx.terms.family === "racket") notFound();
  return { ctx, manage: can(ctx, "competitions.manage"), team: ctx.terms.family === "team" };
}

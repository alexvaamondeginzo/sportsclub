import "server-only";
import { notFound } from "next/navigation";
import { can, requireTenant } from "@/core/tenant/context";

/** Staff screens of treasury: module on and treasury.read.all; otherwise the usual 404. */
export async function requireTreasury(slug: string) {
  const ctx = await requireTenant(slug);
  if (!ctx.modules.has("treasury") || !can(ctx, "treasury.read.all")) notFound();
  return { ctx, canWrite: can(ctx, "treasury.write") };
}

export const statusTone = (status: string) =>
  status === "paid" ? "text-foreground" : status === "waived" || status === "cancelled" ? "text-muted-foreground" : "text-destructive";

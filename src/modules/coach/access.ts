import "server-only";
import { notFound } from "next/navigation";
import { can, requireTenant } from "@/core/tenant/context";

/** The coach's tools (library, evaluations, injuries, board): only the coaching staff. */
export async function requireCoach(slug: string) {
  const ctx = await requireTenant(slug);
  if (!ctx.modules.has("training")) notFound();
  const all = can(ctx, "training.manage.all");
  const manage = all || can(ctx, "training.manage.assigned");
  const staff = manage || can(ctx, "attendance.record.all") || can(ctx, "attendance.record.assigned") || can(ctx, "competitions.manage");
  if (!staff) notFound();
  return { ctx, manage, all };
}

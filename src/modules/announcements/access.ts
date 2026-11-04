import "server-only";
import { notFound } from "next/navigation";
import { can, requireTenant } from "@/core/tenant/context";

export async function requireComms(slug: string) {
  const ctx = await requireTenant(slug);
  if (!ctx.modules.has("comms")) notFound();
  const canAll = can(ctx, "comms.send.all");
  return { ctx, canAll, canSend: canAll || can(ctx, "comms.send.assigned") };
}

/** "Hace 5 min", "ayer, 18:30", "3 nov" — in the club's timezone. */
export function whenLabel(iso: string, timezone: string, now = new Date()): string {
  const d = new Date(iso);
  const mins = Math.round((now.getTime() - d.getTime()) / 60000);
  if (mins < 1) return "Ahora";
  if (mins < 60) return `Hace ${mins} min`;
  const day = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(x);
  const time = new Intl.DateTimeFormat("es-ES", { timeZone: timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  if (day(d) === day(now)) return `Hoy, ${time}`;
  if (day(d) === day(new Date(now.getTime() - 86_400_000))) return `Ayer, ${time}`;
  const sameYear = day(d).slice(0, 4) === day(now).slice(0, 4);
  return new Intl.DateTimeFormat("es-ES", { timeZone: timezone, day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) }).format(d);
}

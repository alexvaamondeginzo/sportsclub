import Link from "next/link";
import { blockedForUnpaid, type TenantContext } from "@/core/tenant/context";
import { cn } from "@/lib/utils";
import { billingNotice } from "../rules";

/** A line above every page: for admins, the trial ending or a payment due; for coaches, why they cannot change anything. */
export function BillingNotice({ ctx }: { ctx: TenantContext }) {
  const admin = ctx.permissions.has("club.manage");
  const notice = admin ? billingNotice(ctx.billing) : blockedForUnpaid(ctx) ? { tone: "blocked" as const, text: "El club está en solo lectura hasta que se pague la suscripción de MAGMA. Lo resuelve la administración del club." } : null;
  if (!notice) return null;
  return (
    <div
      role={notice.tone === "info" ? "status" : "alert"}
      className={cn(
        "relative z-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-5 py-2.5 text-center text-sm print:hidden",
        notice.tone === "blocked" ? "bg-destructive text-white" : notice.tone === "warning" ? "bg-[#f5b942] text-black" : "bg-muted text-foreground",
      )}
    >
      <span>{notice.text}</span>
      {admin ? (
        <Link href={`/club/${ctx.slug}/gestion/suscripcion`} className="font-semibold underline underline-offset-4">
          {ctx.billing?.hasCard ? "Ver la suscripción" : "Añadir tarjeta"}
        </Link>
      ) : null}
    </div>
  );
}

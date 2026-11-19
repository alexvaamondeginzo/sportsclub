import Link from "next/link";
import { SectionTitle } from "@/components/layout/page-header";
import { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";
import { cn } from "@/lib/utils";
import { formatEuros } from "../money";

/** Staff with treasury access: the player's balance, with a link to the economic record. */
export async function PlayerBalance({ ctx, playerId }: { ctx: TenantContext; playerId: string }) {
  const supabase = await createClient();
  const { data } = await supabase.from("player_balances").select("balance_cents, overdue_charges").eq("player_id", playerId).maybeSingle();
  const balance = Number(data?.balance_cents ?? 0);
  return (
    <section aria-labelledby="t-tesoreria" className="grid gap-6">
      <SectionTitle
        id="t-tesoreria"
        action={
          <Link href={`/club/${ctx.slug}/pagos/players/${playerId}`} className="display text-xl hover:opacity-70">
            Ficha económica
          </Link>
        }
      >
        Tesorería
      </SectionTitle>
      <p className="text-lg">
        <span className={cn("figure text-4xl", balance > 0 && "text-destructive")}>{formatEuros(balance)}</span>{" "}
        <span className="text-muted-foreground">
          pendiente{Number(data?.overdue_charges ?? 0) > 0 ? ` · ${data?.overdue_charges} ${Number(data?.overdue_charges) === 1 ? "cargo vencido" : "cargos vencidos"}` : ""}
        </span>
      </p>
    </section>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { BatchForm } from "@/modules/sepa/components/sepa-forms";
import { requireTreasury } from "@/modules/treasury/access";
import { formatEuros } from "@/modules/treasury/money";
import { addDays, localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Remesas" };

const BATCH_STATUS: Record<string, string> = { generated: "Preparada", collected: "Cobrada", cancelled: "Anulada" };

export default function BatchesPage(props: PageProps<"/club/[club]/pagos/remesas">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Batches params={props.params} />
    </Suspense>
  );
}

async function Batches({ params }: { params: PageProps<"/club/[club]/pagos/remesas">["params"] }) {
  const { club } = await params;
  const { ctx, canWrite } = await requireTreasury(club);
  const supabase = await createClient();
  const today = localDate(new Date(), ctx.timezone);
  const [{ data: settings }, { data: batches }, { data: items }, { count: mandates }] = await Promise.all([
    supabase.from("treasury_settings").select("sepa_creditor_id, iban").eq("club_id", ctx.clubId).maybeSingle(),
    supabase.from("sepa_batches").select("id, message_id, collection_date, status, collected_on, created_at").eq("club_id", ctx.clubId).order("created_at", { ascending: false }).limit(60),
    supabase.from("sepa_batch_items").select("batch_id, amount_cents, status").eq("club_id", ctx.clubId),
    supabase.from("sepa_mandates").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId).eq("status", "active"),
  ]);
  const totals = new Map<string, { n: number; cents: number }>();
  for (const i of items ?? []) {
    if (i.status === "skipped") continue;
    const t = totals.get(i.batch_id) ?? { n: 0, cents: 0 };
    totals.set(i.batch_id, { n: t.n + 1, cents: t.cents + i.amount_cents });
  }
  const ready = !!settings?.sepa_creditor_id && !!settings?.iban;
  const base = `/club/${ctx.slug}/pagos`;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <div className="grid gap-10">
        <BackLink href={base}>Pagos</BackLink>
        <PageHeader
          title="Remesas"
          description="Cobro de recibos por domiciliación bancaria. La app prepara el fichero SEPA; tú lo subes a la banca online del club y, cuando el banco cobra, lo marcas aquí."
        />
      </div>

      {!ready ? (
        <p className="panel p-6 text-lg">
          Para cobrar por domiciliación, pon el identificador de acreedor SEPA y el IBAN del club en{" "}
          <Link href={`${base}/settings`} className="underline underline-offset-4">
            Ajustes de pagos
          </Link>
          .
        </p>
      ) : (
        <section aria-labelledby="t-new" className="grid gap-6">
          <SectionTitle id="t-new" action={<span className="text-sm text-muted-foreground">{mandates ?? 0} {mandates === 1 ? "jugador domiciliado" : "jugadores domiciliados"}</span>}>
            Nueva remesa
          </SectionTitle>
          {canWrite ? (
            <div className="panel p-6 sm:p-8">
              <BatchForm slug={ctx.slug} minDate={addDays(today, 2)} today={today} />
            </div>
          ) : null}
          <p className="max-w-3xl text-sm text-muted-foreground">
            Entran los recibos pendientes que vencen hasta la fecha que elijas, de los jugadores con mandato en vigor y que no estén en otra remesa
            preparada. Las familias firman el mandato desde su inicio; el club también puede apuntarlo en la ficha económica de cada jugador.
          </p>
        </section>
      )}

      <section aria-labelledby="t-list" className="grid gap-6">
        <SectionTitle id="t-list">Remesas del club</SectionTitle>
        {(batches ?? []).length === 0 ? (
          <p className="text-muted-foreground">Todavía no hay remesas.</p>
        ) : (
          <ul className="border-t border-border">
            {(batches ?? []).map((b) => {
              const t = totals.get(b.id) ?? { n: 0, cents: 0 };
              return (
                <li key={b.id}>
                  <Link href={`${base}/remesas/${b.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 border-b border-border py-5 hover:bg-muted/60">
                    <span className="min-w-0">
                      <span className="display block text-2xl">Cobro del {formatDate(`${b.collection_date}T12:00:00Z`, ctx.timezone)}</span>
                      <span className={cn("text-sm", b.status === "generated" ? "text-foreground" : "text-muted-foreground")}>
                        {BATCH_STATUS[b.status]} · {t.n} {t.n === 1 ? "recibo" : "recibos"}
                      </span>
                    </span>
                    <span className={cn("figure text-2xl", b.status === "cancelled" && "text-muted-foreground line-through")}>{formatEuros(t.cents)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

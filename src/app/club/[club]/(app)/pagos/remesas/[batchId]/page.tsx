import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { SubmitButton } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { cancelBatch, returnItem } from "@/modules/sepa/actions";
import { CollectForm } from "@/modules/sepa/components/sepa-forms";
import { maskIban } from "@/modules/sepa/xml";
import { requireTreasury } from "@/modules/treasury/access";
import { formatEuros } from "@/modules/treasury/money";

export const metadata: Metadata = { title: "Remesa" };

const STATUS: Record<string, string> = { generated: "Preparada: falta subirla al banco y confirmar el cobro", collected: "Cobrada", cancelled: "Anulada" };
const ITEM: Record<string, string> = { included: "", returned: "Devuelto", skipped: "Ya no estaba pendiente" };

export default function BatchPage(props: PageProps<"/club/[club]/pagos/remesas/[batchId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Batch params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Batch({ params, searchParams }: PageProps<"/club/[club]/pagos/remesas/[batchId]">) {
  const { club, batchId } = await params;
  const sp = await searchParams;
  const collected = typeof sp.cobrados === "string" && /^\d+$/.test(sp.cobrados) ? Number(sp.cobrados) : null;
  if (!z.uuid().safeParse(batchId).success) notFound();
  const { ctx, canWrite } = await requireTreasury(club);
  const supabase = await createClient();
  const { data: batch } = await supabase.from("sepa_batches").select("id, message_id, collection_date, status, collected_on").eq("id", batchId).eq("club_id", ctx.clubId).maybeSingle();
  if (!batch) notFound();
  const { data: items } = await supabase.from("sepa_batch_items").select("charge_id, mandate_id, amount_cents, sequence, status").eq("batch_id", batch.id);
  const chargeIds = (items ?? []).map((i) => i.charge_id);
  const mandateIds = [...new Set((items ?? []).map((i) => i.mandate_id))];
  const [{ data: charges }, { data: mandates }] = await Promise.all([
    chargeIds.length ? supabase.from("charges").select("id, description, player_id").in("id", chargeIds) : Promise.resolve({ data: [] }),
    mandateIds.length ? supabase.from("sepa_mandates").select("id, debtor_name, iban").in("id", mandateIds) : Promise.resolve({ data: [] }),
  ]);
  const playerIds = [...new Set((charges ?? []).map((c) => c.player_id))];
  const { data: players } = playerIds.length ? await supabase.from("players").select("id, first_name, last_name").in("id", playerIds) : { data: [] };
  const charge = new Map((charges ?? []).map((c) => [c.id, c]));
  const mandate = new Map((mandates ?? []).map((m) => [m.id, m]));
  const player = new Map((players ?? []).map((p) => [p.id, `${p.first_name} ${p.last_name}`]));
  const counted = (items ?? []).filter((i) => i.status !== "skipped");
  const total = counted.reduce((n, i) => n + i.amount_cents, 0);
  const base = `/club/${ctx.slug}/pagos`;
  const hidden = { slug: ctx.slug, batchId: batch.id };

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <div className="grid gap-10">
        <BackLink href={`${base}/remesas`}>Remesas</BackLink>
        <PageHeader title={`Cobro del ${formatDate(`${batch.collection_date}T12:00:00Z`, ctx.timezone)}`} meta={STATUS[batch.status]}>
          {batch.status !== "cancelled" ? (
            <Button asChild>
              <a href={`${base}/remesas/${batch.id}/fichero`} download>
                Descargar fichero SEPA
              </a>
            </Button>
          ) : null}
        </PageHeader>
      </div>

      {collected !== null && batch.status === "collected" ? (
        <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_var(--foreground)]">
          Remesa cobrada: {collected} {collected === 1 ? "recibo pagado" : "recibos pagados"}, con su justificante.
        </p>
      ) : null}

      <dl className="grid grid-cols-2 border-y border-border sm:grid-cols-3">
        {[
          ["Recibos", String(counted.length)],
          ["Total", formatEuros(total)],
          ["Referencia", batch.message_id],
        ].map(([k, v]) => (
          <div key={k} className="grid gap-1 py-5 pr-4">
            <dt className="text-sm text-muted-foreground">{k}</dt>
            <dd className={cn(k === "Referencia" ? "text-sm break-all" : "figure text-3xl")}>{v}</dd>
          </div>
        ))}
      </dl>

      {canWrite && batch.status === "generated" ? (
        <section aria-labelledby="t-next" className="grid gap-5">
          <SectionTitle id="t-next">Cuando el banco la cobre</SectionTitle>
          <ol className="grid max-w-3xl list-decimal gap-2 pl-5 text-muted-foreground">
            <li>Descarga el fichero SEPA y súbelo en la banca online del club, en «Remesas de adeudos» o «Adeudos SEPA Core».</li>
            <li>El día del cobro, comprueba en el banco que se ha abonado y márcala aquí: cada recibo quedará pagado con su justificante.</li>
            <li>Si algún cargo se devuelve después, márcalo como devuelto y su recibo volverá a quedar pendiente.</li>
          </ol>
          <CollectForm slug={ctx.slug} batchId={batch.id} defaultDate={batch.collection_date} />
          <form action={cancelBatch}>
            <input type="hidden" name="slug" value={hidden.slug} />
            <input type="hidden" name="batchId" value={hidden.batchId} />
            <SubmitButton variant="ghost" size="sm">
              Anular la remesa (no se ha enviado al banco)
            </SubmitButton>
          </form>
        </section>
      ) : null}

      <section aria-labelledby="t-items" className="grid gap-6">
        <SectionTitle id="t-items">Recibos</SectionTitle>
        <ul className="border-t border-border">
          {(items ?? []).map((i) => {
            const c = charge.get(i.charge_id);
            const m = mandate.get(i.mandate_id);
            return (
              <li key={i.charge_id} className="grid gap-2 border-b border-border py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <Link href={`${base}/players/${c?.player_id ?? ""}`} className={cn("display block truncate text-2xl hover:underline", i.status !== "included" && "text-muted-foreground")}>
                    {player.get(c?.player_id ?? "") ?? "Jugador"}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {c?.description}, {m?.debtor_name}, {m ? maskIban(m.iban) : ""}, {i.sequence === "FRST" ? "primer cargo" : "recurrente"}
                    {ITEM[i.status] ? `, ${ITEM[i.status]}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-4 sm:justify-end">
                  <span className={cn("figure text-2xl", i.status !== "included" && "text-muted-foreground line-through")}>{formatEuros(i.amount_cents)}</span>
                  {canWrite && batch.status === "collected" && i.status === "included" ? (
                    <form action={returnItem}>
                      <input type="hidden" name="slug" value={hidden.slug} />
                      <input type="hidden" name="batchId" value={hidden.batchId} />
                      <input type="hidden" name="chargeId" value={i.charge_id} />
                      <SubmitButton variant="ghost" size="sm">
                        Devuelto
                      </SubmitButton>
                    </form>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { SubmitButton } from "@/components/forms/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { setFeePlanActive } from "@/modules/treasury/actions";
import { requireTreasury } from "@/modules/treasury/access";
import { FeePlanForm } from "@/modules/treasury/components/treasury-forms";
import { FEE_KIND_LABELS, PERIODICITY_LABELS, PER_LABELS, formatEuros } from "@/modules/treasury/money";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Tipos de cuota" };

export default function FeesPage(props: PageProps<"/club/[club]/pagos/fees">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Fees params={props.params} />
    </Suspense>
  );
}

async function Fees({ params }: { params: PageProps<"/club/[club]/pagos/fees">["params"] }) {
  const { club } = await params;
  const { ctx, canWrite } = await requireTreasury(club);
  const supabase = await createClient();
  const today = localDate(new Date(), ctx.timezone);
  const [{ data: plans }, { data: assigned }] = await Promise.all([
    supabase.from("fee_plans").select("id, name, kind, periodicity, amount_cents, active, discounts_apply, installments").eq("club_id", ctx.clubId).order("active", { ascending: false }).order("name"),
    supabase.from("player_fee_plans").select("fee_plan_id, ends_on").eq("club_id", ctx.clubId),
  ]);
  const players = new Map<string, number>();
  for (const a of assigned ?? []) if (!a.ends_on || a.ends_on >= today) players.set(a.fee_plan_id, (players.get(a.fee_plan_id) ?? 0) + 1);

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/pagos`}>Pagos</BackLink>
        <PageHeader
          title="Tipos de cuota"
          description="Lo que el club cobra de forma periódica. Se asignan a cada jugador desde su ficha económica. Los descuentos de hermanos y familia numerosa se aplican solos; pon un importe propio solo para becas u otros casos."
        />
      </div>

      <section aria-labelledby="t-plans" className="grid gap-8">
        <SectionTitle id="t-plans">Tipos de cuota del club</SectionTitle>
        {(plans ?? []).length === 0 ? (
          <p className="text-muted-foreground">Todavía no hay tipos de cuota.</p>
        ) : (
          <ul className="border-t border-border">
            {(plans ?? []).map((p) => (
              <li key={p.id} className="grid gap-5 border-b border-border py-6">
                <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
                  <span className={`display min-w-0 flex-1 text-3xl ${p.active ? "" : "text-muted-foreground"}`}>
                    {p.name}
                    {!p.active ? <span className="ml-3 text-lg">· archivada</span> : null}
                  </span>
                  <span className="figure text-3xl">
                    {formatEuros(p.amount_cents)} <span className="text-lg text-muted-foreground">{PER_LABELS[p.periodicity]}</span>
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {PERIODICITY_LABELS[p.periodicity]} · {FEE_KIND_LABELS[p.kind]}
                  {p.installments > 1 ? ` · en ${p.installments} plazos` : ""}
                  {p.discounts_apply ? "" : " · sin descuentos"} · {players.get(p.id) ?? 0}{" "}
                  {(players.get(p.id) ?? 0) === 1 ? "jugador" : "jugadores"}
                </p>
                {canWrite ? (
                  <details className="group">
                    <summary className="display cursor-pointer text-lg text-muted-foreground hover:text-foreground">Editar</summary>
                    <div className="mt-5 grid gap-5">
                      <FeePlanForm slug={ctx.slug} plan={p} />
                      <form action={setFeePlanActive}>
                        <input type="hidden" name="slug" value={ctx.slug} />
                        <input type="hidden" name="feePlanId" value={p.id} />
                        <input type="hidden" name="active" value={p.active ? "false" : "true"} />
                        <SubmitButton variant="ghost" size="sm">
                          {p.active ? "Archivar (deja de cobrarse)" : "Recuperar"}
                        </SubmitButton>
                      </form>
                    </div>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {canWrite ? (
        <section aria-labelledby="t-new" className="grid gap-8">
          <SectionTitle id="t-new">Nuevo tipo de cuota</SectionTitle>
          <div className="panel p-6 sm:p-8">
            <FeePlanForm slug={ctx.slug} />
          </div>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Trimestres y temporadas siguen el mes de inicio de temporada del club (Ajustes de pagos). Un jugador que empieza a mitad de periodo paga el
            periodo entero; si no corresponde, perdona la diferencia desde su ficha.
          </p>
        </section>
      ) : null}
    </div>
  );
}

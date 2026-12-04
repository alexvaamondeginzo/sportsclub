import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { deletePayment, removeAssignment, reopenCharge } from "@/modules/treasury/actions";
import { requireTreasury, statusTone } from "@/modules/treasury/access";
import { PlayerDirectDebit } from "@/modules/sepa/components/direct-debit";
import { AssignFeeForm, ChargeActions, EndAssignmentForm, LargeFamilyForm } from "@/modules/treasury/components/treasury-forms";
import {
  CHARGE_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PER_LABELS,
  formatEuros,
  isOpen,
  type ChargeStatus,
  type PaymentMethod,
} from "@/modules/treasury/money";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Ficha económica" };

export default function PlayerTreasuryPage(props: PageProps<"/club/[club]/pagos/players/[playerId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <PlayerTreasury params={props.params} />
    </Suspense>
  );
}

async function PlayerTreasury({ params }: { params: PageProps<"/club/[club]/pagos/players/[playerId]">["params"] }) {
  const { club, playerId } = await params;
  if (!z.uuid().safeParse(playerId).success) notFound();
  const { ctx, canWrite } = await requireTreasury(club);
  const supabase = await createClient();
  const { data: player } = await supabase.from("players").select("id, first_name, last_name, status, large_family, large_family_until").eq("id", playerId).eq("club_id", ctx.clubId).maybeSingle();
  if (!player) notFound();

  const today = localDate(new Date(), ctx.timezone);
  const [{ data: plans }, { data: assignments }, { data: charges }, { data: balance }] = await Promise.all([
    supabase.from("fee_plans").select("id, name, periodicity, amount_cents, active").eq("club_id", ctx.clubId).order("name"),
    supabase.from("player_fee_plans").select("id, fee_plan_id, custom_amount_cents, starts_on, ends_on, installments").eq("player_id", player.id).order("starts_on", { ascending: false }),
    supabase
      .from("charges")
      .select("id, fee_plan_id, description, amount_cents, due_on, status, voided_reason, notes, discount_cents, discount_reason")
      .eq("player_id", player.id)
      .order("due_on", { ascending: false })
      .limit(120),
    supabase.from("player_balances").select("charged_cents, paid_cents, balance_cents, overdue_charges").eq("player_id", player.id).maybeSingle(),
  ]);
  const ids = (charges ?? []).map((c) => c.id);
  const { data: payments } = ids.length
    ? await supabase.from("payments").select("id, charge_id, amount_cents, paid_on, method, reference, receipt_number").in("charge_id", ids).order("paid_on")
    : { data: [] };
  const byCharge = new Map<string, NonNullable<typeof payments>>();
  for (const p of payments ?? []) byCharge.set(p.charge_id, [...(byCharge.get(p.charge_id) ?? []), p]);
  const plan = new Map((plans ?? []).map((p) => [p.id, p]));
  const chargedPlans = new Set((charges ?? []).map((c) => c.fee_plan_id).filter(Boolean));
  const name = `${player.first_name} ${player.last_name}`;
  const base = `/club/${ctx.slug}/pagos`;
  const hidden = { slug: ctx.slug, playerId: player.id };
  const open = (charges ?? []).filter((c) => isOpen(c.status));
  const rest = (charges ?? []).filter((c) => !isOpen(c.status));

  const chargeRow = (c: NonNullable<typeof charges>[number]) => {
    const paid = (byCharge.get(c.id) ?? []).reduce((n, p) => n + p.amount_cents, 0);
    const outstanding = c.amount_cents - paid;
    const overdue = isOpen(c.status) && c.due_on < today;
    return (
      <li key={c.id} className="grid gap-4 border-b border-border py-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4">
          <div className="min-w-0">
            <p className={cn("display text-2xl", !isOpen(c.status) && c.status !== "paid" && "text-muted-foreground line-through")}>{c.description}</p>
            <p className="text-sm text-muted-foreground">
              Vence el {formatDate(`${c.due_on}T12:00:00Z`, ctx.timezone)}
              {" · "}
              <span className={cn(overdue ? "text-destructive" : statusTone(c.status))}>
                {CHARGE_STATUS_LABELS[c.status as ChargeStatus]}
                {overdue ? ", vencido" : ""}
              </span>
              {c.discount_reason ? ` · ${c.discount_reason}, ${formatEuros(c.discount_cents)} menos` : ""}
              {c.voided_reason ? ` · ${c.voided_reason}` : ""}
              {c.notes ? ` · ${c.notes}` : ""}
            </p>
          </div>
          <p className="text-right">
            <span className="figure block text-3xl">{formatEuros(c.amount_cents)}</span>
            {paid > 0 && paid < c.amount_cents ? <span className="text-sm text-muted-foreground">faltan {formatEuros(outstanding)}</span> : null}
          </p>
        </div>
        {(byCharge.get(c.id) ?? []).length > 0 ? (
          <ul className="grid gap-1 pl-4 text-sm">
            {(byCharge.get(c.id) ?? []).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                <span>
                  Pagado {formatEuros(p.amount_cents)} el {formatDate(`${p.paid_on}T12:00:00Z`, ctx.timezone)} · {PAYMENT_METHOD_LABELS[p.method as PaymentMethod]}
                  {p.reference ? ` · ${p.reference}` : ""}
                </span>
                <Link href={`${base}/receipts/${p.id}`} className="text-foreground underline-offset-4 hover:underline">
                  Justificante nº {p.receipt_number}
                </Link>
                {canWrite ? (
                  <form action={deletePayment}>
                    <input type="hidden" name="slug" value={hidden.slug} />
                    <input type="hidden" name="playerId" value={hidden.playerId} />
                    <input type="hidden" name="paymentId" value={p.id} />
                    <Button type="submit" variant="ghost" size="sm" aria-label={`Borrar pago del justificante ${p.receipt_number}`}>
                      Borrar pago
                    </Button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {canWrite && isOpen(c.status) ? (
          <ChargeActions
            slug={ctx.slug}
            playerId={player.id}
            chargeId={c.id}
            outstanding={outstanding}
            hasPayments={paid > 0}
            today={today}
            description={c.description}
          />
        ) : null}
        {canWrite && (c.status === "waived" || c.status === "cancelled") ? (
          <form action={reopenCharge}>
            <input type="hidden" name="slug" value={hidden.slug} />
            <input type="hidden" name="playerId" value={hidden.playerId} />
            <input type="hidden" name="chargeId" value={c.id} />
            <Button type="submit" variant="ghost" size="sm">
              Volver a cobrar
            </Button>
          </form>
        ) : null}
      </li>
    );
  };

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <div className="grid gap-10">
        <BackLink href={base}>Pagos</BackLink>
        <PageHeader title={name} description={<Link href={`/club/${ctx.slug}/gestion/jugadores/${player.id}`} className="underline-offset-4 hover:underline">Ver ficha del jugador</Link>}>
          {canWrite ? (
            <Button asChild variant="outline">
              <Link href={`${base}/charges/new?jugador=${player.id}`}>Recibo suelto</Link>
            </Button>
          ) : null}
        </PageHeader>
      </div>

      <dl className="grid grid-cols-3 border-y border-border">
        {[
          ["Pendiente", formatEuros(balance?.balance_cents ?? 0), (balance?.balance_cents ?? 0) > 0 ? "text-destructive" : ""],
          ["Pagado en total", formatEuros(balance?.paid_cents ?? 0), ""],
          ["Recibos vencidos", String(balance?.overdue_charges ?? 0), (balance?.overdue_charges ?? 0) > 0 ? "text-destructive" : ""],
        ].map(([k, v, tone]) => (
          <div key={k} className="grid gap-1 border-r border-border py-6 pr-4 last:border-r-0 [&:not(:first-child)]:pl-4 sm:[&:not(:first-child)]:pl-8">
            <dt className="text-sm text-muted-foreground">{k}</dt>
            <dd className={cn("figure text-[clamp(1.5rem,3.5vw,3rem)]", tone)}>{v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="t-fees" className="grid gap-8">
        <SectionTitle id="t-fees">Cuotas</SectionTitle>
        {canWrite ? (
          <LargeFamilyForm slug={ctx.slug} playerId={player.id} largeFamily={player.large_family} until={player.large_family_until} />
        ) : player.large_family ? (
          <p className="text-muted-foreground">Familia numerosa{player.large_family_until ? ` (título válido hasta el ${formatDate(`${player.large_family_until}T12:00:00Z`, ctx.timezone)})` : ""}.</p>
        ) : null}
        {(assignments ?? []).length === 0 ? (
          <p className="text-muted-foreground">No tiene ninguna cuota asignada.</p>
        ) : (
          <ul className="border-t border-border">
            {(assignments ?? []).map((a) => {
              const p = plan.get(a.fee_plan_id);
              const ended = !!a.ends_on && a.ends_on < today;
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border py-5">
                  <span className="min-w-0 flex-1">
                    <span className={cn("display block text-2xl", ended && "text-muted-foreground")}>{p?.name ?? "Cuota"}</span>
                    <span className="text-sm text-muted-foreground">
                      desde el {formatDate(`${a.starts_on}T12:00:00Z`, ctx.timezone)}
                      {a.ends_on ? ` hasta el ${formatDate(`${a.ends_on}T12:00:00Z`, ctx.timezone)}` : ""}
                      {a.custom_amount_cents !== null ? " · importe propio (sin descuentos)" : ""}
                      {a.installments ? ` · en ${a.installments} ${a.installments === 1 ? "pago" : "plazos"}` : ""}
                    </span>
                  </span>
                  <span className="figure text-2xl">
                    {formatEuros(a.custom_amount_cents ?? p?.amount_cents ?? 0)} <span className="text-base text-muted-foreground">{p ? PER_LABELS[p.periodicity] : ""}</span>
                  </span>
                  {canWrite && !a.ends_on ? <EndAssignmentForm slug={ctx.slug} playerId={player.id} assignmentId={a.id} today={today} /> : null}
                  {canWrite && !chargedPlans.has(a.fee_plan_id) ? (
                    <form action={removeAssignment}>
                      <input type="hidden" name="slug" value={hidden.slug} />
                      <input type="hidden" name="playerId" value={hidden.playerId} />
                      <input type="hidden" name="assignmentId" value={a.id} />
                      <Button type="submit" variant="ghost" size="sm">
                        Quitar
                      </Button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {canWrite && player.status === "active" ? (
          <div className="panel p-6 sm:p-8">
            <AssignFeeForm
              slug={ctx.slug}
              playerId={player.id}
              today={today}
              plans={(plans ?? []).filter((p) => p.active).map((p) => ({ id: p.id, label: `${p.name} · ${formatEuros(p.amount_cents)} ${PER_LABELS[p.periodicity]}` }))}
            />
          </div>
        ) : null}
      </section>

      <PlayerDirectDebit ctx={ctx} playerId={player.id} playerName={name} canWrite={canWrite} />

      <section aria-labelledby="t-open" className="grid gap-6">
        <SectionTitle id="t-open">
          Por pagar <span className="ml-3 text-muted-foreground">{open.length}</span>
        </SectionTitle>
        {open.length === 0 ? <p className="text-muted-foreground">Está al día.</p> : <ul className="border-t border-border">{open.map(chargeRow)}</ul>}
      </section>

      <section aria-labelledby="t-history" className="grid gap-6">
        <SectionTitle id="t-history">Historial</SectionTitle>
        {rest.length === 0 ? <p className="text-muted-foreground">Todavía no hay recibos pagados.</p> : <ul className="border-t border-border">{rest.map(chargeRow)}</ul>}
      </section>
    </div>
  );
}

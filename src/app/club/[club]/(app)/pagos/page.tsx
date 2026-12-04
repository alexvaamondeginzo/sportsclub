import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { FamilyPayments } from "@/modules/treasury/components/family-payments";
import { FamilyDirectDebit } from "@/modules/sepa/components/direct-debit";
import { notFound } from "next/navigation";
import { GenerateChargesForm } from "@/modules/treasury/components/treasury-forms";
import { PAYMENT_METHOD_LABELS, formatEuros, isMonth, monthLabel, monthRange, shiftMonth, type PaymentMethod } from "@/modules/treasury/money";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Pagos" };

// After coming back from Stripe (or not getting there).
const PAY_MESSAGES: Record<string, string> = {
  hecho: "Pago hecho. En unos segundos el recibo saldrá como pagado y tendrás aquí el justificante.",
  cancelado: "No se ha cobrado nada. Puedes pagar cuando quieras.",
  "no-disponible": "Ese recibo no se puede pagar online ahora mismo. Pregunta al club.",
  error: "Stripe no ha respondido. No se ha cobrado nada; inténtalo de nuevo en unos minutos.",
};

export default function TreasuryPage(props: PageProps<"/club/[club]/pagos">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Treasury params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Treasury({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/pagos">["params"];
  searchParams: PageProps<"/club/[club]/pagos">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("treasury")) notFound();
  // Families and players: their own payments (the link in the payment reminders lands here).
  if (!can(ctx, "treasury.read.all")) {
    if (!ctx.roles.some((r) => r === "guardian" || r === "player")) notFound();
    return (
      <div className="page grid gap-10">
        <PageHeader title="Mis pagos" description="Lo que tienes pendiente con el club, cómo pagarlo y los justificantes de lo pagado." />
        {typeof sp.pago === "string" && PAY_MESSAGES[sp.pago] ? (
          <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_#fff]">
            {PAY_MESSAGES[sp.pago]}
          </p>
        ) : null}
        <FamilyPayments ctx={ctx} title="Resumen" empty={<p className="panel p-8 text-lg text-muted-foreground">No tienes ningún pago con el club.</p>} />
        <div className="mt-6">
          <FamilyDirectDebit ctx={ctx} />
        </div>
      </div>
    );
  }
  const canWrite = can(ctx, "treasury.write");
  const today = localDate(new Date(), ctx.timezone);
  const month = isMonth(sp.mes) ? sp.mes : today.slice(0, 7);
  const { from, to } = monthRange(month);
  const base = `/club/${ctx.slug}/pagos`;

  const supabase = await createClient();
  const [{ data: summary }, { data: debtors }, { data: payments }, { data: settings }, { count: plans }] = await Promise.all([
    supabase.rpc("treasury_summary", { p_club: ctx.clubId, p_from: from, p_to: to }).maybeSingle(),
    supabase.rpc("treasury_debtors", { p_club: ctx.clubId }),
    supabase.rpc("club_payments", { p_club: ctx.clubId, p_from: from, p_to: to }),
    supabase.from("treasury_settings").select("auto_charges").eq("club_id", ctx.clubId).maybeSingle(),
    supabase.from("fee_plans").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId).eq("active", true),
  ]);
  const s = summary ?? { due_cents: 0, due_paid_cents: 0, collected_cents: 0, payments: 0, overdue_cents: 0, overdue_players: 0 };
  const pct = s.due_cents > 0 ? Math.round((Number(s.due_paid_cents) / Number(s.due_cents)) * 100) : null;

  const tiles: [string, string, string][] = [
    ["Para cobrar", formatEuros(s.due_cents), `vence en ${monthLabel(month)}`],
    ["Cobrado de eso", formatEuros(s.due_paid_cents), pct === null ? "—" : `${pct}%`],
    ["Ingresado", formatEuros(s.collected_cents), `${s.payments} ${Number(s.payments) === 1 ? "pago" : "pagos"} en el mes`],
    ["Vencido sin pagar", formatEuros(s.overdue_cents), `${s.overdue_players} ${Number(s.overdue_players) === 1 ? "jugador" : "jugadores"}, hasta hoy`],
  ];

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <PageHeader title="Pagos" description="Lo que debe cada jugador y lo que ya ha pagado.">
        <div className="flex flex-wrap gap-3">
          {canWrite ? (
            <Button asChild>
              <Link href={`${base}/charges/new`}>Nuevo recibo</Link>
            </Button>
          ) : null}
          <Button asChild variant="outline">
            <Link href={`${base}/charges?mes=${month}`}>Recibos</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`${base}/fees`}>Tipos de cuota</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`${base}/descuentos`}>Descuentos</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/club/${ctx.slug}/tienda`}>Tienda</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`${base}/remesas`}>Remesas</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`${base}/gastos`}>Gastos</Link>
          </Button>
          {can(ctx, "club.manage") ? (
            <Button asChild variant="outline">
              <Link href={`/club/${ctx.slug}/gestion/memoria`}>Memoria</Link>
            </Button>
          ) : null}
          <Button asChild variant="outline">
            <Link href={`${base}/online`}>Cobro online</Link>
          </Button>
          {can(ctx, "club.manage") ? (
            <Button asChild variant="outline">
              <Link href={`${base}/settings`}>Ajustes</Link>
            </Button>
          ) : null}
        </div>
      </PageHeader>

      {(plans ?? 0) === 0 ? (
        <div className="panel grid gap-4 p-8">
          <p className="display text-3xl">Empieza por los tipos de cuota</p>
          <p className="max-w-2xl text-muted-foreground">
            Crea los tipos de cuota del club (mensual, trimestral, por temporada…) y asígnalos a cada jugador desde su ficha. A partir de ahí, los recibos se crean
            solos cada periodo.
          </p>
          <div>
            <Button asChild variant="outline">
              <Link href={`${base}/fees`}>Crear tipos de cuota</Link>
            </Button>
          </div>
        </div>
      ) : null}

      <section aria-labelledby="t-month" className="grid gap-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-2">
            <Link href={`${base}?mes=${shiftMonth(month, -1)}`} className="flex size-12 items-center justify-center rounded-full border border-input hover:bg-foreground hover:text-background" aria-label="Mes anterior">
              <ArrowLeft className="size-5" aria-hidden strokeWidth={1.5} />
            </Link>
            <h2 id="t-month" className="px-3 text-[clamp(2rem,4vw,3rem)]">
              {monthLabel(month)}
            </h2>
            <Link href={`${base}?mes=${shiftMonth(month, 1)}`} className="flex size-12 items-center justify-center rounded-full border border-input hover:bg-foreground hover:text-background" aria-label="Mes siguiente">
              <ArrowRight className="size-5" aria-hidden strokeWidth={1.5} />
            </Link>
          </div>
          {canWrite ? <GenerateChargesForm slug={ctx.slug} day={month === today.slice(0, 7) ? undefined : from} label={`Generar recibos de ${monthLabel(month)}`} /> : null}
        </div>
        <dl className="grid grid-cols-2 border-y border-border lg:grid-cols-4">
          {tiles.map(([k, v, sub]) => (
            <div key={k} className="grid gap-1 border-b border-border py-6 pr-4 odd:border-r lg:border-b-0 lg:border-r lg:last:border-r-0 [&:not(:first-child)]:lg:pl-8 even:pl-4 lg:even:pl-8">
              <dt className="text-sm text-muted-foreground">{k}</dt>
              <dd className="figure text-[clamp(1.75rem,3.5vw,3rem)]">{v}</dd>
              <dd className="text-sm text-muted-foreground">{sub}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">
          {settings?.auto_charges === false
            ? "Los recibos automáticos están desactivados: genéralos con el botón."
            : "Los recibos de cada periodo se crean solos la primera noche del periodo."}{" "}
          <a href={`${base}/export?desde=${from}&hasta=${to}&tipo=cargos`} className="underline hover:text-foreground" download>
            Descargar recibos (CSV)
          </a>{" "}
          ·{" "}
          <a href={`${base}/export?desde=${from}&hasta=${to}&tipo=pagos`} className="underline hover:text-foreground" download>
            Descargar pagos (CSV)
          </a>
        </p>
      </section>

      <section aria-labelledby="t-debt" className="grid gap-8">
        <SectionTitle id="t-debt">Pagos vencidos</SectionTitle>
        {(debtors ?? []).length === 0 ? (
          <p className="text-muted-foreground">Nadie tiene pagos vencidos.</p>
        ) : (
          <ul className="border-t border-border">
            {(debtors ?? []).slice(0, 15).map((d) => (
              <li key={d.player_id}>
                <Link href={`${base}/players/${d.player_id}`} className="group grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 border-b border-border py-4 hover:bg-muted/60">
                  <span className="min-w-0">
                    <span className="display block truncate text-2xl">{d.player_name}</span>
                    <span className="text-sm text-muted-foreground">
                      {d.charges} {Number(d.charges) === 1 ? "recibo" : "recibos"} · desde el {formatDate(`${d.oldest_due}T12:00:00Z`, ctx.timezone)}
                    </span>
                  </span>
                  <span className="figure text-3xl text-destructive">{formatEuros(d.overdue_cents)}</span>
                  <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="t-paid" className="grid gap-8">
        <SectionTitle id="t-paid">Pagos de {monthLabel(month)}</SectionTitle>
        {(payments ?? []).length === 0 ? (
          <p className="text-muted-foreground">No se ha registrado ningún pago este mes.</p>
        ) : (
          <ul className="border-t border-border">
            {(payments ?? []).slice(0, 30).map((p) => (
              <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-4 sm:grid-cols-[7rem_minmax(0,1fr)_auto_auto]">
                <span className="hidden text-muted-foreground sm:block">{formatDate(`${p.paid_on}T12:00:00Z`, ctx.timezone)}</span>
                <span className="min-w-0">
                  <Link href={`${base}/players/${p.player_id}`} className="display block truncate text-2xl hover:underline">
                    {p.player_name}
                  </Link>
                  <span className="block truncate text-sm text-muted-foreground">
                    {p.description} · {PAYMENT_METHOD_LABELS[p.method as PaymentMethod]}
                  </span>
                </span>
                <span className="figure text-3xl">{formatEuros(p.amount_cents)}</span>
                <Link href={`${base}/receipts/${p.id}`} className="hidden text-sm text-muted-foreground hover:text-foreground sm:block">
                  Justificante nº {p.receipt_number}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

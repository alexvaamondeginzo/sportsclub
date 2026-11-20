import type { Metadata } from "next";
import Link from "next/link";
import { AutoFilterForm } from "@/components/forms/auto-filter-form";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { requireTreasury, statusTone } from "@/modules/treasury/access";
import { CHARGE_STATUS_LABELS, CHARGE_STATUSES, formatEuros, isMonth, monthLabel, monthRange, shiftMonth, type ChargeStatus } from "@/modules/treasury/money";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Recibos" };

export default function ChargesPage(props: PageProps<"/club/[club]/pagos/charges">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Charges params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const FILTERS = [["", "Todos"], ["abiertos", "Sin pagar"], ...CHARGE_STATUSES.map((s) => [s, CHARGE_STATUS_LABELS[s]])] as const;

async function Charges({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/pagos/charges">["params"];
  searchParams: PageProps<"/club/[club]/pagos/charges">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const { ctx, canWrite } = await requireTreasury(club);
  const today = localDate(new Date(), ctx.timezone);
  const month = isMonth(sp.mes) ? sp.mes : today.slice(0, 7);
  const filter = typeof sp.estado === "string" && FILTERS.some(([k]) => k === sp.estado) ? sp.estado : "";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const created = typeof sp.creados === "string" ? Number(sp.creados) : null;
  const base = `/club/${ctx.slug}/pagos`;
  const href = (m: string, f = filter) => `${base}/charges?mes=${m}${f ? `&estado=${f}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  const { from, to } = monthRange(month);
  const supabase = await createClient();
  const { data } = await supabase.rpc("club_charges", { p_club: ctx.clubId, p_from: from, p_to: to });
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = (data ?? []).filter(
    (c) =>
      (filter === "" || (filter === "abiertos" ? c.status === "pending" || c.status === "partially_paid" : c.status === filter)) &&
      words.every((w) => `${c.player_name} ${c.description}`.toLowerCase().includes(w)),
  );
  const total = rows.filter((c) => c.status !== "cancelled").reduce((n, c) => n + (c.status === "waived" ? Number(c.paid_cents) : c.amount_cents), 0);
  const paid = rows.reduce((n, c) => n + Number(c.paid_cents), 0);

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <div className="grid gap-10">
        <BackLink href={base}>Pagos</BackLink>
        <PageHeader title="Recibos" description="Lo que debe cada jugador, por fecha de vencimiento.">
          {canWrite ? (
            <Button asChild>
              <Link href={`${base}/charges/new`}>Nuevo recibo</Link>
            </Button>
          ) : null}
        </PageHeader>
      </div>

      {created !== null && Number.isFinite(created) ? (
        <p role="status" className="panel p-5 text-lg">
          {created === 1 ? "1 recibo creado." : `${created} recibos creados.`}
        </p>
      ) : null}

      <div className="grid gap-6">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <Link href={href(shiftMonth(month, -1))} className="flex size-12 items-center justify-center rounded-full border border-input hover:bg-foreground hover:text-background" aria-label="Mes anterior">
              <ArrowLeft className="size-5" aria-hidden strokeWidth={1.5} />
            </Link>
            <h2 className="px-3 text-[clamp(2rem,4vw,3rem)]">{monthLabel(month)}</h2>
            <Link href={href(shiftMonth(month, 1))} className="flex size-12 items-center justify-center rounded-full border border-input hover:bg-foreground hover:text-background" aria-label="Mes siguiente">
              <ArrowRight className="size-5" aria-hidden strokeWidth={1.5} />
            </Link>
          </div>
          <AutoFilterForm action={`${base}/charges`} role="search" aria-label="Buscar recibos" className="flex min-w-64 flex-1 items-end gap-3 sm:max-w-md">
            <input type="hidden" name="mes" value={month} />
            {filter ? <input type="hidden" name="estado" value={filter} /> : null}
            <label className="grid flex-1 gap-1">
              <span className="text-sm text-muted-foreground">Buscar</span>
              <input type="search" name="q" defaultValue={q} className="field h-11 text-base" placeholder="Jugador o concepto" />
            </label>
            <Button type="submit" variant="outline" className="sr-only">
              Buscar
            </Button>
          </AutoFilterForm>
        </div>
        <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
          {FILTERS.map(([k, label]) => (
            <Link
              key={k}
              href={href(month, k)}
              aria-current={filter === k ? "true" : undefined}
              className={cn("display px-3 py-1.5 text-lg", filter === k ? "bg-foreground text-background" : "text-muted-foreground ring-1 ring-input hover:text-foreground")}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>

      {rows.length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">No hay recibos con estos filtros.</p>
      ) : (
        <div className="grid gap-4">
          <p className="text-muted-foreground">
            {rows.length} {rows.length === 1 ? "recibo" : "recibos"} · {formatEuros(total)} · pagado {formatEuros(paid)}
          </p>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Jugador</TableHead>
                  <TableHead>Concepto</TableHead>
                  <TableHead>Vence</TableHead>
                  <TableHead className="text-right">Importe</TableHead>
                  <TableHead className="text-right">Pagado</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link href={`${base}/players/${c.player_id}`} className="hover:underline">
                        {c.player_name}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-72 truncate">{c.description}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(`${c.due_on}T12:00:00Z`, ctx.timezone)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatEuros(c.amount_cents)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatEuros(c.paid_cents)}</TableCell>
                    <TableCell className={cn("display whitespace-nowrap text-lg", statusTone(c.status))}>
                      {CHARGE_STATUS_LABELS[c.status as ChargeStatus]}
                      {(c.status === "pending" || c.status === "partially_paid") && c.due_on < today ? " · vencido" : ""}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}

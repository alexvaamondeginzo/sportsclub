import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { pickPeriod } from "@/lib/season";
import { localDate } from "@/modules/training/time";
import { DeleteExpense, ExpenseForm } from "@/modules/treasury/components/expense-form";
import { EXPENSE_CATEGORY_LABELS, type ExpenseCategory } from "@/modules/treasury/expenses";
import { formatEuros } from "@/modules/treasury/money";

export const metadata: Metadata = { title: "Gastos" };

export default function ExpensesPage(props: PageProps<"/club/[club]/pagos/gastos">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Expenses params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Expenses({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/pagos/gastos">["params"];
  searchParams: PageProps<"/club/[club]/pagos/gastos">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("treasury") || !can(ctx, "treasury.read.all")) notFound();
  const canWrite = can(ctx, "treasury.write");
  const supabase = await createClient();
  const today = localDate(new Date(), ctx.timezone);
  const { data: seasons } = await supabase.from("seasons").select("id, name, starts_on, ends_on, is_current").eq("club_id", ctx.clubId).order("starts_on", { ascending: false });
  const period = pickPeriod(seasons ?? [], sp.temporada, today);
  const line = typeof sp.linea === "string" && sp.linea.length <= 120 ? sp.linea : null;

  let q = supabase
    .from("expenses")
    .select("id, spent_on, category, concept, supplier, amount_cents, subsidy_line, document_id")
    .eq("club_id", ctx.clubId)
    .gte("spent_on", period.from)
    .lte("spent_on", period.to)
    .order("spent_on", { ascending: false });
  if (line) q = q.eq("subsidy_line", line);
  const [{ data: rows }, { data: allLines }, { data: income }] = await Promise.all([
    q,
    supabase.from("expenses").select("subsidy_line").eq("club_id", ctx.clubId).not("subsidy_line", "is", null).limit(500),
    supabase.rpc("treasury_summary", { p_club: ctx.clubId, p_from: period.from, p_to: period.to }).maybeSingle(),
  ]);
  const list = rows ?? [];
  const lines = [...new Set((allLines ?? []).map((l) => l.subsidy_line!).filter(Boolean))].sort();
  const total = list.reduce((s, e) => s + e.amount_cents, 0);
  const byCategory = new Map<string, number>();
  for (const e of list) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount_cents);
  const collected = Number(income?.collected_cents ?? 0);
  const missing = list.filter((e) => !e.document_id).length;
  const base = `/club/${ctx.slug}/pagos/gastos`;
  const qs = (o: Record<string, string | null>) => {
    const u = new URLSearchParams();
    if (period.id) u.set("temporada", period.id);
    for (const [k, v] of Object.entries(o)) {
      if (v) u.set(k, v);
      else u.delete(k);
    }
    const s = u.toString();
    return s ? `?${s}` : "";
  };

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <BackLink href={`/club/${ctx.slug}/pagos`}>Pagos</BackLink>
      <PageHeader title="Gastos" description="Lo que paga el club, con su factura. Sirve para la cuenta de la temporada y para justificar las subvenciones." />

      <nav aria-label="Temporada" className="flex flex-wrap gap-2">
        {(seasons ?? []).map((s) => (
          <Link
            key={s.id}
            href={`${base}?temporada=${s.id}`}
            aria-current={s.id === period.id ? "page" : undefined}
            className="rounded-full border border-input px-4 py-2 aria-[current=page]:bg-foreground aria-[current=page]:text-background"
          >
            {s.name}
          </Link>
        ))}
      </nav>

      <dl className="grid grid-cols-2 border-y border-border lg:grid-cols-4">
        {[
          ["Gastado", formatEuros(total), line ? `en «${line}»` : period.label],
          ["Ingresado", formatEuros(collected), "cobros de cuotas y recibos"],
          ["Saldo", formatEuros(collected - total), collected - total >= 0 ? "a favor" : "en contra"],
          ["Sin factura", String(missing), missing === 1 ? "gasto" : "gastos"],
        ].map(([k, v, sub]) => (
          <div key={k} className="grid gap-1 border-b border-border py-6 pr-4 odd:border-r lg:border-b-0 lg:border-r lg:last:border-r-0 [&:not(:first-child)]:lg:pl-8 even:pl-4 lg:even:pl-8">
            <dt className="text-sm text-muted-foreground">{k}</dt>
            <dd className="figure text-[clamp(1.75rem,3.5vw,3rem)]">{v}</dd>
            <dd className="text-sm text-muted-foreground">{sub}</dd>
          </div>
        ))}
      </dl>

      {canWrite ? <ExpenseForm slug={ctx.slug} clubId={ctx.clubId} today={today} lines={lines} /> : null}

      {lines.length > 0 ? (
        <nav aria-label="Subvención" className="flex flex-wrap items-center gap-2">
          <span className="mr-2 text-sm text-muted-foreground">Por subvención:</span>
          <Link href={`${base}${qs({ linea: null })}`} aria-current={!line ? "page" : undefined} className="rounded-full border border-input px-3 py-1 text-sm aria-[current=page]:bg-foreground aria-[current=page]:text-background">
            Todos
          </Link>
          {lines.map((l) => (
            <Link key={l} href={`${base}${qs({ linea: l })}`} aria-current={line === l ? "page" : undefined} className="rounded-full border border-input px-3 py-1 text-sm aria-[current=page]:bg-foreground aria-[current=page]:text-background">
              {l}
            </Link>
          ))}
        </nav>
      ) : null}

      <section aria-labelledby="t-cat" className="grid gap-6">
        <SectionTitle id="t-cat">Por categoría</SectionTitle>
        {byCategory.size === 0 ? (
          <p className="text-muted-foreground">No hay gastos en {period.label.toLowerCase()}.</p>
        ) : (
          <ul className="max-w-3xl border-t border-border">
            {[...byCategory.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([c, cents]) => (
                <li key={c} className="flex items-baseline justify-between gap-4 border-b border-border py-3">
                  <span>{EXPENSE_CATEGORY_LABELS[c as ExpenseCategory]}</span>
                  <span className="tabular-nums">{formatEuros(cents)}</span>
                </li>
              ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="t-list" className="grid gap-6">
        <SectionTitle
          id="t-list"
          action={
            <a href={`/club/${ctx.slug}/pagos/export?desde=${period.from}&hasta=${period.to}&tipo=gastos${line ? `&linea=${encodeURIComponent(line)}` : ""}`} className="display text-lg text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" download>
              Descargar (CSV)
            </a>
          }
        >
          Gastos
        </SectionTitle>
        {list.length === 0 ? null : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left">
              <thead className="text-sm text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="py-3 pr-4 font-normal">Fecha</th>
                  <th className="py-3 pr-4 font-normal">Concepto</th>
                  <th className="py-3 pr-4 font-normal">Categoría</th>
                  <th className="py-3 pr-4 text-right font-normal">Importe</th>
                  <th className="py-3 pr-4 font-normal">Factura</th>
                  {canWrite ? <th className="py-3 font-normal"><span className="sr-only">Acciones</span></th> : null}
                </tr>
              </thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id} className="border-b border-border align-top">
                    <td className="py-4 pr-4 whitespace-nowrap">{formatDate(`${e.spent_on}T12:00:00Z`, ctx.timezone)}</td>
                    <td className="py-4 pr-4">
                      {e.concept}
                      <span className="block text-sm text-muted-foreground">{[e.supplier, e.subsidy_line].filter(Boolean).join(" · ")}</span>
                    </td>
                    <td className="py-4 pr-4">{EXPENSE_CATEGORY_LABELS[e.category as ExpenseCategory]}</td>
                    <td className="py-4 pr-4 text-right tabular-nums">{formatEuros(e.amount_cents)}</td>
                    <td className="py-4 pr-4">
                      {e.document_id ? (
                        <a href={`/club/${ctx.slug}/documentos/${e.document_id}`} target="_blank" rel="noopener" className="underline underline-offset-4">
                          Ver
                        </a>
                      ) : (
                        <span className="text-muted-foreground">Falta</span>
                      )}
                    </td>
                    {canWrite ? (
                      <td className="py-4">
                        <DeleteExpense slug={ctx.slug} expenseId={e.id} />
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

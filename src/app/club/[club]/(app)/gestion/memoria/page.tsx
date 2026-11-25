import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { requireClubPermission } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { pickPeriod } from "@/lib/season";
import { pct, seasonReportSchema, type SeasonReport } from "@/modules/report/season-report";
import { localDate } from "@/modules/training/time";
import { PrintButton } from "@/modules/treasury/components/print-button";
import { EXPENSE_CATEGORY_LABELS, type ExpenseCategory } from "@/modules/treasury/expenses";
import { FEE_KIND_LABELS, formatEuros, type FeeKind } from "@/modules/treasury/money";

export const metadata: Metadata = { title: "Memoria de temporada" };

export default function ReportPage(props: PageProps<"/club/[club]/gestion/memoria">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Report params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

function Figures({ items }: { items: [string, string, string?][] }) {
  return (
    <dl className="grid grid-cols-2 border-y border-border lg:grid-cols-4 print:border-black">
      {items.map(([k, v, sub]) => (
        <div key={k} className="grid gap-1 border-b border-border py-6 pr-4 odd:border-r lg:border-b-0 lg:border-r lg:last:border-r-0 [&:not(:first-child)]:lg:pl-8 even:pl-4 lg:even:pl-8">
          <dt className="text-sm text-muted-foreground">{k}</dt>
          <dd className="figure text-[clamp(1.75rem,3.5vw,3rem)]">{v}</dd>
          {sub ? <dd className="text-sm text-muted-foreground">{sub}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

function Table({ head, rows, numeric }: { head: string[]; rows: (string | number)[][]; numeric?: number[] }) {
  return (
    <div className="max-w-4xl overflow-x-auto">
      <table className="w-full text-left">
        <thead className="text-sm text-muted-foreground">
          <tr className="border-b border-border">
            {head.map((h, i) => (
              <th key={h} className={`py-3 pr-4 font-normal ${numeric?.includes(i) ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-border">
              {r.map((c, j) => (
                <td key={j} className={`py-3 pr-4 ${numeric?.includes(j) ? "text-right tabular-nums" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Report({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/gestion/memoria">["params"];
  searchParams: PageProps<"/club/[club]/gestion/memoria">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireClubPermission(club, "club.manage");
  const supabase = await createClient();
  const today = localDate(new Date(), ctx.timezone);
  const { data: seasons } = await supabase.from("seasons").select("id, name, starts_on, ends_on, is_current").eq("club_id", ctx.clubId).order("starts_on", { ascending: false });
  const period = pickPeriod(seasons ?? [], sp.temporada, today);
  const { data, error } = await supabase.rpc("season_report", { p_club: ctx.clubId, p_from: period.from, p_to: period.to });
  const parsed = seasonReportSchema.safeParse(data);
  if (error || !parsed.success) {
    return (
      <div className="page grid gap-8">
        <PageHeader title="Memoria de temporada" />
        <p className="panel p-8 text-lg text-muted-foreground">No hemos podido preparar la memoria ahora mismo. Vuelve a intentarlo en un momento.</p>
      </div>
    );
  }
  const r: SeasonReport = parsed.data;
  const day = (d: string) => formatDate(`${d}T12:00:00Z`, ctx.timezone);
  const p = r.players;
  const c = r.competition;
  const base = `/club/${ctx.slug}/gestion/memoria`;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16 print:gap-10">
      <PageHeader
        title="Memoria de temporada"
        description={`${ctx.branding.displayName}${ctx.sport ? ` · ${ctx.terms.label}` : ""} · ${period.label}, del ${day(r.from)} al ${day(r.to)}. Cifras sacadas de los datos del club, listas para la memoria de actividad y la justificación de subvenciones.`}
      >
        <div className="flex flex-wrap gap-3 print:hidden">
          <PrintButton />
          <a href={`${base}/export${period.id ? `?temporada=${period.id}` : ""}`} download className="inline-flex h-10 items-center rounded-full border border-input px-5 hover:bg-foreground hover:text-background">
            Descargar (CSV)
          </a>
        </div>
      </PageHeader>

      {(seasons ?? []).length > 1 ? (
        <nav aria-label="Temporada" className="flex flex-wrap gap-2 print:hidden">
          {(seasons ?? []).map((s) => (
            <Link key={s.id} href={`${base}?temporada=${s.id}`} aria-current={s.id === period.id ? "page" : undefined} className="rounded-full border border-input px-4 py-2 aria-[current=page]:bg-foreground aria-[current=page]:text-background">
              {s.name}
            </Link>
          ))}
        </nav>
      ) : null}

      <section aria-labelledby="t-dep" className="grid gap-8">
        <SectionTitle id="t-dep">Deportistas</SectionTitle>
        <Figures
          items={[
            ["Deportistas", String(p.total), `${p.minors} menores de edad`],
            ["Mujeres", String(p.female), pct(p.female, p.total)],
            ["Hombres", String(p.male), pct(p.male, p.total)],
            ["Deporte adaptado", String(p.adapted), pct(p.adapted, p.total)],
          ]}
        />
        <p className="text-sm text-muted-foreground">
          {p.joined} altas y {p.left} bajas en el periodo.{p.unknown > 0 ? ` ${p.unknown} fichas sin el sexo indicado.` : ""}
          {p.other > 0 ? ` ${p.other} con sexo «otro».` : ""}
        </p>
        <h3 className="text-2xl">Por categoría</h3>
        <Table
          head={["Categoría", "Mujeres", "Hombres", "Otro", "Sin indicar", "Total"]}
          numeric={[1, 2, 3, 4, 5]}
          rows={p.by_category.map((x) => [x.category, x.female, x.male, x.other, x.unknown, x.total])}
        />
        <h3 className="text-2xl">Por municipio</h3>
        <Table head={["Municipio", "Deportistas", "%"]} numeric={[1, 2]} rows={p.by_municipality.map((x) => [x.municipality, x.total, pct(x.total, p.total)])} />
      </section>

      <section aria-labelledby="t-act" className="grid gap-8">
        <SectionTitle id="t-act">Actividad</SectionTitle>
        <Figures
          items={[
            ["Entrenamientos", String(r.activity.sessions), `${r.activity.groups} ${ctx.terms.groups.toLowerCase()}`],
            ["Horas de entrenamiento", r.activity.hours.toLocaleString("es-ES"), `${r.activity.coach_hours.toLocaleString("es-ES")} h de entrenadores`],
            ["Asistencia", r.activity.attendance_rate === null ? "—" : `${r.activity.attendance_rate} %`, `${r.activity.attendance_records} listas pasadas`],
            ["Equipo técnico", String(r.staff.people), `${r.staff.coaches} entrenadores`],
          ]}
        />
        <h3 className="text-2xl">Competición</h3>
        <Table
          head={["Concepto", "Cantidad"]}
          numeric={[1]}
          rows={[
            ...(c.games > 0 ? [["Partidos jugados", c.games], ["Ganados · empatados · perdidos", `${c.won} · ${c.drawn} · ${c.lost}`]] : []),
            ...(c.meets > 0 ? [["Competiciones", c.meets], ["Deportistas que han competido", c.meet_athletes], ["Podios (1.º a 3.º)", c.podiums]] : []),
            ...(c.tournaments > 0 ? [["Torneos del club", c.tournaments], ["Partidos de torneo jugados", c.matches]] : []),
            ...(c.games + c.meets + c.tournaments === 0 ? [["Sin competiciones registradas en el periodo", "—"]] : []),
          ] as (string | number)[][]}
        />
      </section>

      <section aria-labelledby="t-prot" className="grid gap-8">
        <SectionTitle id="t-prot">Protección de menores y datos</SectionTitle>
        <Table
          head={["Requisito", "Estado"]}
          rows={[
            ["Delegado o delegada de protección designado", r.protection.has_delegate ? "Sí" : "No"],
            ["Protocolo de protección publicado para los miembros", r.protection.has_protocol ? "Sí" : "No"],
            ["Equipo técnico con certificado negativo en vigor", `${r.staff.certificates_valid} de ${r.staff.people}`],
            ["Equipo técnico con formación en protección", `${r.staff.training} de ${r.staff.people}`],
            ["Deportistas con consentimiento de datos", `${r.protection.data_consent} de ${p.total}`],
            ["Deportistas con autorización de imagen", `${r.protection.image_consent} de ${p.total}`],
          ]}
        />
      </section>

      {r.economy ? (
        <section aria-labelledby="t-eco" className="grid gap-8">
          <SectionTitle id="t-eco">Cuentas</SectionTitle>
          <Figures
            items={[
              ["Ingresos", formatEuros(r.economy.income_cents)],
              ["Gastos", formatEuros(r.economy.expenses_cents)],
              ["Saldo", formatEuros(r.economy.income_cents - r.economy.expenses_cents)],
              ["Gastos sin factura", String(r.economy.invoices_missing)],
            ]}
          />
          <div className="grid gap-10 lg:grid-cols-2">
            <div className="grid gap-4">
              <h3 className="text-2xl">Ingresos por tipo</h3>
              <Table head={["Tipo", "Importe"]} numeric={[1]} rows={r.economy.income.map((x) => [FEE_KIND_LABELS[x.kind as FeeKind] ?? x.kind, formatEuros(x.cents)])} />
            </div>
            <div className="grid gap-4">
              <h3 className="text-2xl">Gastos por categoría</h3>
              <Table head={["Categoría", "Importe"]} numeric={[1]} rows={r.economy.expenses.map((x) => [EXPENSE_CATEGORY_LABELS[x.category as ExpenseCategory] ?? x.category, formatEuros(x.cents)])} />
            </div>
          </div>
          {r.economy.subsidy_lines.length > 0 ? (
            <div className="grid gap-4">
              <h3 className="text-2xl">Justificación por subvención</h3>
              <Table head={["Subvención", "Gastos", "Importe"]} numeric={[1, 2]} rows={r.economy.subsidy_lines.map((x) => [x.line, x.count, formatEuros(x.cents)])} />
              <p className="text-sm text-muted-foreground print:hidden">
                El detalle de cada gasto, con su factura, está en{" "}
                <Link href={`/club/${ctx.slug}/pagos/gastos${period.id ? `?temporada=${period.id}` : ""}`} className="underline underline-offset-4">
                  Gastos
                </Link>
                , filtrando por la subvención.
              </p>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

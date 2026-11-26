import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Figures, Table } from "@/components/report/report-ui";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { requireInstitution } from "@/modules/institutions/access";
import { sportLabel } from "@/modules/institutions/catalog";
import { institutionPeriods, institutionReportSchema, pickInstitutionPeriod, shown, shownPct } from "@/modules/institutions/report";
import { CANARY_TZ } from "@/modules/institutions/time";
import { localDate } from "@/modules/training/time";
import { PrintButton } from "@/modules/treasury/components/print-button";
import { formatEuros } from "@/modules/treasury/money";

export const metadata: Metadata = { title: "Panel institucional" };

export default function PanelPage(props: PageProps<"/institucion/[slug]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Panel params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Panel({
  params,
  searchParams,
}: {
  params: PageProps<"/institucion/[slug]">["params"];
  searchParams: PageProps<"/institucion/[slug]">["searchParams"];
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requireInstitution(slug);
  const today = localDate(new Date(), CANARY_TZ);
  const period = pickInstitutionPeriod(today, sp.periodo);
  const supabase = await createClient();
  const [{ data, error }, facilities, editions] = await Promise.all([
    supabase.rpc("institution_report", { p_institution: ctx.id, p_from: period.from, p_to: period.to }),
    supabase.from("facilities").select("id", { count: "exact", head: true }).eq("institution_id", ctx.id),
    supabase.from("school_editions").select("id, name, status").eq("institution_id", ctx.id).order("starts_on", { ascending: false }).limit(1),
  ]);
  const parsed = institutionReportSchema.safeParse(data);
  const base = `/institucion/${ctx.slug}`;
  if (error || !parsed.success) {
    return (
      <>
        <PageHeader title="Panel" />
        <p className="panel p-8 text-lg text-muted-foreground">No hemos podido preparar el panel ahora mismo. Vuelve a intentarlo en un momento.</p>
      </>
    );
  }
  const r = parsed.data;
  const p = r.players;
  const day = (d: string) => formatDate(`${d}T12:00:00Z`, CANARY_TZ);

  return (
    <>
      <PageHeader
        title="Panel"
        description={`${ctx.name} · ${period.label}, del ${day(r.from)} al ${day(r.to)}. Cifras de los clubes que han autorizado compartirlas, por meses completos. Nunca hay nombres: las cifras de 1 o 2 personas se muestran como «<3».`}
      >
        <div className="flex flex-wrap gap-3 print:hidden">
          <PrintButton />
          <a
            href={`${base}/export?periodo=${period.key}`}
            download
            className="inline-flex h-10 items-center rounded-full border border-input px-5 hover:bg-foreground hover:text-background"
          >
            Descargar (CSV)
          </a>
        </div>
      </PageHeader>

      <nav aria-label="Periodo" className="flex flex-wrap gap-2 print:hidden">
        {institutionPeriods(today).map((x) => (
          <Link
            key={x.key}
            href={`${base}?periodo=${x.key}`}
            aria-current={x.key === period.key ? "page" : undefined}
            className="rounded-full border border-input px-4 py-2 aria-[current=page]:bg-foreground aria-[current=page]:text-background"
          >
            {x.label}
          </Link>
        ))}
      </nav>

      {r.clubs_count === 0 ? (
        <section className="panel grid gap-3 p-8">
          <p className="display text-3xl">Todavía no hay clubes vinculados</p>
          <p className="max-w-2xl text-lg text-muted-foreground">
            Cada club decide si comparte sus cifras: su directiva entra en Ajustes → Instituciones y vincula el club con {ctx.name}. En cuanto lo
            haga, sus datos aparecen aquí.
          </p>
        </section>
      ) : null}

      <section aria-labelledby="t-res" className="grid gap-8">
        <SectionTitle id="t-res">De un vistazo</SectionTitle>
        <Figures
          items={[
            ["Clubes", shown(r.clubs_count), `${p.by_sport.length} ${p.by_sport.length === 1 ? "deporte" : "deportes"}`],
            ["Deportistas", shown(p.total), `${shown(p.minors)} menores de edad`],
            ["Mujeres", shown(p.female), shownPct(p.female, p.total)],
            ["Deporte adaptado", shown(p.adapted), shownPct(p.adapted, p.total)],
          ]}
        />
        <Figures
          items={[
            ["Entrenamientos", shown(r.activity.sessions), `${r.activity.hours.toLocaleString("es-ES")} horas`],
            ["Asistencia media", r.activity.attendance_rate == null ? "—" : `${r.activity.attendance_rate} %`],
            ["Entrenadores con certificado", `${shown(r.staff.certificates_valid)} de ${shown(r.staff.coaches)}`, shownPct(r.staff.certificates_valid, r.staff.coaches)],
            ["Clubes con delegado de protección", `${shown(r.staff.clubs_with_delegate)} de ${shown(r.clubs_count)}`],
          ]}
        />
        <p className="text-sm text-muted-foreground">
          {shown(p.joined)} altas y {shown(p.left)} bajas en el periodo
          {p.other_or_unknown !== 0 ? ` · ${shown(p.other_or_unknown)} con sexo «otro» o sin indicar` : ""}. {r.competition.games} partidos, {r.competition.meets} competiciones de deporte
          individual y {r.competition.tournaments} torneos. {facilities.count ?? 0} instalaciones gestionadas
          {editions.data?.[0] ? ` · ${editions.data[0].name}` : ""}.
        </p>
      </section>

      <section aria-labelledby="t-edad" className="grid gap-8">
        <SectionTitle id="t-edad">Por edad y sexo</SectionTitle>
        <Table head={["Edad", "Mujeres", "Hombres", "Total"]} numeric={[1, 2, 3]} rows={p.by_age.map((x) => [x.band, shown(x.female), shown(x.male), shown(x.total)])} />
      </section>

      <section aria-labelledby="t-mun" className="grid gap-8">
        <SectionTitle id="t-mun">Por municipio</SectionTitle>
        <Table
          head={["Municipio", "Deportistas", "Mujeres", "% del total"]}
          numeric={[1, 2, 3]}
          rows={p.by_municipality.map((x) => [x.municipality, shown(x.total), shown(x.female), shownPct(x.total, p.total)])}
        />
      </section>

      <section aria-labelledby="t-dep" className="grid gap-8">
        <SectionTitle id="t-dep">Por deporte</SectionTitle>
        <Table
          head={["Deporte", "Clubes", "Deportistas", "Mujeres", "Hombres"]}
          numeric={[1, 2, 3, 4]}
          rows={p.by_sport.map((x) => [sportLabel(x.sport), x.clubs, shown(x.total), shown(x.female), shown(x.male)])}
        />
      </section>

      <section aria-labelledby="t-clubes" className="grid gap-8">
        <SectionTitle id="t-clubes">Clubes vinculados</SectionTitle>
        <Table
          head={["Club", "Deporte", "Deportistas", "Mujeres", "Entrenamientos", "Certificados", "Delegado"]}
          numeric={[2, 3, 4]}
          rows={r.clubs.map((c) => [
            c.name,
            sportLabel(c.sport),
            shown(c.players),
            shown(c.female),
            c.sessions,
            `${shown(c.certificates_valid)} de ${shown(c.coaches)}`,
            c.has_delegate ? "Sí" : "No",
          ])}
        />
      </section>

      {r.subsidy ? (
        <section aria-labelledby="t-sub" className="grid gap-8">
          <SectionTitle id="t-sub">Gastos imputados a vuestras subvenciones</SectionTitle>
          <p className="max-w-2xl text-muted-foreground">
            Lo que los clubes vinculados han apuntado con «{ctx.subsidyKeyword}» en la subvención, en el periodo. Solo clubes que llevan la tesorería en
            MAGMA.
          </p>
          {r.subsidy.length === 0 ? (
            <p className="text-muted-foreground">Ningún club ha imputado gastos todavía.</p>
          ) : (
            <Table
              head={["Club", "Gastos", "Importe", "Sin factura"]}
              numeric={[1, 2, 3]}
              rows={[
                ...r.subsidy.map((s) => [s.name, s.count, formatEuros(s.cents), s.invoices_missing]),
                [
                  "Total",
                  r.subsidy.reduce((a, s) => a + s.count, 0),
                  formatEuros(r.subsidy.reduce((a, s) => a + s.cents, 0)),
                  r.subsidy.reduce((a, s) => a + s.invoices_missing, 0),
                ],
              ]}
            />
          )}
        </section>
      ) : null}
    </>
  );
}

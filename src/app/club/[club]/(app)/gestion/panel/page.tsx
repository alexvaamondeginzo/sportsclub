import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { formatEuros } from "@/modules/treasury/money";

export const metadata: Metadata = { title: "Panel" };

export default function PanelPage(props: PageProps<"/club/[club]/gestion/panel">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Panel params={props.params} />
    </Suspense>
  );
}

type Alert = { kind: string; player_id: string | null; member_id: string | null; name: string | null; detail: string; amount: number | null; happened_on: string | null };

async function Panel({ params }: { params: PageProps<"/club/[club]/gestion/panel">["params"] }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  if (!can(ctx, "club.manage")) notFound();
  const supabase = await createClient();
  const [{ data: alerts }, { data: growth }] = await Promise.all([
    supabase.rpc("club_alerts", { p_club: ctx.clubId }),
    supabase.rpc("club_growth", { p_club: ctx.clubId }).maybeSingle(),
  ]);
  const list: Alert[] = alerts ?? [];
  const of = (kind: string) => list.filter((a) => a.kind === kind);
  const absences = of("absence");
  const debts = of("debt");
  const documents = of("document");
  const registrations = of("registration")[0];
  const base = `/club/${ctx.slug}`;
  const day = (d: string | null) => (d ? formatDate(`${d}T12:00:00Z`, ctx.timezone) : "");
  const debtTotal = debts.reduce((n, d) => n + (d.amount ?? 0), 0);
  const g = growth;
  const change = g ? g.active_now - g.active_season_start : 0;
  const seasonLabel = g ? `temporada ${g.season_start.slice(0, 4)}/${String(Number(g.season_start.slice(0, 4)) + 1).slice(2)}` : "";

  const kpis: { label: string; value: string; detail: string; alert?: boolean }[] = g
    ? [
        { label: "Jugadores en activo", value: String(g.active_now), detail: `${change >= 0 ? "+" : ""}${change} desde el inicio de la ${seasonLabel}` },
        { label: "Altas", value: String(g.joined_season), detail: `en la ${seasonLabel} · ${g.joined_month} este mes` },
        { label: "Bajas", value: String(g.left_season), detail: `en la ${seasonLabel} · ${g.left_month} este mes`, alert: g.left_month > 0 },
        { label: "Deuda de más de 30 días", value: formatEuros(debtTotal), detail: `${debts.length} ${debts.length === 1 ? "jugador" : "jugadores"}`, alert: debtTotal > 0 },
      ]
    : [];

  const section = (id: string, title: string, rows: Alert[], empty: string, render: (a: Alert) => React.ReactNode) => (
    <section aria-labelledby={id} className="grid gap-6">
      <SectionTitle id={id}>
        {title} <span className="ml-3 text-muted-foreground">{rows.length}</span>
      </SectionTitle>
      {rows.length === 0 ? <p className="text-muted-foreground">{empty}</p> : <ul className="border-t border-border">{rows.map(render)}</ul>}
    </section>
  );

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <PageHeader title="Panel" description="Cómo va el club y lo que conviene mirar hoy. Se calcula con lo que ya está en la app: listas, recibos y documentos." />

      {kpis.length > 0 ? (
        <dl className="grid grid-cols-2 border-y border-border lg:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.label} className="grid gap-1 border-b border-border py-6 pr-4 lg:border-r lg:border-b-0 lg:last:border-r-0 [&:not(:first-child)]:lg:pl-8">
              <dt className="text-sm text-muted-foreground">{k.label}</dt>
              <dd className={cn("figure text-[clamp(1.75rem,3.5vw,3rem)]", k.alert && "text-destructive")}>{k.value}</dd>
              <dd className="text-sm text-muted-foreground">{k.detail}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {registrations ? (
        <p className="panel flex flex-wrap items-center justify-between gap-4 p-5 text-lg">
          {registrations.detail}
          <Link href={`${base}/gestion/inscripciones`} className="underline-offset-4 hover:underline">
            Revisar
          </Link>
        </p>
      ) : null}

      {section("t-absence", "Han dejado de venir", absences, "Nadie ha faltado mucho en las últimas 4 semanas (solo cuentan los entrenamientos en los que se pasó lista).", (a) => (
        <li key={`a-${a.player_id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 border-b border-border py-4">
          <span className="min-w-0">
            <Link href={`${base}/gestion/jugadores/${a.player_id}`} className="display block truncate text-2xl hover:underline">
              {a.name}
            </Link>
            <span className="text-sm text-muted-foreground">{a.detail}</span>
          </span>
          <span className="text-right text-sm text-muted-foreground">{a.happened_on ? `Vino por última vez el ${day(a.happened_on)}` : "No ha venido ninguna vez"}</span>
        </li>
      ))}

      {section("t-debt", "Recibos atrasados", debts, "Nadie tiene recibos vencidos hace más de un mes.", (a) => (
        <li key={`d-${a.player_id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 border-b border-border py-4">
          <span className="min-w-0">
            <Link href={`${base}/pagos/players/${a.player_id}`} className="display block truncate text-2xl hover:underline">
              {a.name}
            </Link>
            <span className="text-sm text-muted-foreground">
              {a.detail} · el más antiguo venció el {day(a.happened_on)}
            </span>
          </span>
          <span className="figure text-2xl text-destructive">{formatEuros(a.amount ?? 0)}</span>
        </li>
      ))}

      {section("t-docs", "Documentos que caducan", documents, "Ningún documento caduca en los próximos 30 días.", (a) => (
        <li key={`c-${a.player_id ?? a.member_id}-${a.detail}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 border-b border-border py-4">
          <span className="min-w-0">
            {a.player_id ? (
              <Link href={`${base}/gestion/jugadores/${a.player_id}`} className="display block truncate text-2xl hover:underline">
                {a.name}
              </Link>
            ) : (
              <Link href={`${base}/gestion/miembros`} className="display block truncate text-2xl hover:underline">
                {a.name}
              </Link>
            )}
            <span className="text-sm text-muted-foreground">{a.detail}</span>
          </span>
          <span className={cn("text-sm", a.detail.endsWith("caducado") ? "text-destructive" : "text-muted-foreground")}>{day(a.happened_on)}</span>
        </li>
      ))}
    </div>
  );
}

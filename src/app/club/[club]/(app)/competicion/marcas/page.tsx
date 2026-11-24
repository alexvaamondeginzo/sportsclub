import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AutoFilterForm } from "@/components/forms/auto-filter-form";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { requireCompetitions } from "@/modules/competitions/access";
import { fullName } from "@/modules/competitions/catalog";
import { MarkTrend } from "@/modules/competitions/components/charts";
import { findEvent, formatMark, markValue, sportEvents, usesPool } from "@/modules/competitions/events";
import { personalBests } from "@/modules/competitions/stats";

export const metadata: Metadata = { title: "Marcas personales" };

export default function BestsPage(props: PageProps<"/club/[club]/competicion/marcas">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Bests params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Bests({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/competicion/marcas">["params"];
  searchParams: PageProps<"/club/[club]/competicion/marcas">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const { ctx, team } = await requireCompetitions(club);
  if (team || sportEvents(ctx.sport).length === 0) notFound();
  const supabase = await createClient();
  const [{ data: results }, { data: players }] = await Promise.all([
    supabase
      .from("meet_results")
      .select("id, player_id, event, time_ms, distance_cm, score_milli, meet_id, meets!inner(name, held_on, pool_length)")
      .eq("club_id", ctx.clubId),
    supabase.from("players").select("id, first_name, last_name").eq("club_id", ctx.clubId).order("first_name"),
  ]);
  const pool = usesPool(ctx.sport);
  const rows = (results ?? []).map((r) => ({ ...r, held_on: r.meets.held_on, pool_length: r.meets.pool_length, meetName: r.meets.name }));
  const withMarks = new Set(rows.map((r) => r.player_id));
  const athletes = (players ?? []).filter((p) => withMarks.has(p.id));
  const chosen = typeof sp.deportista === "string" && withMarks.has(sp.deportista) ? sp.deportista : "";
  const bests = [...personalBests(rows, pool).values()].filter((b) => !chosen || b.player_id === chosen);
  const name = new Map((players ?? []).map((p) => [p.id, fullName(p)]));
  const order = new Map(sportEvents(ctx.sport).map((e, i) => [e.key, i]));
  bests.sort(
    (a, b) =>
      (name.get(a.player_id) ?? "").localeCompare(name.get(b.player_id) ?? "") ||
      (order.get(a.event) ?? 999) - (order.get(b.event) ?? 999) ||
      (a.pool_length ?? 0) - (b.pool_length ?? 0),
  );
  const d = (iso: string) => formatDate(`${iso}T12:00:00Z`, ctx.timezone);

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/competicion`}>Competiciones</BackLink>
      <PageHeader title="Marcas personales" description={pool ? "La mejor marca de cada deportista en cada prueba, separada por piscina de 25 y de 50 m." : "La mejor marca de cada deportista en cada prueba."}>
        {athletes.length > 1 ? (
          <AutoFilterForm className="w-full max-w-xs">
            <label className="grid gap-1 text-sm font-medium">
              Deportista
              <select
                name="deportista"
                defaultValue={chosen}
                className="field h-12 w-full cursor-pointer appearance-none bg-[image:var(--chevron)] bg-[length:18px] bg-[position:right_0_center] bg-no-repeat pr-8 text-base"
              >
                <option value="">Todos</option>
                {athletes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fullName(p)}
                  </option>
                ))}
              </select>
            </label>
          </AutoFilterForm>
        ) : null}
      </PageHeader>
      {bests.length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">Todavía no hay marcas. Se apuntan dentro de cada competición.</p>
      ) : (
        <ul className="border-t border-border">
          {bests.map((b) => {
            const event = findEvent(ctx.sport, b.event);
            const history = rows
              .filter((r) => r.player_id === b.player_id && r.event === b.event && (!pool || r.pool_length === b.pool_length))
              .sort((x, y) => x.held_on.localeCompare(y.held_on));
            return (
              <li key={b.id} className="grid gap-x-6 gap-y-2 border-b border-border py-5 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,20rem)] md:items-center">
                <span className="min-w-0">
                  <span className="display block text-2xl">{event?.label ?? b.event}{pool && b.pool_length ? <span className="text-muted-foreground"> · {b.pool_length} m</span> : null}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {chosen ? "" : `${name.get(b.player_id) ?? "Deportista"} · `}
                    {b.meetName} · {d(b.held_on)} · {history.length} {history.length === 1 ? "marca" : "marcas"}
                  </span>
                </span>
                <span className="figure text-4xl text-primary">{formatMark(b)}</span>
                <MarkTrend
                  kind={event?.kind ?? "time"}
                  points={history.map((r) => ({ label: d(r.held_on), value: markValue(r), text: formatMark(r) }))}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AutoFilterForm } from "@/components/forms/auto-filter-form";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { requireCompetitions } from "@/modules/competitions/access";
import { fullName, gameWords } from "@/modules/competitions/catalog";
import { BarList, FormChips, SeasonChart } from "@/modules/competitions/components/charts";
import { playerTotals, streakText, teamRecord } from "@/modules/competitions/stats";

export const metadata: Metadata = { title: "Estadísticas" };

export default function StatsPage(props: PageProps<"/club/[club]/competicion/estadisticas">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Stats params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Stats({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/competicion/estadisticas">["params"];
  searchParams: PageProps<"/club/[club]/competicion/estadisticas">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const { ctx, team } = await requireCompetitions(club);
  if (!team) notFound();
  const supabase = await createClient();
  const [{ data: games }, { data: groups }] = await Promise.all([
    supabase
      .from("games")
      .select("id, opponent, starts_at, status, score_for, score_against, group_id")
      .eq("club_id", ctx.clubId)
      .eq("status", "played")
      .order("starts_at", { ascending: true }),
    supabase.from("groups").select("id, name").eq("club_id", ctx.clubId).eq("active", true).order("name"),
  ]);
  const groupFilter = typeof sp.equipo === "string" && (groups ?? []).some((g) => g.id === sp.equipo) ? sp.equipo : "";
  const played = (games ?? []).filter(
    (g): g is typeof g & { score_for: number; score_against: number } =>
      g.score_for !== null && g.score_against !== null && (!groupFilter || g.group_id === groupFilter),
  );
  const ids = played.map((g) => g.id);
  const [{ data: lines }, { data: players }] = await Promise.all([
    ids.length
      ? supabase.from("game_players").select("player_id, game_id, starter, minutes, goals, assists, yellow_cards, red_cards").in("game_id", ids)
      : Promise.resolve({ data: [] }),
    supabase.from("players").select("id, first_name, last_name").eq("club_id", ctx.clubId),
  ]);
  const words = gameWords(ctx.sport);
  const name = new Map((players ?? []).map((p) => [p.id, fullName(p)]));
  const record = teamRecord(played);
  const totals = playerTotals(lines ?? [], new Set(ids)).sort((a, b) => b.minutes - a.minutes || b.goals - a.goals);
  const label = (id: string) => name.get(id) ?? "Jugador";

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/competicion`}>Partidos</BackLink>
      <PageHeader title="Estadísticas" description="La temporada en números: resultados, rachas, minutos y goles de cada jugador.">
        {(groups ?? []).length > 1 ? (
          <AutoFilterForm className="w-full max-w-xs">
            <label className="grid gap-1 text-sm font-medium">
              {ctx.terms.group}
              <select
                name="equipo"
                defaultValue={groupFilter}
                className="field h-12 w-full cursor-pointer appearance-none bg-[image:var(--chevron)] bg-[length:18px] bg-[position:right_0_center] bg-no-repeat pr-8 text-base"
              >
                <option value="">Todos</option>
                {(groups ?? []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          </AutoFilterForm>
        ) : null}
      </PageHeader>

      {record.played === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">
          Aún no hay partidos jugados. Cuando apuntéis resultados y estadísticas, aquí aparecerán las gráficas de la temporada.
        </p>
      ) : (
        <>
          <section aria-label="Resumen" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label="Balance" value={`${record.wins}-${record.draws}-${record.losses}`} sub={`${record.played} jugados · V-E-D`} />
            <Tile label={words.score} value={`${record.scored}–${record.conceded}`} sub={`${(record.scored / record.played).toFixed(1).replace(".", ",")} por partido`} />
            <Tile label="Racha actual" value={record.current ? String(record.current.length) : "—"} sub={`${streakText(record.current)} · ${record.unbeaten} sin perder`} />
            <Tile label="Mejor racha" value={String(record.bestWinStreak)} sub={record.bestWinStreak === 1 ? "victoria" : "victorias seguidas"} />
          </section>
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">Últimos 5</span>
            <FormChips form={record.form} />
          </div>

          <SeasonChart
            label="Resultados partido a partido"
            games={played.map((g) => ({ ...g, dateLabel: formatDate(g.starts_at, ctx.timezone) }))}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <BarList title="Minutos jugados" unit="′" rows={totals.map((t) => ({ label: label(t.player_id), value: t.minutes }))} empty="Apunta los minutos en cada partido para ver esta gráfica." />
            <BarList title={words.score} rows={totals.map((t) => ({ label: label(t.player_id), value: t.goals }))} empty={`Nadie ha marcado todavía.`} />
            <BarList title="Asistencias" rows={totals.map((t) => ({ label: label(t.player_id), value: t.assists }))} />
            <BarList title="Partidos de titular" rows={totals.map((t) => ({ label: label(t.player_id), value: t.starts }))} />
          </div>

          <section aria-labelledby="t-table" className="grid gap-6">
            <SectionTitle id="t-table">Por jugador</SectionTitle>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[42rem] border-collapse text-left">
                <thead>
                  <tr className="border-b border-border text-sm text-muted-foreground uppercase">
                    <th className="py-3 pr-4 font-semibold">Jugador</th>
                    <th className="px-3 py-3 text-right font-semibold">Convocado</th>
                    <th className="px-3 py-3 text-right font-semibold">Titular</th>
                    <th className="px-3 py-3 text-right font-semibold">Minutos</th>
                    <th className="px-3 py-3 text-right font-semibold">{words.score}</th>
                    <th className="px-3 py-3 text-right font-semibold">Asist.</th>
                    {words.cards ? <th className="px-3 py-3 text-right font-semibold">Tarjetas</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {totals.map((t) => (
                    <tr key={t.player_id} className="border-b border-border">
                      <th scope="row" className="py-3 pr-4 font-medium">
                        {label(t.player_id)}
                      </th>
                      <td className="px-3 py-3 text-right tabular-nums">{t.calledUp}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{t.starts}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{t.minutes}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{t.goals}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{t.assists}</td>
                      {words.cards ? (
                        <td className="px-3 py-3 text-right tabular-nums">
                          {t.yellow}
                          {t.red ? ` + ${t.red} R` : ""}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted-foreground">Las familias solo ven los datos de sus jugadores.</p>
          </section>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="panel grid content-start gap-2 p-6">
      <span className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">{label}</span>
      <span className="figure text-5xl">{value}</span>
      <span className="text-sm text-muted-foreground">{sub}</span>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { ConfirmButton } from "@/components/forms/confirm-button";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDateTime } from "@/lib/dates";
import { deleteGame } from "@/modules/competitions/actions";
import { requireCompetitions } from "@/modules/competitions/access";
import { fullName, GAME_STATUS_LABELS, zonedParts } from "@/modules/competitions/catalog";
import { concussionStatus } from "@/modules/competitions/concussion";
import { BASKETBALL_FOUL_OUT, hasSuspensions, periodRule, SHEET_FIELDS, scoreWord, sheetKind } from "@/modules/competitions/sport-rules";
import { cardSummary, suspendedFor } from "@/modules/competitions/suspensions";
import { CallupForm, GameForm, ResultForm } from "@/modules/competitions/components/competition-forms";
import { OUTCOME_LABELS, outcome } from "@/modules/competitions/stats";

export const metadata: Metadata = { title: "Partido" };

export default function GamePage(props: PageProps<"/club/[club]/competicion/partido/[gameId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Game params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Game({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/competicion/partido/[gameId]">["params"];
  searchParams: PageProps<"/club/[club]/competicion/partido/[gameId]">["searchParams"];
}) {
  const { club, gameId } = await params;
  const sp = await searchParams;
  const { ctx, manage, team } = await requireCompetitions(club);
  if (!team || !/^[0-9a-f-]{36}$/i.test(gameId)) notFound();
  const supabase = await createClient();
  const { data: g } = await supabase.from("games").select("*").eq("id", gameId).eq("club_id", ctx.clubId).maybeSingle();
  if (!g) notFound();

  const kind = sheetKind(ctx.sport);
  const rule = periodRule(kind);
  const fields = SHEET_FIELDS[kind];
  const { day, time } = zonedParts(g.starts_at, ctx.timezone);
  const [{ data: lines }, { data: groups }, { data: players }, { data: roster }, { data: periodRows }, flagsInfo] = await Promise.all([
    supabase.from("game_players").select("*").eq("game_id", g.id),
    manage ? supabase.from("groups").select("id, name").eq("club_id", ctx.clubId).eq("active", true).order("name") : Promise.resolve({ data: [] }),
    supabase.from("players").select("id, first_name, last_name, status").eq("club_id", ctx.clubId).order("first_name"),
    g.group_id ? supabase.from("group_players").select("player_id").eq("group_id", g.group_id) : Promise.resolve({ data: [] }),
    rule ? supabase.from("game_periods").select("period, score_for, score_against").eq("game_id", g.id).order("period") : Promise.resolve({ data: [] }),
    manage && g.status === "scheduled" ? callupFlags(ctx.clubId, kind, { competition: g.competition, groupId: g.group_id, day }) : Promise.resolve({ flags: {}, blocked: [] }),
  ]);
  const word = scoreWord(kind);
  const name = new Map((players ?? []).map((p) => [p.id, fullName(p)]));
  const inGroup = new Set((roster ?? []).map((r) => r.player_id));
  const called = (lines ?? []).sort((a, b) => Number(b.starter) - Number(a.starter) || (name.get(a.player_id) ?? "").localeCompare(name.get(b.player_id) ?? ""));
  const groupName = (groups ?? []).find((x) => x.id === g.group_id)?.name;
  const res = g.status === "played" && g.score_for !== null && g.score_against !== null ? outcome({ score_for: g.score_for, score_against: g.score_against }) : null;
  const [home, away] = g.is_home ? [ctx.branding.displayName, g.opponent] : [g.opponent, ctx.branding.displayName];
  const [h, a] = g.is_home ? [g.score_for, g.score_against] : [g.score_against, g.score_for];

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/competicion`}>Partidos</BackLink>
      {typeof sp.terminado === "string" ? (
        <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_var(--foreground)]">
          {sp.terminado === "1"
            ? "Partido terminado: el resultado y las fichas se han rellenado con lo apuntado en directo."
            : "Partido terminado. Alguna ficha no se ha podido rellenar: revisa las estadísticas de abajo."}
        </p>
      ) : null}
      {g.live_started_at && !g.live_ended_at ? (
        <Link
          href={`/club/${ctx.slug}/competicion/partido/${g.id}/directo`}
          className="flex w-fit items-center gap-3 rounded-full bg-destructive px-5 py-2 font-semibold text-white"
        >
          <span className="size-2.5 animate-pulse rounded-full bg-white motion-reduce:animate-none" aria-hidden />
          En directo: seguir el partido
        </Link>
      ) : manage && g.status === "scheduled" ? (
        <Button asChild variant="outline" className="w-fit">
          <Link href={`/club/${ctx.slug}/competicion/partido/${g.id}/directo`}>Llevar el partido en directo</Link>
        </Button>
      ) : g.live_ended_at ? (
        <Link href={`/club/${ctx.slug}/competicion/partido/${g.id}/directo`} className="w-fit text-sm underline underline-offset-4">
          Ver lo que pasó minuto a minuto
        </Link>
      ) : null}
      <PageHeader
        title={
          <>
            {home} <span className="text-muted-foreground">–</span> {away}
          </>
        }
        meta={
          <>
            {formatDateTime(g.starts_at, ctx.timezone)}
            {g.place ? `, ${g.place}` : ""}
            {g.competition ? `, ${g.competition}` : ""}
            {groupName ? `, ${groupName}` : ""}
          </>
        }
      >
        {res ? (
          <div className="grid justify-items-end gap-1">
            <span className="figure text-7xl">
              {h}–{a}
            </span>
            <span className={res === "win" ? "display text-xl text-primary" : "display text-xl text-muted-foreground"}>{OUTCOME_LABELS[res]}</span>
            {(periodRows ?? []).length > 0 ? (
              <span className="text-sm text-muted-foreground tabular-nums" aria-label={rule?.label}>
                {(periodRows ?? []).map((p) => (g.is_home ? `${p.score_for}-${p.score_against}` : `${p.score_against}-${p.score_for}`)).join(", ")}
              </span>
            ) : null}
          </div>
        ) : (
          <span className="display text-2xl text-muted-foreground">{GAME_STATUS_LABELS[g.status]}</span>
        )}
      </PageHeader>
      {sp.creado ? <p role="status" className="panel p-5">Partido creado. Ahora haz la convocatoria.</p> : null}
      {g.notes ? <p className="max-w-3xl text-lg whitespace-pre-line text-muted-foreground">{g.notes}</p> : null}

      <div className="split gap-14">
        <div>
          {/* Convocatoria: la ve todo el que puede ver a esos jugadores (las familias, la de los suyos). */}
          <section aria-labelledby="t-callup" className="grid gap-6">
            <SectionTitle id="t-callup">Convocatoria</SectionTitle>
            {manage ? (
              <CallupForm
                slug={ctx.slug}
                gameId={g.id}
                players={(players ?? [])
                  .filter((p) => p.status === "active" || p.status === "trial" || called.some((c) => c.player_id === p.id))
                  .map((p) => ({ id: p.id, name: fullName(p), inGroup: inGroup.has(p.id) }))
                  .sort((x, y) => Number(y.inGroup) - Number(x.inGroup) || x.name.localeCompare(y.name))}
                called={called.map((c) => c.player_id)}
                starters={called.filter((c) => c.starter).map((c) => c.player_id)}
                flags={flagsInfo.flags}
                blocked={flagsInfo.blocked}
              />
            ) : called.length === 0 ? (
              <p className="text-muted-foreground">Todavía no hay convocatoria{g.status === "scheduled" ? "." : " de los tuyos en este partido."}</p>
            ) : (
              <ul className="border-t border-border">
                {called.map((c) => (
                  <li key={c.player_id} className="flex items-center justify-between gap-4 border-b border-border py-3">
                    <span className="font-medium">{name.get(c.player_id) ?? "Jugador"}</span>
                    <span className="text-sm text-muted-foreground uppercase">{c.starter ? "Titular" : "Convocado"}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div>
          {/* Resultado y estadísticas. */}
          <section aria-labelledby="t-result" className="grid gap-6">
            <SectionTitle id="t-result">Resultado y estadísticas</SectionTitle>
            {manage ? (
              <ResultForm
                // A fresh form when the match changes elsewhere (live end): the router keeps client state between visits.
                key={g.live_ended_at ?? "form"}
                slug={ctx.slug}
                gameId={g.id}
                initial={{ status: g.status, scoreFor: g.score_for, scoreAgainst: g.score_against }}
                scoreWord={word}
                fields={fields}
                periodTitle={rule ? `Marcador por ${rule.label.toLowerCase()}` : undefined}
                periods={
                  rule
                    ? Array.from({ length: kind === "basketball" ? 6 : rule.max }, (_, i) => i + 1).map((n) => {
                        const p = (periodRows ?? []).find((x) => x.period === n);
                        return { n, label: rule.name(n), scoreFor: p?.score_for ?? null, scoreAgainst: p?.score_against ?? null };
                      })
                    : []
                }
                scoreFromPeriods={
                  kind === "volleyball"
                    ? "Si apuntas los sets, el resultado (3-1, 3-2…) se calcula solo."
                    : rule
                      ? "Si apuntas el marcador por partes, el resultado final se suma solo."
                      : null
                }
                rows={called.map((c) => ({
                  playerId: c.player_id,
                  name: name.get(c.player_id) ?? "Jugador",
                  starter: c.starter,
                  stats: Object.fromEntries(fields.map((f) => [f.column, c[f.column]])),
                }))}
              />
            ) : g.status === "played" && called.length > 0 ? (
              <ul className="border-t border-border">
                {called.map((c) => (
                  <li key={c.player_id} className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-3">
                    <span className="font-medium">{name.get(c.player_id) ?? "Jugador"}</span>
                    <span className="text-sm text-muted-foreground">
                      {fields
                        .filter((f) => f.column === "minutes" ? c.minutes !== null : (c[f.column] ?? 0) > 0)
                        .map((f) => `${c[f.column]} ${f.short.toLowerCase()}`)
                        .join(", ") || "Sin datos"}
                      {kind === "basketball" || kind === "rugby" ? `, ${c.goals} puntos` : ""}
                      {kind === "basketball" && c.fouls >= BASKETBALL_FOUL_OUT ? ", eliminado por faltas" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">{g.status === "cancelled" ? "Partido suspendido." : "Todavía no se ha jugado."}</p>
            )}
          </section>

          {manage ? (
            <section aria-labelledby="t-edit" className="grid gap-6">
              <SectionTitle id="t-edit">Datos del partido</SectionTitle>
              <GameForm
                slug={ctx.slug}
                groups={(groups ?? []).map((x) => ({ value: x.id, label: x.name }))}
                groupWord={ctx.terms.group}
                initial={{ id: g.id, opponent: g.opponent, isHome: g.is_home, day, time, place: g.place, competition: g.competition, groupId: g.group_id, notes: g.notes }}
              />
              <form action={deleteGame}>
                <input type="hidden" name="slug" value={ctx.slug} />
                <input type="hidden" name="gameId" value={g.id} />
                <ConfirmButton variant="outline" question="Se borran también su convocatoria y sus estadísticas.">
                    Borrar partido
                  </ConfirmButton>
              </form>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Warnings for the call-up: players with a suspension to serve (football)
 * and players still in the concussion protocol (rugby), who cannot be called.
 */
async function callupFlags(
  clubId: string,
  kind: ReturnType<typeof sheetKind>,
  game: { competition: string | null; groupId: string | null; day: string },
): Promise<{ flags: Record<string, string>; blocked: string[] }> {
  const supabase = await createClient();
  const flags: Record<string, string> = {};
  const blocked: string[] = [];
  if (hasSuspensions(kind)) {
    const [{ data: games }, { data: cards }, { data: club }] = await Promise.all([
      supabase.from("games").select("id, starts_at, competition, group_id, status").eq("club_id", clubId),
      supabase.from("game_players").select("player_id, game_id, yellow_cards, red_cards").eq("club_id", clubId).or("yellow_cards.gt.0,red_cards.gt.0"),
      supabase.from("clubs").select("yellow_card_cycle").eq("id", clubId).single(),
    ]);
    const summary = cardSummary(
      (cards ?? []).map((c) => ({ playerId: c.player_id, gameId: c.game_id, yellow: c.yellow_cards, red: c.red_cards })),
      (games ?? []).map((x) => ({ id: x.id, startsAt: x.starts_at, competition: x.competition, groupId: x.group_id, status: x.status })),
      club?.yellow_card_cycle ?? 5,
    );
    for (const id of suspendedFor(summary, game.competition, game.groupId)) {
      const n = summary.filter((s) => s.playerId === id && s.competition === game.competition).reduce((a, s) => a + s.pending, 0);
      flags[id] = `Sancionado: ${n} ${n === 1 ? "partido" : "partidos"} por cumplir`;
    }
  }
  if (kind === "rugby") {
    const { data: rows } = await supabase
      .from("concussions")
      .select("player_id, happened_on, symptoms_cleared_on, medical_clearance_on, players!inner(birth_date)")
      .eq("club_id", clubId)
      .lte("happened_on", game.day);
    for (const c of rows ?? []) {
      const st = concussionStatus(c, c.players.birth_date, game.day);
      if (st.canPlay) continue;
      blocked.push(c.player_id);
      flags[c.player_id] = st.returnOn
        ? `Conmoción: puede volver el ${st.returnOn.split("-").reverse().join("/")}`
        : `Conmoción: falta ${st.missing.join(" y ")}`;
    }
  }
  // Injuries (any sport): a warning, the coach decides.
  const { data: injured } = await supabase.rpc("unavailable_players", { p_club: clubId });
  for (const r of injured ?? []) {
    if (flags[r.player_id]) continue;
    flags[r.player_id] = r.until ? `Lesionado: vuelta prevista el ${r.until.split("-").reverse().join("/")}` : "Lesionado";
  }
  return { flags, blocked };
}

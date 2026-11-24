import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDateTime } from "@/lib/dates";
import { deleteGame } from "@/modules/competitions/actions";
import { requireCompetitions } from "@/modules/competitions/access";
import { fullName, GAME_STATUS_LABELS, gameWords, zonedParts } from "@/modules/competitions/catalog";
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

  const [{ data: lines }, { data: groups }, { data: players }, { data: roster }] = await Promise.all([
    supabase.from("game_players").select("player_id, starter, minutes, goals, assists, yellow_cards, red_cards").eq("game_id", g.id),
    manage ? supabase.from("groups").select("id, name").eq("club_id", ctx.clubId).eq("active", true).order("name") : Promise.resolve({ data: [] }),
    supabase.from("players").select("id, first_name, last_name, status").eq("club_id", ctx.clubId).order("first_name"),
    g.group_id ? supabase.from("group_players").select("player_id").eq("group_id", g.group_id) : Promise.resolve({ data: [] }),
  ]);
  const words = gameWords(ctx.sport);
  const name = new Map((players ?? []).map((p) => [p.id, fullName(p)]));
  const inGroup = new Set((roster ?? []).map((r) => r.player_id));
  const called = (lines ?? []).sort((a, b) => Number(b.starter) - Number(a.starter) || (name.get(a.player_id) ?? "").localeCompare(name.get(b.player_id) ?? ""));
  const groupName = (groups ?? []).find((x) => x.id === g.group_id)?.name;
  const { day, time } = zonedParts(g.starts_at, ctx.timezone);
  const res = g.status === "played" && g.score_for !== null && g.score_against !== null ? outcome({ score_for: g.score_for, score_against: g.score_against }) : null;
  const [home, away] = g.is_home ? [ctx.branding.displayName, g.opponent] : [g.opponent, ctx.branding.displayName];
  const [h, a] = g.is_home ? [g.score_for, g.score_against] : [g.score_against, g.score_for];

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/competicion`}>Partidos</BackLink>
      <PageHeader
        title={
          <>
            {home} <span className="text-muted-foreground">–</span> {away}
          </>
        }
        description={
          <>
            {formatDateTime(g.starts_at, ctx.timezone)}
            {g.place ? ` · ${g.place}` : ""}
            {g.competition ? ` · ${g.competition}` : ""}
            {groupName ? ` · ${groupName}` : ""}
          </>
        }
      >
        {res ? (
          <div className="grid justify-items-end gap-1">
            <span className="figure text-7xl">
              {h}–{a}
            </span>
            <span className={res === "win" ? "display text-xl text-primary" : "display text-xl text-muted-foreground"}>{OUTCOME_LABELS[res]}</span>
          </div>
        ) : (
          <span className="display text-2xl text-muted-foreground">{GAME_STATUS_LABELS[g.status]}</span>
        )}
      </PageHeader>
      {sp.creado ? <p role="status" className="panel p-5">Partido creado. Ahora haz la convocatoria.</p> : null}
      {g.notes ? <p className="max-w-3xl text-lg whitespace-pre-line text-muted-foreground">{g.notes}</p> : null}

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

      {/* Resultado y estadísticas. */}
      <section aria-labelledby="t-result" className="grid gap-6">
        <SectionTitle id="t-result">Resultado y estadísticas</SectionTitle>
        {manage ? (
          <ResultForm
            slug={ctx.slug}
            gameId={g.id}
            initial={{ status: g.status, scoreFor: g.score_for, scoreAgainst: g.score_against }}
            scoreWord={words.score}
            cards={words.cards}
            rows={called.map((c) => ({
              playerId: c.player_id,
              name: name.get(c.player_id) ?? "Jugador",
              starter: c.starter,
              minutes: c.minutes,
              goals: c.goals,
              assists: c.assists,
              yellow: c.yellow_cards,
              red: c.red_cards,
            }))}
          />
        ) : g.status === "played" && called.length > 0 ? (
          <ul className="border-t border-border">
            {called.map((c) => (
              <li key={c.player_id} className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-3">
                <span className="font-medium">{name.get(c.player_id) ?? "Jugador"}</span>
                <span className="text-sm text-muted-foreground">
                  {c.minutes !== null ? `${c.minutes} min · ` : ""}
                  {c.goals} {words.score.toLowerCase()} · {c.assists} asist.
                  {words.cards && (c.yellow_cards || c.red_cards) ? ` · ${c.yellow_cards} amarilla${c.yellow_cards === 1 ? "" : "s"}${c.red_cards ? " · roja" : ""}` : ""}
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
            <Button type="submit" variant="destructive" size="sm">
              Borrar partido
            </Button>
          </form>
        </section>
      ) : null}
    </div>
  );
}

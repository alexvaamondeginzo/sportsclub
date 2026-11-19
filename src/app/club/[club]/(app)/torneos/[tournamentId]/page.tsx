import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Trophy } from "lucide-react";
import { z } from "zod";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { addEntryForm } from "@/modules/tournaments/family";
import { clearResult, deleteTournament, setTournamentStatus, withdrawEntry } from "@/modules/tournaments/actions";
import { requireTournaments } from "@/modules/tournaments/access";
import { FORMAT_LABELS, PLAY_LABELS, STATUS_LABELS, type Format, type TournamentStatus } from "@/modules/tournaments/catalog";
import { DrawButton, EntryEdit, EntryForm, ResultForm, TournamentForm } from "@/modules/tournaments/components/tournament-forms";
import { americanoStandings, groupStageDone, roundName, scoreText, standings, type PlayedMatch } from "@/modules/tournaments/draw";
import { getCatalogs } from "@/modules/players/queries";
import { formatEuros } from "@/modules/treasury/money";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Torneo" };

export default function TournamentPage(props: PageProps<"/club/[club]/torneos/[tournamentId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Tournament params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

type Match = {
  id: string;
  stage: "knockout" | "group" | "league" | "americano";
  round: number;
  position: number;
  group_no: number | null;
  entry_a: string | null;
  entry_b: string | null;
  players_a: string[] | null;
  players_b: string[] | null;
  sets: Array<[number, number]> | null;
  winner: "a" | "b" | null;
  status: "pending" | "played" | "walkover" | "bye";
};

async function Tournament({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/torneos/[tournamentId]">["params"];
  searchParams: PageProps<"/club/[club]/torneos/[tournamentId]">["searchParams"];
}) {
  const { club, tournamentId } = await params;
  const sp = await searchParams;
  if (!z.uuid().safeParse(tournamentId).success) notFound();
  const { ctx, manage, results } = await requireTournaments(club);
  const supabase = await createClient();
  const { data: t } = await supabase.from("tournaments").select("*").eq("id", tournamentId).eq("club_id", ctx.clubId).maybeSingle();
  if (!t) notFound();

  const [{ data: entries }, { data: matchRows }, { data: players }, catalogs] = await Promise.all([
    supabase.rpc("tournament_entry_list", { p_tournament: t.id }),
    supabase.from("tournament_matches").select("id, stage, round, position, group_no, entry_a, entry_b, players_a, players_b, sets, winner, status").eq("tournament_id", t.id).order("round").order("position"),
    supabase.rpc("club_player_list", { p_club: ctx.clubId }),
    manage ? getCatalogs(ctx.clubId) : Promise.resolve(null),
  ]);
  const matches = (matchRows ?? []) as unknown as Match[];
  const list = entries ?? [];
  const status = t.status as TournamentStatus;
  const drawn = matches.length > 0;
  const doubles = t.play === "doubles";
  const americano = t.format === "americano";
  const playing = status === "in_progress";

  const entryName = new Map(list.map((e) => [e.id, e.partner_name ? `${e.player_name} / ${e.partner_name}` : e.partner_id ? e.player_name : doubles ? `${e.player_name} / —` : e.player_name]));
  const playerName = new Map(list.map((e) => [e.player_id, e.player_name]));
  const side = (m: Match, s: "a" | "b") =>
    m.stage === "americano"
      ? ((s === "a" ? m.players_a : m.players_b) ?? []).map((p) => playerName.get(p) ?? "—").join(" / ")
      : (s === "a" ? m.entry_a : m.entry_b)
        ? (entryName.get((s === "a" ? m.entry_a : m.entry_b)!) ?? "—")
        : m.status === "bye"
          ? "Exento"
          : "Por decidir";

  const activePlayers = (players ?? []).filter((p) => p.status === "active");
  const entered = new Set(list.flatMap((e) => [e.player_id, e.partner_id]).filter(Boolean));
  const pickable = activePlayers
    .filter((p) => !entered.has(p.id))
    .map((p) => ({ value: p.id, label: `${p.last_name}, ${p.first_name}` }))
    .sort((a, b) => a.label.localeCompare(b.label, "es"));
  const partnerOptions = activePlayers.map((p) => ({ value: p.id, label: `${p.last_name}, ${p.first_name}` })).sort((a, b) => a.label.localeCompare(b.label, "es"));
  const today = localDate(new Date(), ctx.timezone);
  const registrationOpen = status === "registration" && (!t.registration_closes_at || new Date(t.registration_closes_at) > new Date());
  // Families: their own players (RLS returns only those) who are not entered yet.
  const family = !manage && (ctx.roles.includes("guardian") || ctx.roles.includes("player"));
  const mineToEnter = family && t.families_can_enter && registrationOpen ? activePlayers.filter((p) => !entered.has(p.id)) : [];
  const d = (iso: string) => formatDate(`${iso}T12:00:00Z`, ctx.timezone);
  const hidden = { slug: ctx.slug, tournamentId: t.id };
  const statusButton = (to: TournamentStatus, label: string, variant: "default" | "outline" | "ghost" = "outline") => (
    <form action={setTournamentStatus}>
      <input type="hidden" name="slug" value={hidden.slug} />
      <input type="hidden" name="tournamentId" value={hidden.tournamentId} />
      <input type="hidden" name="status" value={to} />
      <Button type="submit" variant={variant}>
        {label}
      </Button>
    </form>
  );

  const ko = matches.filter((m) => m.stage === "knockout");
  const koRounds = ko.length ? Math.max(...ko.map((m) => m.round)) : 0;
  const final = ko.find((m) => m.round === koRounds);
  const champion = final?.winner ? side(final, final.winner) : null;
  const groupNos = [...new Set(matches.filter((m) => m.stage === "group").map((m) => m.group_no ?? 1))].sort((a, b) => a - b);

  const matchRow = (m: Match) => {
    const ready = m.stage === "americano" || (m.entry_a && m.entry_b);
    const done = m.status === "played" || m.status === "walkover";
    const a = side(m, "a");
    const b = side(m, "b");
    return (
      <li key={m.id} className="grid gap-2 border-b border-border py-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div className="min-w-0">
            <p className={cn("truncate", m.winner === "a" ? "font-semibold text-foreground" : done ? "text-muted-foreground" : "")}>{a}</p>
            <p className={cn("truncate", m.winner === "b" ? "font-semibold text-foreground" : done ? "text-muted-foreground" : "")}>{b}</p>
          </div>
          <div className="text-right">
            {m.status === "bye" ? (
              <span className="text-sm text-muted-foreground">Pasa directo</span>
            ) : m.status === "walkover" ? (
              <span className="text-sm">W.O.</span>
            ) : done ? (
              <span className="figure text-xl">{scoreText(m.sets)}</span>
            ) : (
              <span className="text-sm text-muted-foreground">Pendiente</span>
            )}
          </div>
        </div>
        {results && playing && ready && m.status !== "bye" ? (
          <div className="flex flex-wrap items-center gap-2">
            <ResultForm slug={ctx.slug} tournamentId={t.id} matchId={m.id} americano={m.stage === "americano"} current={done && m.sets ? scoreText(m.sets) : ""} sideA={a} sideB={b} />
            {done ? (
              <form action={clearResult}>
                <input type="hidden" name="slug" value={hidden.slug} />
                <input type="hidden" name="tournamentId" value={hidden.tournamentId} />
                <input type="hidden" name="matchId" value={m.id} />
                <Button type="submit" variant="ghost" size="sm">
                  Borrar resultado
                </Button>
              </form>
            ) : null}
          </div>
        ) : null}
      </li>
    );
  };

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/torneos`}>Torneos</BackLink>
        <PageHeader
          title={t.name}
          description={[
            FORMAT_LABELS[t.format as Format],
            PLAY_LABELS[t.play],
            t.starts_on ? (t.ends_on && t.ends_on !== t.starts_on ? `${d(t.starts_on)} – ${d(t.ends_on)}` : d(t.starts_on)) : null,
            t.entry_fee_cents > 0 ? `Inscripción ${formatEuros(t.entry_fee_cents)} por jugador` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          <span className={cn("display text-xl", status === "registration" || status === "in_progress" ? "text-foreground" : "text-muted-foreground")}>{STATUS_LABELS[status]}</span>
        </PageHeader>
      </div>

      {sp.creado === "1" ? (
        <p role="status" className="panel p-5 text-lg">
          Torneo creado como borrador. Inscribe jugadores y abre las inscripciones cuando quieras.
        </p>
      ) : null}

      {sp.sorteo === "1" || sp.sorteo === "final" ? (
        <p role="status" className="panel p-5 text-lg">
          {sp.sorteo === "final" ? "Cuadro final sorteado." : "Sorteo hecho. ¡A jugar!"}
        </p>
      ) : null}
      {sp.apuntado === "1" ? (
        <p role="status" className="panel p-5 text-lg">
          Inscripción hecha.
        </p>
      ) : null}
      {typeof sp.error === "string" ? (
        <p role="alert" className="panel p-5 text-lg text-destructive">
          {sp.error.slice(0, 200)}
        </p>
      ) : null}

      {champion ? (
        <p className="panel flex items-center gap-4 p-6">
          <Trophy className="size-8 shrink-0" aria-hidden strokeWidth={1.25} />
          <span>
            <span className="block text-sm text-muted-foreground">Campeón</span>
            <span className="display text-3xl">{champion}</span>
          </span>
        </p>
      ) : null}

      {manage ? (
        <section aria-labelledby="t-manage" className="grid gap-6">
          <SectionTitle id="t-manage">Gestión</SectionTitle>
          <div className="flex flex-wrap gap-3">
            {status === "draft" ? statusButton("registration", "Abrir inscripciones", "default") : null}
            {status === "registration" ? <DrawButton slug={ctx.slug} tournamentId={t.id} label="Cerrar inscripciones y sortear" /> : null}
            {status === "draft" ? <DrawButton slug={ctx.slug} tournamentId={t.id} label="Sortear ya" /> : null}
            {status === "registration" ? statusButton("draft", "Volver a borrador", "ghost") : null}
            {playing && t.format === "groups_knockout" && !ko.length && groupStageDone(matches) ? (
              <DrawButton slug={ctx.slug} tournamentId={t.id} label="Sortear el cuadro final" />
            ) : null}
            {playing ? statusButton("finished", "Dar por terminado") : null}
            {status === "finished" ? statusButton("in_progress", "Reabrir", "ghost") : null}
            {status !== "finished" && status !== "cancelled" ? statusButton("cancelled", "Cancelar torneo", "ghost") : null}
            {status === "cancelled" && !drawn ? statusButton("draft", "Recuperar como borrador", "ghost") : null}
            {status === "draft" || (status === "cancelled" && !drawn) ? (
              <form action={deleteTournament}>
                <input type="hidden" name="slug" value={hidden.slug} />
                <input type="hidden" name="tournamentId" value={hidden.tournamentId} />
                <Button type="submit" variant="ghost">
                  Borrar
                </Button>
              </form>
            ) : null}
          </div>
          {(status === "draft" || status === "registration") && catalogs ? (
            <details>
              <summary className="display cursor-pointer text-xl text-muted-foreground hover:text-foreground">Editar datos del torneo</summary>
              <div className="mt-8">
                <TournamentForm
                  slug={ctx.slug}
                  categories={catalogs.categories.map((c) => ({ value: c.id, label: c.name }))}
                  initial={{
                    ...t,
                    format: t.format as Format,
                    closes_on: t.registration_closes_at ? localDate(t.registration_closes_at, ctx.timezone) : null,
                  }}
                />
              </div>
            </details>
          ) : null}
        </section>
      ) : null}

      {t.description ? <p className="max-w-3xl text-lg whitespace-pre-line text-foreground/85">{t.description}</p> : null}

      <section aria-labelledby="t-entries" className="grid gap-6">
        <SectionTitle id="t-entries">
          {doubles ? "Parejas" : "Inscritos"} <span className="ml-3 text-muted-foreground">{list.length}</span>
          {t.max_entries ? <span className="text-muted-foreground">/{t.max_entries}</span> : null}
        </SectionTitle>
        {status === "registration" && t.registration_closes_at ? (
          <p className="text-muted-foreground">Inscripciones hasta el {d(localDate(t.registration_closes_at, ctx.timezone))}.</p>
        ) : null}
        {list.length === 0 ? (
          <p className="text-muted-foreground">Todavía no hay nadie inscrito.</p>
        ) : (
          <ul className="grid border-t border-border sm:grid-cols-2 sm:gap-x-10">
            {list.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{entryName.get(e.id)}</span>
                  {e.note ? <span className="block truncate text-xs text-muted-foreground">{e.note}</span> : null}
                </span>
                {e.seed ? <span className="text-sm text-muted-foreground">Cabeza {e.seed}</span> : null}
                {manage && !drawn && (status === "draft" || status === "registration") ? (
                  <EntryEdit slug={ctx.slug} tournamentId={t.id} entryId={e.id} partnerId={e.partner_id} seed={e.seed} players={partnerOptions} doubles={doubles} />
                ) : null}
                {!drawn && (manage || (e.mine && status === "registration")) ? (
                  <form action={withdrawEntry}>
                    <input type="hidden" name="slug" value={hidden.slug} />
                    <input type="hidden" name="tournamentId" value={hidden.tournamentId} />
                    <input type="hidden" name="entryId" value={e.id} />
                    <Button type="submit" variant="ghost" size="sm" aria-label={`Quitar a ${entryName.get(e.id)}`}>
                      Quitar
                    </Button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {manage && !drawn && (status === "draft" || status === "registration") ? (
          <div className="panel p-6 sm:p-8">
            <EntryForm slug={ctx.slug} tournamentId={t.id} players={pickable} doubles={doubles} />
          </div>
        ) : null}
        {mineToEnter.length > 0 ? (
          <div className="flex flex-wrap gap-3">
            {mineToEnter.map((p) => addEntryForm(ctx, t.id, p.id, p.first_name))}
            {doubles ? <p className="w-full text-sm text-muted-foreground">Es por parejas: el club completará la pareja.</p> : null}
            {t.entry_fee_cents > 0 ? <p className="w-full text-sm text-muted-foreground">La inscripción ({formatEuros(t.entry_fee_cents)}) aparecerá en Pagos.</p> : null}
          </div>
        ) : null}
      </section>

      {drawn ? (
        <section aria-labelledby="t-draw" className="grid gap-10">
          <SectionTitle id="t-draw">{americano ? "Rondas y clasificación" : t.format === "knockout" ? "Cuadro" : "Partidos y clasificación"}</SectionTitle>

          {americano ? <AmericanoTable ctx={ctx} players={list.map((e) => e.player_id)} names={playerName} matches={matches} /> : null}

          {t.format === "league" ? (
            <StandingsTable title="Clasificación" names={entryName} ids={list.map((e) => e.id)} matches={matches.filter((m) => m.stage === "league")} points={{ win: t.points_win, loss: t.points_loss }} />
          ) : null}

          {groupNos.map((g) => {
            const gm = matches.filter((m) => m.stage === "group" && (m.group_no ?? 1) === g);
            const ids = [...new Set(gm.flatMap((m) => [m.entry_a, m.entry_b]).filter((x): x is string => !!x))];
            return (
              <div key={g} className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-10">
                <StandingsTable
                  title={`Grupo ${String.fromCharCode(64 + g)}`}
                  names={entryName}
                  ids={ids}
                  matches={gm}
                  points={{ win: t.points_win, loss: t.points_loss }}
                  qualify={t.qualifiers_per_group ?? 0}
                />
                <ul className="self-start border-t border-border">{gm.map(matchRow)}</ul>
              </div>
            );
          })}

          {ko.length > 0 ? (
            <div className="relative overflow-x-auto">
              <div className="grid min-w-max auto-cols-[minmax(15rem,1fr)] grid-flow-col gap-8">
                {Array.from({ length: koRounds }, (_, i) => i + 1).map((r) => (
                  <div key={r} className="grid content-start gap-3">
                    <h3 className="display text-xl text-muted-foreground">{roundName(r, koRounds)}</h3>
                    <ul className="grid content-around gap-4 border-t border-border" style={{ minHeight: `${ko.filter((m) => m.round === 1).length * 5.5}rem` }}>
                      {ko.filter((m) => m.round === r).map(matchRow)}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {(t.format === "league" || americano) && (
            <div className="grid gap-8 md:grid-cols-2">
              {[...new Set(matches.map((m) => m.round))].map((r) => (
                <div key={r} className="grid content-start gap-2">
                  <h3 className="display text-xl text-muted-foreground">Ronda {r}</h3>
                  <ul className="border-t border-border">{matches.filter((m) => m.round === r).map(matchRow)}</ul>
                </div>
              ))}
            </div>
          )}
          {playing && !results ? <p className="text-sm text-muted-foreground">Los resultados los apuntan el club y los entrenadores.</p> : null}
          {status === "finished" ? <p className="text-sm text-muted-foreground">Torneo terminado el {d(today)}.</p> : null}
        </section>
      ) : null}
    </div>
  );
}

function StandingsTable({
  title,
  names,
  ids,
  matches,
  points,
  qualify = 0,
}: {
  title: string;
  names: Map<string, string | undefined>;
  ids: string[];
  matches: Match[];
  points: { win: number; loss: number };
  qualify?: number;
}) {
  const rows = standings(ids, matches as unknown as PlayedMatch[], points);
  return (
    <div className="relative grid content-start gap-3 overflow-x-auto">
      <h3 className="display text-2xl">{title}</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8">#</TableHead>
            <TableHead>Participante</TableHead>
            <TableHead className="text-right">PJ</TableHead>
            <TableHead className="text-right">G</TableHead>
            <TableHead className="text-right">P</TableHead>
            <TableHead className="text-right">Sets</TableHead>
            <TableHead className="text-right">Juegos</TableHead>
            <TableHead className="text-right">Pts</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={r.id} className={cn(qualify > 0 && i < qualify && "bg-muted/60")}>
              <TableCell>{i + 1}</TableCell>
              <TableCell className="max-w-56 truncate">{names.get(r.id) ?? "—"}</TableCell>
              <TableCell className="text-right tabular-nums">{r.played}</TableCell>
              <TableCell className="text-right tabular-nums">{r.won}</TableCell>
              <TableCell className="text-right tabular-nums">{r.lost}</TableCell>
              <TableCell className="text-right tabular-nums">
                {r.setsFor}-{r.setsAgainst}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {r.gamesFor}-{r.gamesAgainst}
              </TableCell>
              <TableCell className="figure text-right text-xl">{r.points}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {qualify > 0 ? <p className="text-xs text-muted-foreground">Sombreados: pasan al cuadro final.</p> : null}
    </div>
  );
}

function AmericanoTable({ players, names, matches }: { ctx: TenantContext; players: string[]; names: Map<string, string>; matches: Match[] }) {
  const rows = americanoStandings(players, matches as unknown as PlayedMatch[]);
  return (
    <div className="relative grid content-start gap-3 overflow-x-auto">
      <h3 className="display text-2xl">Clasificación</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8">#</TableHead>
            <TableHead>Jugador</TableHead>
            <TableHead className="text-right">Partidos</TableHead>
            <TableHead className="text-right">Ganados</TableHead>
            <TableHead className="text-right">Juegos a favor</TableHead>
            <TableHead className="text-right">En contra</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={r.id}>
              <TableCell>{i + 1}</TableCell>
              <TableCell>{names.get(r.id) ?? "—"}</TableCell>
              <TableCell className="text-right tabular-nums">{r.played}</TableCell>
              <TableCell className="text-right tabular-nums">{r.won}</TableCell>
              <TableCell className="figure text-right text-xl">{r.gamesFor}</TableCell>
              <TableCell className="text-right tabular-nums">{r.gamesAgainst}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

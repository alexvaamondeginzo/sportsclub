import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { X } from "lucide-react";
import { BackLink, SectionTitle } from "@/components/layout/page-header";
import { PendingButton } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDateTime } from "@/lib/dates";
import { deleteLiveEvent, startLive } from "@/modules/coach/actions";
import { AutoRefresh } from "@/modules/coach/components/auto-refresh";
import { FinishLiveForm, LiveConsole } from "@/modules/coach/components/live-console";
import { hasLiveCards, liveMinute, liveScore, scoreButtons } from "@/modules/coach/live";
import { requireCompetitions } from "@/modules/competitions/access";
import { fullName } from "@/modules/competitions/catalog";
import { sheetKind } from "@/modules/competitions/sport-rules";

export const metadata: Metadata = { title: "En directo" };

export default function LivePage(props: PageProps<"/club/[club]/competicion/partido/[gameId]/directo">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Live params={props.params} />
    </Suspense>
  );
}

const KIND_TEXT: Record<string, string> = { yellow: "Amarilla", red: "Roja", sub: "Cambio", note: "Nota" };

async function Live({ params }: { params: PageProps<"/club/[club]/competicion/partido/[gameId]/directo">["params"] }) {
  const { club, gameId } = await params;
  const { ctx, manage, team } = await requireCompetitions(club);
  if (!team || !/^[0-9a-f-]{36}$/i.test(gameId)) notFound();
  const supabase = await createClient();
  const { data: g } = await supabase.from("games").select("*").eq("id", gameId).eq("club_id", ctx.clubId).maybeSingle();
  if (!g) notFound();
  const kind = sheetKind(ctx.sport);
  const buttons = scoreButtons(kind);
  const label = (points: number) => buttons.find((b) => b.points === points)?.label ?? `${points} puntos`;
  const [{ data: events }, { data: called }] = await Promise.all([
    supabase.rpc("game_live", { p_game: g.id }),
    manage ? supabase.from("game_players").select("player_id, players!inner(first_name, last_name)").eq("game_id", g.id) : Promise.resolve({ data: [] }),
  ]);
  const feed = events ?? [];
  const live = !!g.live_started_at && !g.live_ended_at;
  const score = liveScore(feed);
  const us = ctx.branding.displayName;
  const [home, away, h, a] = g.is_home ? [us, g.opponent, score.for, score.against] : [g.opponent, us, score.against, score.for];
  const now = new Date().getTime();

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      {live ? <AutoRefresh seconds={manage ? 30 : 10} /> : null}
      <BackLink href={`/club/${ctx.slug}/competicion/partido/${g.id}`}>Ficha del partido</BackLink>

      <section aria-labelledby="t-score" className="grid justify-items-center gap-3 text-center">
        <h1 id="t-score" className="sr-only">
          {home} contra {away}, en directo
        </h1>
        {live ? (
          <span className="flex items-center gap-2 rounded-full bg-destructive px-4 py-1 text-sm font-semibold text-white">
            <span className="size-2 animate-pulse rounded-full bg-white motion-reduce:animate-none" aria-hidden />
            En directo · minuto {liveMinute(g.live_started_at, now)}
          </span>
        ) : g.live_ended_at ? (
          <span className="text-sm font-semibold text-muted-foreground uppercase">Final</span>
        ) : (
          <span className="text-sm text-muted-foreground">{formatDateTime(g.starts_at, ctx.timezone)} · aún no ha empezado</span>
        )}
        <div className="grid w-full max-w-3xl grid-cols-[1fr_auto_1fr] items-center gap-4">
          <span className="display text-right text-2xl sm:text-3xl">{home}</span>
          <span className="figure text-7xl tabular-nums sm:text-8xl" aria-live="polite">
            {h}–{a}
          </span>
          <span className="display text-left text-2xl sm:text-3xl">{away}</span>
        </div>
        {kind === "volleyball" ? <p className="text-sm text-muted-foreground">Puntos apuntados en directo; el resultado por sets va en la ficha.</p> : null}
      </section>

      {manage && !g.live_started_at && g.status !== "cancelled" ? (
        <form action={startLive} className="grid justify-items-center gap-3">
          <input type="hidden" name="slug" value={ctx.slug} />
          <input type="hidden" name="gameId" value={g.id} />
          <p className="max-w-xl text-center text-muted-foreground">
            Al empezar, todo el club puede seguir el marcador y lo que vayas apuntando. Haz antes la convocatoria para poder elegir a los jugadores.
          </p>
          <Button type="submit" size="lg">
            Empezar el directo
          </Button>
        </form>
      ) : null}

      {manage && live ? (
        <section aria-labelledby="t-console" className="grid gap-6">
          <SectionTitle id="t-console">Apuntar</SectionTitle>
          <LiveConsole
            slug={ctx.slug}
            gameId={g.id}
            startedAt={g.live_started_at!}
            scoreButtons={buttons}
            cards={hasLiveCards(kind)}
            players={(called ?? []).map((c) => ({ value: c.player_id, label: fullName(c.players) })).sort((x, y) => x.label.localeCompare(y.label))}
          />
        </section>
      ) : null}

      <section aria-labelledby="t-feed" className="grid gap-4">
        <SectionTitle id="t-feed">Minuto a minuto</SectionTitle>
        {feed.length === 0 ? <p className="text-muted-foreground">{live ? "Todavía no ha pasado nada." : "No se apuntó nada en directo."}</p> : null}
        <ol className="border-t border-border">
          {[...feed].reverse().map((e) => (
            <li key={e.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-3">
              <span className="figure text-xl tabular-nums text-muted-foreground">{e.minute}′</span>
              <span className="min-w-0">
                {e.kind === "score" ? (
                  <span className={e.side === "for" ? "font-semibold text-primary" : "font-semibold"}>
                    {label(e.points ?? 1)}
                    {e.side === "for" ? ` · ${e.player ?? us}` : ` · ${g.opponent}`}
                  </span>
                ) : e.kind === "sub" ? (
                  <span>
                    Cambio: entra {e.player}, sale {e.player_out}
                  </span>
                ) : (
                  <span className={e.kind === "red" ? "text-destructive" : undefined}>
                    {KIND_TEXT[e.kind]}
                    {e.player ? ` · ${e.player}` : ""}
                  </span>
                )}
                {e.note ? <span className="block text-sm text-muted-foreground">{e.note}</span> : null}
              </span>
              {manage && live ? (
                <form action={deleteLiveEvent}>
                  <input type="hidden" name="slug" value={ctx.slug} />
                  <input type="hidden" name="gameId" value={g.id} />
                  <input type="hidden" name="eventId" value={e.id} />
                  <PendingButton aria-label="Borrar esta línea" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                    <X className="size-4" aria-hidden />
                  </PendingButton>
                </form>
              ) : (
                <span />
              )}
            </li>
          ))}
        </ol>
      </section>

      {manage && live ? (
        <section aria-labelledby="t-finish" className="grid gap-4">
          <SectionTitle id="t-finish">Final del partido</SectionTitle>
          <FinishLiveForm slug={ctx.slug} gameId={g.id} volleyball={kind === "volleyball"} />
        </section>
      ) : null}
    </div>
  );
}

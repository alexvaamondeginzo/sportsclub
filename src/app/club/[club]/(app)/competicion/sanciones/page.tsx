import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, HowItWorks, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { can } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { requireCompetitions } from "@/modules/competitions/access";
import { fullName } from "@/modules/competitions/catalog";
import { YellowCycleForm } from "@/modules/competitions/components/sport-forms";
import { hasSuspensions, sheetKind } from "@/modules/competitions/sport-rules";
import { cardSummary, SANCTION_LABELS } from "@/modules/competitions/suspensions";

export const metadata: Metadata = { title: "Tarjetas y sanciones" };

export default function SanctionsPage(props: PageProps<"/club/[club]/competicion/sanciones">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Sanctions params={props.params} />
    </Suspense>
  );
}

async function Sanctions({ params }: { params: PageProps<"/club/[club]/competicion/sanciones">["params"] }) {
  const { club } = await params;
  const { ctx } = await requireCompetitions(club);
  if (!hasSuspensions(sheetKind(ctx.sport))) notFound();
  const supabase = await createClient();
  const [{ data: games }, { data: cards }, { data: clubRow }, { data: players }, { data: groups }] = await Promise.all([
    supabase.from("games").select("id, opponent, starts_at, competition, group_id, status").eq("club_id", ctx.clubId),
    supabase.from("game_players").select("player_id, game_id, yellow_cards, red_cards").eq("club_id", ctx.clubId).or("yellow_cards.gt.0,red_cards.gt.0"),
    supabase.from("clubs").select("yellow_card_cycle").eq("id", ctx.clubId).single(),
    supabase.from("players").select("id, first_name, last_name").eq("club_id", ctx.clubId),
    supabase.from("groups").select("id, name").eq("club_id", ctx.clubId),
  ]);
  const cycle = clubRow?.yellow_card_cycle ?? 5;
  const summary = cardSummary(
    (cards ?? []).map((c) => ({ playerId: c.player_id, gameId: c.game_id, yellow: c.yellow_cards, red: c.red_cards })),
    (games ?? []).map((g) => ({ id: g.id, startsAt: g.starts_at, competition: g.competition, groupId: g.group_id, status: g.status })),
    cycle,
  );
  const name = new Map((players ?? []).map((p) => [p.id, fullName(p)]));
  const groupName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const game = new Map((games ?? []).map((g) => [g.id, g]));
  const pending = summary.filter((s) => s.pending > 0);
  const d = (iso: string) => formatDate(iso, ctx.timezone);
  const where = (s: (typeof summary)[number]) => [s.competition ?? "Sin competición", s.groupId ? groupName.get(s.groupId) : null].filter(Boolean).join(", ");

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/competicion`}>Partidos</BackLink>
      <PageHeader
        title="Tarjetas y sanciones"
      />

      {can(ctx, "club.manage") ? (
        <section aria-labelledby="t-cycle" className="grid gap-4">
          <SectionTitle id="t-cycle">Ciclo de amarillas</SectionTitle>
          <YellowCycleForm slug={ctx.slug} cycle={cycle} />
        </section>
      ) : null}

      <section aria-labelledby="t-pending" className="grid gap-4">
        <SectionTitle id="t-pending">Sancionados ahora</SectionTitle>
        {pending.length === 0 ? (
          <p className="text-muted-foreground">Nadie tiene partidos de sanción por cumplir.</p>
        ) : (
          <ul className="border-t border-border">
            {pending.map((s) => (
              <li key={`${s.playerId}-${s.competition}-${s.groupId}`} className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-4">
                <span>
                  <span className="block font-medium">{name.get(s.playerId) ?? "Jugador"}</span>
                  <span className="block text-sm text-muted-foreground">{where(s)}</span>
                </span>
                <span className="text-right">
                  <span className="display block text-xl text-destructive">
                    {s.pending} {s.pending === 1 ? "partido" : "partidos"} por cumplir
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {s.sanctions
                      .filter((x) => !x.servedIn)
                      .map((x) => `${SANCTION_LABELS[x.reason]} (${d(x.startsAt)})`)
                      .join(", ")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="t-cards" className="grid gap-4">
        <SectionTitle id="t-cards">Amarillas acumuladas</SectionTitle>
        {summary.length === 0 ? (
          <p className="text-muted-foreground">Todavía no hay tarjetas apuntadas.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-border text-sm text-muted-foreground uppercase">
                  <th className="py-2 pr-4 font-semibold">Jugador</th>
                  <th className="px-2 py-2 font-semibold">Competición</th>
                  <th className="px-2 py-2 text-center font-semibold">Amarillas</th>
                  <th className="px-2 py-2 text-center font-semibold">Para la sanción</th>
                  <th className="px-2 py-2 font-semibold">Sanciones cumplidas</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((s) => (
                  <tr key={`${s.playerId}-${s.competition}-${s.groupId}`} className="border-b border-border">
                    <th scope="row" className="py-3 pr-4 font-medium">
                      {name.get(s.playerId) ?? "Jugador"}
                    </th>
                    <td className="px-2 py-3 text-sm text-muted-foreground">{where(s)}</td>
                    <td className="px-2 py-3 text-center tabular-nums">{s.yellows}</td>
                    <td className={s.untilNext === 1 ? "px-2 py-3 text-center font-semibold text-destructive tabular-nums" : "px-2 py-3 text-center tabular-nums"}>
                      {s.untilNext === 1 ? "A una" : `Faltan ${s.untilNext}`}
                    </td>
                    <td className="px-2 py-3 text-sm text-muted-foreground">
                      {s.sanctions
                        .filter((x) => x.servedIn)
                        .map((x) => `${SANCTION_LABELS[x.reason]} → ante ${game.get(x.servedIn!)?.opponent ?? "rival"}`)
                        .join(", ") || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <HowItWorks>
        <p>{`Se calculan solas con las fichas de los partidos: un partido por cada ${cycle} amarillas en la misma competición, por doble amarilla y por roja directa. Es una ayuda: manda siempre el acta y lo que diga la federación.`}</p>
      </HowItWorks>
    </div>
  );
}

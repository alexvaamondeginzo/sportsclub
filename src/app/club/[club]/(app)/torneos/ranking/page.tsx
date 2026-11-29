import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { cn } from "@/lib/utils";
import { requireTournaments } from "@/modules/tournaments/access";
import { pairRanking, playerRanking, START_RATING, type RankMatch } from "@/modules/tournaments/ranking";

export const metadata: Metadata = { title: "Ranking" };

const MODES = [
  { key: "individual", label: "Individual" },
  { key: "dobles", label: "Dobles (por jugador)" },
  { key: "parejas", label: "Parejas" },
] as const;
type Mode = (typeof MODES)[number]["key"];

export default function RankingPage(props: PageProps<"/club/[club]/torneos/ranking">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Ranking params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Ranking({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/torneos/ranking">["params"];
  searchParams: PageProps<"/club/[club]/torneos/ranking">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const { ctx } = await requireTournaments(club);
  const mode: Mode = MODES.some((m) => m.key === sp.modo) ? (sp.modo as Mode) : "individual";
  const supabase = await createClient();
  const { data } = await supabase.rpc("racket_ranking_matches", { p_club: ctx.clubId });
  const matches = (data ?? []) as RankMatch[];
  const rows = mode === "parejas" ? pairRanking(matches) : playerRanking(matches, mode === "dobles" ? "doubles" : "singles");

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-10">
      <BackLink href={`/club/${ctx.slug}/torneos`}>Torneos</BackLink>
      <PageHeader
        title="Ranking"
        description={`Se calcula solo con los partidos jugados en los torneos del club. Todos empiezan con ${START_RATING} puntos; ganar a alguien mejor clasificado da más puntos que ganar a alguien peor.`}
      />
      <nav aria-label="Tipo de ranking" className="flex flex-wrap gap-2">
        {MODES.map((m) => (
          <Link
            key={m.key}
            href={`/club/${ctx.slug}/torneos/ranking?modo=${m.key}`}
            aria-current={m.key === mode ? "page" : undefined}
            className={cn(
              "rounded-full border border-border px-4 py-2 text-sm font-medium",
              m.key === mode ? "bg-foreground text-background" : "hover:bg-muted",
            )}
          >
            {m.label}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">Todavía no hay partidos jugados para este ranking.</p>
      ) : (
        <ol className="border-t border-border">
          {rows.map((r, i) => (
            <li key={r.key} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-4">
              <span className="figure text-2xl text-muted-foreground">{i + 1}º</span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{r.name}</span>
                <span className="block text-sm text-muted-foreground">
                  {r.played} {r.played === 1 ? "partido" : "partidos"} · {r.won} G · {r.lost} P
                </span>
              </span>
              <span className="figure text-3xl tabular-nums">{r.rating}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

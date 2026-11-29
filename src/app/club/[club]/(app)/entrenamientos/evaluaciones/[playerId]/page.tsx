import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { requireCoach } from "@/modules/coach/access";
import { criteriaFor, TERM_LABELS, termOf } from "@/modules/coach/catalog";
import { EvaluationForm } from "@/modules/coach/components/evaluation-form";
import { EvaluationHistory } from "@/modules/coach/components/evaluation-history";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Evaluación" };

export default function EvaluationPage(props: PageProps<"/club/[club]/entrenamientos/evaluaciones/[playerId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Evaluation params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Evaluation({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/entrenamientos/evaluaciones/[playerId]">["params"];
  searchParams: PageProps<"/club/[club]/entrenamientos/evaluaciones/[playerId]">["searchParams"];
}) {
  const { club, playerId } = await params;
  const sp = await searchParams;
  if (!z.uuid().safeParse(playerId).success) notFound();
  const { ctx, manage } = await requireCoach(club);
  const term = ["1", "2", "3"].includes(String(sp.trimestre)) ? Number(sp.trimestre) : termOf(localDate(new Date(), ctx.timezone));
  const supabase = await createClient();
  const [{ data: player }, { data: season }] = await Promise.all([
    supabase.from("players").select("id, first_name, last_name").eq("id", playerId).eq("club_id", ctx.clubId).maybeSingle(),
    supabase.from("seasons").select("id, name").eq("club_id", ctx.clubId).eq("is_current", true).maybeSingle(),
  ]);
  if (!player || !season) notFound();
  const { data: history } = await supabase
    .from("player_evaluations")
    .select("season_id, term, scores, comment, status, seasons!inner(name, starts_on)")
    .eq("player_id", player.id)
    .order("term");
  const current = (history ?? []).find((h) => h.season_id === season.id && h.term === term) ?? null;
  const criteria = criteriaFor(ctx.sport);
  const name = `${player.first_name} ${player.last_name ?? ""}`.trim();

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      <BackLink href={`/club/${ctx.slug}/entrenamientos/evaluaciones?trimestre=${term}`}>Evaluaciones</BackLink>
      <PageHeader
        title={name}
        description={`${TERM_LABELS[term]} · temporada ${season.name}${current ? (current.status === "published" ? " · publicada" : " · borrador") : ""}`}
      />
      {manage ? (
        <section aria-labelledby="t-form" className="grid gap-6">
          <SectionTitle id="t-form">Evaluación del trimestre</SectionTitle>
          <EvaluationForm
            key={`${season.id}-${term}`}
            slug={ctx.slug}
            playerId={player.id}
            seasonId={season.id}
            term={term}
            criteria={criteria}
            initial={current ? { scores: current.scores as Record<string, number>, comment: current.comment, status: current.status } : null}
          />
        </section>
      ) : null}
      <section aria-labelledby="t-history" className="grid gap-6">
        <SectionTitle id="t-history">Evolución</SectionTitle>
        <EvaluationHistory
          criteria={criteria}
          rows={(history ?? [])
            .sort((a, b) => a.seasons.starts_on.localeCompare(b.seasons.starts_on) || a.term - b.term)
            .map((h) => ({ label: `${h.seasons.name} · T${h.term}`, scores: h.scores as Record<string, number>, status: h.status }))}
        />
      </section>
    </div>
  );
}

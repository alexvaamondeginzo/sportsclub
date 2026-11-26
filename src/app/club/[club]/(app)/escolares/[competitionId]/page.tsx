import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireClubPermission } from "@/core/tenant/context";
import { competitionName } from "@/modules/institutions/catalog";
import { MatchList, StandingsTable, TeamList } from "@/modules/institutions/components/competition-board";
import { loadCompetition } from "@/modules/institutions/queries";

export const metadata: Metadata = { title: "Competición" };

export default function ClubCompetitionPage(props: PageProps<"/club/[club]/escolares/[competitionId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Competition params={props.params} />
    </Suspense>
  );
}

async function Competition({ params }: { params: PageProps<"/club/[club]/escolares/[competitionId]">["params"] }) {
  const { club, competitionId } = await params;
  const ctx = await requireClubPermission(club, "club.manage");
  const data = await loadCompetition(competitionId);
  if (!data) notFound();
  const own = new Set(data.teams.filter((t) => t.entrant_club === ctx.clubId).map((t) => t.id));
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <div className="grid gap-6">
        <BackLink href={`/club/${ctx.slug}/escolares`}>{data.edition.name}</BackLink>
        <PageHeader title={competitionName(data.competition)} />
      </div>
      <section aria-labelledby="t-table" className="grid gap-6">
        <SectionTitle id="t-table">Clasificación</SectionTitle>
        <StandingsTable data={data} highlight={(id) => own.has(id)} />
      </section>
      <section aria-labelledby="t-cal" className="grid gap-6">
        <SectionTitle id="t-cal">Calendario y resultados</SectionTitle>
        <MatchList data={data} />
      </section>
      <section aria-labelledby="t-teams" className="grid gap-6">
        <SectionTitle id="t-teams">Equipos</SectionTitle>
        <TeamList data={data} />
      </section>
    </div>
  );
}

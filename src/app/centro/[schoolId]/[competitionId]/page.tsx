import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSchool } from "@/modules/institutions/access";
import { competitionName } from "@/modules/institutions/catalog";
import { MatchList, StandingsTable, TeamList } from "@/modules/institutions/components/competition-board";
import { loadCompetition } from "@/modules/institutions/queries";

export const metadata: Metadata = { title: "Competición" };

export default function SchoolCompetitionPage(props: PageProps<"/centro/[schoolId]/[competitionId]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Competition params={props.params} />
    </Suspense>
  );
}

async function Competition({ params }: { params: PageProps<"/centro/[schoolId]/[competitionId]">["params"] }) {
  const { schoolId, competitionId } = await params;
  const ctx = await requireSchool(schoolId);
  const data = await loadCompetition(competitionId);
  if (!data || data.edition.institution_id !== ctx.institutionId) notFound();
  const own = new Set(data.teams.filter((t) => t.school_id === ctx.schoolId).map((t) => t.id));
  return (
    <>
      <div className="grid gap-6">
        <BackLink href={`/centro/${ctx.schoolId}`}>{data.edition.name}</BackLink>
        <PageHeader title={competitionName(data.competition)} description={ctx.institutionName} />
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
    </>
  );
}

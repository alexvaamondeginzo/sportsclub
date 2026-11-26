import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSchool } from "@/modules/institutions/access";
import { ParticipantGames } from "@/modules/institutions/components/participant-games";
import { CANARY_TZ } from "@/modules/institutions/time";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Juegos Escolares" };

export default function SchoolPage(props: PageProps<"/centro/[schoolId]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <School params={props.params} />
    </Suspense>
  );
}

async function School({ params }: { params: PageProps<"/centro/[schoolId]">["params"] }) {
  const { schoolId } = await params;
  const ctx = await requireSchool(schoolId);
  return (
    <>
      <PageHeader
        title={ctx.schoolName}
        description={`Juegos Escolares de ${ctx.institutionName}. Inscribe los equipos del centro y sigue el calendario y la clasificación.`}
      />
      <ParticipantGames
        entrant={`school:${ctx.schoolId}`}
        own={{ schoolId: ctx.schoolId }}
        institutionIds={[ctx.institutionId]}
        detailHref={(id) => `/centro/${ctx.schoolId}/${id}`}
        defaultTeamName={ctx.schoolName}
        today={localDate(new Date(), CANARY_TZ)}
      />
    </>
  );
}

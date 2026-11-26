import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { requireClubPermission } from "@/core/tenant/context";
import { ParticipantGames } from "@/modules/institutions/components/participant-games";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Juegos Escolares" };

export default function ClubGamesPage(props: PageProps<"/club/[club]/escolares">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Games params={props.params} />
    </Suspense>
  );
}

async function Games({ params }: { params: PageProps<"/club/[club]/escolares">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "club.manage");
  const supabase = await createClient();
  const { data: links } = await supabase.from("club_institution_links").select("institution_id").eq("club_id", ctx.clubId);
  const ids = (links ?? []).map((l) => l.institution_id);
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <PageHeader title="Juegos Escolares" description="Los Juegos Escolares de las instituciones con las que el club está vinculado. Inscribe equipos y sigue calendario y clasificación." />
      {ids.length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">
          Para participar, primero{" "}
          <Link href={`/club/${ctx.slug}/gestion/instituciones`} className="underline underline-offset-4">
            vincula el club con el Cabildo o tu ayuntamiento
          </Link>
          .
        </p>
      ) : (
        <ParticipantGames
          entrant={`club:${ctx.slug}`}
          own={{ clubId: ctx.clubId }}
          institutionIds={ids}
          detailHref={(id) => `/club/${ctx.slug}/escolares/${id}`}
          defaultTeamName={ctx.branding.displayName}
          today={localDate(new Date(), ctx.timezone)}
        />
      )}
    </div>
  );
}

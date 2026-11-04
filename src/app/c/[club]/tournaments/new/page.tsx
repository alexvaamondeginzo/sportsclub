import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getCatalogs } from "@/modules/players/queries";
import { requireTournaments } from "@/modules/tournaments/access";
import { TournamentForm } from "@/modules/tournaments/components/tournament-forms";

export const metadata: Metadata = { title: "Nuevo torneo" };

export default function NewTournamentPage(props: PageProps<"/c/[club]/tournaments/new">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <NewTournament params={props.params} />
    </Suspense>
  );
}

async function NewTournament({ params }: { params: PageProps<"/c/[club]/tournaments/new">["params"] }) {
  const { club } = await params;
  const { ctx, manage } = await requireTournaments(club);
  if (!manage) notFound();
  const catalogs = await getCatalogs(ctx.clubId);
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <div className="grid gap-10">
        <BackLink href={`/c/${ctx.slug}/tournaments`}>Torneos</BackLink>
        <PageHeader title="Nuevo torneo" description="Se crea como borrador: nadie lo ve hasta que abras las inscripciones." />
      </div>
      <TournamentForm slug={ctx.slug} categories={catalogs.categories.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }))} />
    </div>
  );
}

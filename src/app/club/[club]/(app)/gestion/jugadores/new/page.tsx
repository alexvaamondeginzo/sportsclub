import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireClubPermission } from "@/core/tenant/context";
import { notFound } from "next/navigation";
import { PlayerForm } from "@/modules/players/components/player-form";
import { getCatalogs } from "@/modules/players/queries";

export const metadata: Metadata = { title: "Nuevo jugador" };

export default function NewPlayerPage(props: PageProps<"/club/[club]/gestion/jugadores/new">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <NewPlayer params={props.params} />
    </Suspense>
  );
}

async function NewPlayer({ params }: { params: PageProps<"/club/[club]/gestion/jugadores/new">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "players.write");
  if (!ctx.modules.has("players")) notFound();
  const catalogs = await getCatalogs(ctx.clubId);
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/gestion/jugadores`}>Jugadores</BackLink>
      <PageHeader title="Nuevo jugador" description="Solo los datos necesarios para la actividad deportiva: sin datos de salud ni documentos de identidad." />
      <PlayerForm
        slug={ctx.slug}
        initial={{ firstName: "", lastName: "", birthDate: "", contactEmail: "", contactPhone: "", categoryId: "", levelId: "", joinedOn: "", sex: "", municipality: "", adapted: false }}
        categories={catalogs.categories}
        levels={catalogs.levels}
        submitLabel="Dar de alta"
      />
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { requireClubPermission } from "@/core/tenant/context";
import { ImportPlayers } from "@/modules/players/components/import-players";
import { getCatalogs } from "@/modules/players/queries";

export const metadata: Metadata = { title: "Importar jugadores" };

export default function ImportPage(props: PageProps<"/club/[club]/gestion/jugadores/import">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Import params={props.params} />
    </Suspense>
  );
}

async function Import({ params }: { params: PageProps<"/club/[club]/gestion/jugadores/import">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "players.write");
  if (!ctx.modules.has("players")) notFound();
  const supabase = await createClient();
  const [catalogs, { data: existing }] = await Promise.all([
    getCatalogs(ctx.clubId),
    supabase.from("players").select("first_name, last_name, birth_date").eq("club_id", ctx.clubId),
  ]);
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/gestion/jugadores`}>Jugadores</BackLink>
      <PageHeader
        title="Importar jugadores"
        description="Sube un Excel o CSV. Antes de guardar verás qué filas están bien, cuáles ya existen y qué hay que corregir. No se guarda nada hasta que lo confirmes."
      />
      <ImportPlayers
        slug={ctx.slug}
        catalogs={{
          categories: catalogs.categories.map((c) => ({ id: c.id, name: c.name })),
          levels: catalogs.levels.map((l) => ({ id: l.id, name: l.name })),
        }}
        existing={existing ?? []}
      />
    </div>
  );
}

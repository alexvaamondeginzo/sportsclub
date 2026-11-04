import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { getCatalogs } from "@/modules/players/queries";
import { requireTreasury } from "@/modules/treasury/access";
import { BulkChargeForm } from "@/modules/treasury/components/treasury-forms";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Nuevo cargo" };

export default function NewChargePage(props: PageProps<"/c/[club]/treasury/charges/new">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <NewCharge params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function NewCharge({
  params,
  searchParams,
}: {
  params: PageProps<"/c/[club]/treasury/charges/new">["params"];
  searchParams: PageProps<"/c/[club]/treasury/charges/new">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const { ctx, canWrite } = await requireTreasury(club);
  if (!canWrite) notFound();
  const supabase = await createClient();
  const [{ data: players }, catalogs] = await Promise.all([supabase.rpc("club_player_list", { p_club: ctx.clubId }), getCatalogs(ctx.clubId)]);
  const list = (players ?? [])
    .filter((p) => p.status === "active")
    .map((p) => ({ id: p.id, name: `${p.last_name}, ${p.first_name}`, groupIds: p.group_ids ?? [] }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  const pre = typeof sp.jugador === "string" && list.some((p) => p.id === sp.jugador) ? sp.jugador : undefined;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <div className="grid gap-10">
        <BackLink href={pre ? `/c/${ctx.slug}/treasury/players/${pre}` : `/c/${ctx.slug}/treasury`}>{pre ? "Ficha económica" : "Tesorería"}</BackLink>
        <PageHeader title="Nuevo cargo" description="Un cobro suelto (licencia, torneo, material…) a uno o varios jugadores. Las cuotas periódicas se crean solas." />
      </div>
      <BulkChargeForm
        slug={ctx.slug}
        players={list}
        groups={catalogs.groups.filter((g) => g.active).map((g) => ({ id: g.id, name: g.name }))}
        today={localDate(new Date(), ctx.timezone)}
        preselected={pre}
      />
    </div>
  );
}

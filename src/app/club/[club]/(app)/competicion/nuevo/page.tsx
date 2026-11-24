import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { requireCompetitions } from "@/modules/competitions/access";
import { GameForm, MeetForm } from "@/modules/competitions/components/competition-forms";
import { usesPool } from "@/modules/competitions/events";

export const metadata: Metadata = { title: "Nuevo" };

export default function NewPage(props: PageProps<"/club/[club]/competicion/nuevo">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <New params={props.params} />
    </Suspense>
  );
}

async function New({ params }: { params: PageProps<"/club/[club]/competicion/nuevo">["params"] }) {
  const { club } = await params;
  const { ctx, manage, team } = await requireCompetitions(club);
  if (!manage) notFound();
  const back = <BackLink href={`/club/${ctx.slug}/competicion`}>{ctx.terms.competition}</BackLink>;
  if (!team) {
    return (
      <div className="page grid grid-cols-[minmax(0,1fr)] gap-10">
        {back}
        <PageHeader title="Nueva competición" description="Después podrás apuntar las marcas de cada deportista." />
        <MeetForm slug={ctx.slug} pool={usesPool(ctx.sport)} />
      </div>
    );
  }
  const supabase = await createClient();
  const { data: groups } = await supabase.from("groups").select("id, name").eq("club_id", ctx.clubId).eq("active", true).order("name");
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-10">
      {back}
      <PageHeader title="Nuevo partido" description={`Elige el ${ctx.terms.group.toLowerCase()} y después haz la convocatoria.`} />
      <GameForm slug={ctx.slug} groups={(groups ?? []).map((g) => ({ value: g.id, label: g.name }))} groupWord={ctx.terms.group} />
    </div>
  );
}

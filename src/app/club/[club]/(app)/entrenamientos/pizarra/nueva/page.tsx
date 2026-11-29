import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireCoach } from "@/modules/coach/access";
import { playersPerSide, startingPieces, surfaceFor } from "@/modules/coach/board";
import { TacticBoard } from "@/modules/coach/components/tactic-board";

export const metadata: Metadata = { title: "Nueva jugada" };

export default function NewBoardPage(props: PageProps<"/club/[club]/entrenamientos/pizarra/nueva">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <NewBoard params={props.params} />
    </Suspense>
  );
}

async function NewBoard({ params }: { params: PageProps<"/club/[club]/entrenamientos/pizarra/nueva">["params"] }) {
  const { club } = await params;
  const { ctx } = await requireCoach(club);
  const starting = startingPieces(playersPerSide(ctx.sport));
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-10">
      <BackLink href={`/club/${ctx.slug}/entrenamientos/pizarra`}>Pizarra</BackLink>
      <PageHeader title="Nueva jugada" />
      <TacticBoard slug={ctx.slug} name="" initial={{ pieces: starting, arrows: [] }} starting={starting} surface={surfaceFor(ctx.sport, ctx.terms.family)} />
    </div>
  );
}

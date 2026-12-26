import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { ConfirmButton } from "@/components/forms/confirm-button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { deleteBoard } from "@/modules/coach/actions";
import { requireCoach } from "@/modules/coach/access";
import { boardDataSchema, EMPTY_BOARD, playersPerSide, startingPieces, surfaceFor } from "@/modules/coach/board";
import { TacticBoard } from "@/modules/coach/components/tactic-board";

export const metadata: Metadata = { title: "Jugada" };

export default function BoardPage(props: PageProps<"/club/[club]/entrenamientos/pizarra/[boardId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Board params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Board({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/entrenamientos/pizarra/[boardId]">["params"];
  searchParams: PageProps<"/club/[club]/entrenamientos/pizarra/[boardId]">["searchParams"];
}) {
  const { club, boardId } = await params;
  const { nueva } = await searchParams;
  if (!z.uuid().safeParse(boardId).success) notFound();
  const { ctx } = await requireCoach(club);
  const supabase = await createClient();
  const { data: board } = await supabase.from("tactic_boards").select("id, name, data").eq("id", boardId).eq("club_id", ctx.clubId).maybeSingle();
  if (!board) notFound();
  const parsed = boardDataSchema.safeParse(board.data);
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-10">
      <BackLink href={`/club/${ctx.slug}/entrenamientos/pizarra`}>Pizarra</BackLink>
      {nueva ? (
        <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_var(--foreground)]">
          Jugada guardada.
        </p>
      ) : null}
      <PageHeader title={board.name}>
        <form action={deleteBoard}>
          <input type="hidden" name="slug" value={ctx.slug} />
          <input type="hidden" name="boardId" value={board.id} />
          <ConfirmButton variant="outline" question="No se puede deshacer.">
                Borrar jugada
              </ConfirmButton>
        </form>
      </PageHeader>
      <TacticBoard
        slug={ctx.slug}
        boardId={board.id}
        name={board.name}
        initial={parsed.success ? parsed.data : EMPTY_BOARD}
        starting={startingPieces(playersPerSide(ctx.sport))}
        surface={surfaceFor(ctx.sport, ctx.terms.family)}
      />
    </div>
  );
}

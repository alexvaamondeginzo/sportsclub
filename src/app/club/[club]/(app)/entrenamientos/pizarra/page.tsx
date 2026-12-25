import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Presentation } from "lucide-react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { requireCoach } from "@/modules/coach/access";

export const metadata: Metadata = { title: "Pizarra" };

export default function BoardsPage(props: PageProps<"/club/[club]/entrenamientos/pizarra">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Boards params={props.params} />
    </Suspense>
  );
}

async function Boards({ params }: { params: PageProps<"/club/[club]/entrenamientos/pizarra">["params"] }) {
  const { club } = await params;
  const { ctx } = await requireCoach(club);
  const supabase = await createClient();
  const { data: boards } = await supabase.from("tactic_boards").select("id, name, updated_at, data").eq("club_id", ctx.clubId).order("updated_at", { ascending: false });
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-10">
      <BackLink href={`/club/${ctx.slug}/entrenamientos`}>Entrenamientos</BackLink>
      <PageHeader title="Pizarra táctica">
        <Button asChild>
          <Link href={`/club/${ctx.slug}/entrenamientos/pizarra/nueva`}>Nueva jugada</Link>
        </Button>
      </PageHeader>
      {(boards ?? []).length === 0 ? (
        <EmptyState icon={Presentation} title="Sin jugadas guardadas">Las jugadas que guardes en la pizarra aparecerán aquí.</EmptyState>
      ) : (
        <ul className="border-t border-border">
          {(boards ?? []).map((b) => {
            const data = b.data as { pieces?: unknown[]; arrows?: unknown[] };
            return (
              <li key={b.id} className="border-b border-border">
                <Link href={`/club/${ctx.slug}/entrenamientos/pizarra/${b.id}`} className="flex items-center justify-between gap-4 py-4 hover:bg-muted/50">
                  <span className="font-medium">{b.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {data.pieces?.length ?? 0} fichas, {data.arrows?.length ?? 0} flechas, {formatDate(b.updated_at, ctx.timezone)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

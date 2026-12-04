import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Pin } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { cn } from "@/lib/utils";
import { requireComms, whenLabel } from "@/modules/announcements/access";

export const metadata: Metadata = { title: "Avisos" };

export default function AnnouncementsPage(props: PageProps<"/club/[club]/avisos">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Announcements params={props.params} />
    </Suspense>
  );
}

async function Announcements({ params }: { params: PageProps<"/club/[club]/avisos">["params"] }) {
  const { club } = await params;
  const { ctx, canSend } = await requireComms(club);
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_announcements", { p_club: ctx.clubId, p_limit: 100 });
  const list = data ?? [];
  const { data: polls } = list.length
    ? await supabase.from("announcement_polls").select("announcement_id").in("announcement_id", list.map((a) => a.id))
    : { data: [] };
  const withPoll = new Set((polls ?? []).map((p) => p.announcement_id));
  const base = `/club/${ctx.slug}/avisos`;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <PageHeader title="Avisos" description="Lo que el club y los entrenadores te cuentan, y sus encuestas.">
        {canSend ? (
          <Button asChild>
            <Link href={`${base}/new`}>Nuevo aviso</Link>
          </Button>
        ) : null}
      </PageHeader>

      {list.length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">Todavía no hay avisos.</p>
      ) : (
        <ul className="border-t border-border">
          {list.map((a) => {
            const unread = !a.read_at && !a.mine;
            return (
              <li key={a.id}>
                <Link href={`${base}/${a.id}`} className="group grid grid-cols-[1rem_minmax(0,1fr)_auto] items-start gap-4 border-b border-border py-6 hover:bg-muted/60">
                  <span aria-hidden className={cn("mt-3 size-2.5 rounded-full", unread ? "bg-[var(--site-brand,#111)]" : "bg-transparent")} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-3">
                      {a.pinned ? <Pin className="size-4 shrink-0 text-muted-foreground" aria-label="Fijado" /> : null}
                      <span className={cn("display block truncate text-3xl", !unread && "text-foreground/80")}>{a.title}</span>
                    </span>
                    <span className="mt-1 line-clamp-2 block max-w-3xl text-muted-foreground">{a.body}</span>
                    <span className="mt-2 block text-sm text-muted-foreground">
                      {a.mine ? "Tú" : a.author_name} · {whenLabel(a.published_at, ctx.timezone)}
                      {withPoll.has(a.id) ? " · con encuesta" : ""}
                      {unread ? <span className="sr-only"> · sin leer</span> : null}
                    </span>
                  </span>
                  <ChevronRight className="mt-2 size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

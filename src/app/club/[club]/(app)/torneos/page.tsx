import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { requireTournaments } from "@/modules/tournaments/access";
import { FORMAT_LABELS, PLAY_LABELS, STATUS_LABELS, type Format, type TournamentStatus } from "@/modules/tournaments/catalog";

export const metadata: Metadata = { title: "Torneos" };

export default function TournamentsPage(props: PageProps<"/club/[club]/torneos">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Tournaments params={props.params} />
    </Suspense>
  );
}

async function Tournaments({ params }: { params: PageProps<"/club/[club]/torneos">["params"] }) {
  const { club } = await params;
  const { ctx, manage } = await requireTournaments(club);
  const supabase = await createClient();
  const [{ data: list }, { data: counts }] = await Promise.all([
    supabase.from("tournaments").select("id, name, format, play, status, starts_on, ends_on, entry_fee_cents").eq("club_id", ctx.clubId).order("starts_on", { ascending: false, nullsFirst: true }),
    supabase.from("tournament_entries").select("tournament_id").eq("club_id", ctx.clubId),
  ]);
  const count = new Map<string, number>();
  for (const e of counts ?? []) count.set(e.tournament_id, (count.get(e.tournament_id) ?? 0) + 1);
  const d = (iso: string) => formatDate(`${iso}T12:00:00Z`, ctx.timezone);
  const active = (list ?? []).filter((t) => t.status !== "finished" && t.status !== "cancelled");
  const past = (list ?? []).filter((t) => t.status === "finished" || t.status === "cancelled");

  const row = (t: NonNullable<typeof list>[number]) => (
    <li key={t.id}>
      <Link href={`/club/${ctx.slug}/torneos/${t.id}`} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-6 hover:bg-muted/60">
        <span className="min-w-0">
          <span className="display block truncate text-3xl">{t.name}</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            {FORMAT_LABELS[t.format as Format]} · {PLAY_LABELS[t.play]}
            {t.starts_on ? ` · ${d(t.starts_on)}${t.ends_on && t.ends_on !== t.starts_on ? ` – ${d(t.ends_on)}` : ""}` : ""} · {count.get(t.id) ?? 0}{" "}
            {t.play === "doubles" ? "parejas" : "inscritos"}
          </span>
        </span>
        <span className="flex items-center gap-4">
          <span className={cn("display text-lg", t.status === "registration" ? "text-foreground" : "text-muted-foreground")}>{STATUS_LABELS[t.status as TournamentStatus]}</span>
          <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Link>
    </li>
  );

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <PageHeader title="Torneos" description="Cuadros, ligas y americanos del club.">
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link href={`/club/${ctx.slug}/torneos/ranking`}>Ranking</Link>
          </Button>
          {manage ? (
            <Button asChild>
              <Link href={`/club/${ctx.slug}/torneos/new`}>Nuevo torneo</Link>
            </Button>
          ) : null}
        </div>
      </PageHeader>
      {active.length === 0 && past.length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">Todavía no hay torneos.</p>
      ) : null}
      {active.length > 0 ? <ul className="border-t border-border">{active.map(row)}</ul> : null}
      {past.length > 0 ? (
        <section aria-labelledby="t-past" className="grid gap-4">
          <h2 id="t-past" className="display text-3xl text-muted-foreground">
            Anteriores
          </h2>
          <ul className="border-t border-border">{past.map(row)}</ul>
        </section>
      ) : null}
    </div>
  );
}

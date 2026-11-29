import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { cn } from "@/lib/utils";
import { requireCoach } from "@/modules/coach/access";
import { average, TERM_LABELS, TERMS, termOf } from "@/modules/coach/catalog";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Evaluaciones" };

export default function EvaluationsPage(props: PageProps<"/club/[club]/entrenamientos/evaluaciones">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Evaluations params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Evaluations({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/entrenamientos/evaluaciones">["params"];
  searchParams: PageProps<"/club/[club]/entrenamientos/evaluaciones">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const { ctx } = await requireCoach(club);
  const term = ["1", "2", "3"].includes(String(sp.trimestre)) ? Number(sp.trimestre) : termOf(localDate(new Date(), ctx.timezone));
  const supabase = await createClient();
  const { data: season } = await supabase.from("seasons").select("id, name").eq("club_id", ctx.clubId).eq("is_current", true).maybeSingle();
  const base = `/club/${ctx.slug}/entrenamientos/evaluaciones`;

  const [{ data: members }, { data: evals }] = await Promise.all([
    supabase
      .from("group_players")
      .select("player_id, group_id, groups!inner(name, active), players!inner(first_name, last_name, status)")
      .eq("club_id", ctx.clubId),
    season
      ? supabase.from("player_evaluations").select("player_id, scores, status").eq("season_id", season.id).eq("term", term)
      : Promise.resolve({ data: [] }),
  ]);
  const byPlayer = new Map((evals ?? []).map((e) => [e.player_id, e]));
  const groups = new Map<string, { name: string; players: { id: string; name: string }[] }>();
  for (const m of members ?? []) {
    if (!m.groups.active || !["active", "trial"].includes(m.players.status)) continue;
    if (!groups.has(m.group_id)) groups.set(m.group_id, { name: m.groups.name, players: [] });
    groups.get(m.group_id)!.players.push({ id: m.player_id, name: `${m.players.first_name} ${m.players.last_name ?? ""}`.trim() });
  }
  const done = (evals ?? []).filter((e) => e.status === "published").length;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      <BackLink href={`/club/${ctx.slug}/entrenamientos`}>Entrenamientos</BackLink>
      <PageHeader
        title="Evaluaciones"
        description={
          season
            ? `Temporada ${season.name}. Puntúa a cada jugador del 1 al 5 y publica la evaluación cuando quieras que la vea su familia. Publicadas este trimestre: ${done}.`
            : "Para evaluar hace falta una temporada marcada como actual en Ajustes."
        }
      />
      <nav aria-label="Trimestre" className="flex flex-wrap gap-2">
        {TERMS.map((t) => (
          <Link
            key={t}
            href={`${base}?trimestre=${t}`}
            aria-current={t === term ? "page" : undefined}
            className={cn("rounded-full border border-border px-4 py-2 text-sm font-medium", t === term ? "bg-foreground text-background" : "hover:bg-muted")}
          >
            {TERM_LABELS[t]}
          </Link>
        ))}
      </nav>
      {season && groups.size === 0 ? <p className="text-muted-foreground">No tienes jugadores asignados.</p> : null}
      {season
        ? [...groups.entries()]
            .sort((a, b) => a[1].name.localeCompare(b[1].name))
            .map(([id, g]) => (
              <section key={id} aria-labelledby={`g-${id}`} className="grid gap-4">
                <SectionTitle id={`g-${id}`}>{g.name}</SectionTitle>
                <ul className="border-t border-border">
                  {g.players
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((p) => {
                      const e = byPlayer.get(p.id);
                      const avg = e ? average(e.scores as Record<string, number>) : null;
                      return (
                        <li key={p.id} className="border-b border-border">
                          <Link href={`${base}/${p.id}?trimestre=${term}`} className="flex items-center justify-between gap-4 py-4 hover:bg-muted/50">
                            <span className="font-medium">{p.name}</span>
                            <span className={cn("text-sm", !e ? "text-muted-foreground" : e.status === "published" ? "text-primary" : "")}>
                              {!e ? "Sin evaluar" : `${e.status === "published" ? "Publicada" : "Borrador"} · media ${String(avg).replace(".", ",")}`}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                </ul>
              </section>
            ))
        : null}
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { requireTenant } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { criteriaFor, INJURY_LABELS, type InjuryKind } from "@/modules/coach/catalog";
import { EvaluationHistory } from "@/modules/coach/components/evaluation-history";
import { myPlayers } from "@/modules/families/queries";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Seguimiento" };

export default function FollowUpPage(props: PageProps<"/club/[club]/seguimiento">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <FollowUp params={props.params} />
    </Suspense>
  );
}

async function FollowUp({ params }: { params: PageProps<"/club/[club]/seguimiento">["params"] }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("training")) notFound();
  const mine = await myPlayers(ctx.clubId);
  const ids = mine.map((p) => p.id);
  const supabase = await createClient();
  const today = localDate(new Date(), ctx.timezone);
  const [{ data: evals }, { data: injuries }] = await Promise.all([
    ids.length
      ? supabase
          .from("player_evaluations")
          .select("player_id, term, scores, comment, published_at, seasons!inner(name, starts_on)")
          .in("player_id", ids)
          .eq("status", "published")
      : Promise.resolve({ data: [] }),
    ids.length
      ? supabase.from("injuries").select("id, player_id, kind, body_part, happened_on, expected_return_on, returned_on").in("player_id", ids).order("happened_on", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);
  const criteria = criteriaFor(ctx.sport);
  const d = (day: string) => formatDate(`${day}T12:00:00Z`, ctx.timezone);

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <PageHeader
        title="Seguimiento"
        description="Las evaluaciones que publica el entrenador cada trimestre y las lesiones que ha apuntado el club."
      />
      {mine.length === 0 ? <p className="text-muted-foreground">No tienes jugadores en este club.</p> : null}
      {mine.map((p) => {
        const list = (evals ?? [])
          .filter((e) => e.player_id === p.id)
          .sort((a, b) => a.seasons.starts_on.localeCompare(b.seasons.starts_on) || a.term - b.term);
        const last = list.at(-1);
        const hurt = (injuries ?? []).filter((i) => i.player_id === p.id);
        return (
          <section key={p.id} aria-labelledby={`p-${p.id}`} className="grid gap-8">
            <SectionTitle id={`p-${p.id}`}>{p.self ? "Tú" : `${p.first_name} ${p.last_name ?? ""}`.trim()}</SectionTitle>
            <div className="grid gap-4">
              <h3 className="display text-2xl">Evaluaciones</h3>
              <EvaluationHistory
                criteria={criteria}
                showStatus={false}
                rows={list.map((e) => ({ label: `${e.seasons.name} · T${e.term}`, scores: e.scores as Record<string, number> }))}
              />
              {last?.comment ? (
                <blockquote className="max-w-3xl border-l-2 border-primary pl-4 text-lg">
                  {last.comment}
                  <footer className="mt-1 text-sm text-muted-foreground">Comentario del entrenador · {last.seasons.name}, trimestre {last.term}</footer>
                </blockquote>
              ) : null}
            </div>
            <div className="grid gap-3">
              <h3 className="display text-2xl">Lesiones</h3>
              {hurt.length === 0 ? (
                <p className="text-muted-foreground">Ninguna lesión apuntada.</p>
              ) : (
                <ul className="border-t border-border">
                  {hurt.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border py-3">
                      <span>
                        {INJURY_LABELS[i.kind as InjuryKind]} · {i.body_part}
                        <span className="block text-sm text-muted-foreground">Desde el {d(i.happened_on)}</span>
                      </span>
                      <span className={i.returned_on && i.returned_on <= today ? "text-primary" : "text-destructive"}>
                        {i.returned_on && i.returned_on <= today
                          ? `Recuperado el ${d(i.returned_on)}`
                          : i.expected_return_on
                            ? `Vuelta prevista el ${d(i.expected_return_on)}`
                            : "Lesionado"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

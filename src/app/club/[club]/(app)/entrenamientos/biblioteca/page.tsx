import type { Metadata } from "next";
import { Suspense } from "react";
import { X } from "lucide-react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { PendingButton } from "@/components/forms/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { deleteExercise } from "@/modules/coach/actions";
import { requireCoach } from "@/modules/coach/access";
import { CATEGORY_LABELS, PHASE_LABELS, PHASES, type Category, type Phase } from "@/modules/coach/catalog";
import { ExerciseForm } from "@/modules/coach/components/library-form";

export const metadata: Metadata = { title: "Biblioteca de ejercicios" };

export default function LibraryPage(props: PageProps<"/club/[club]/entrenamientos/biblioteca">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Library params={props.params} />
    </Suspense>
  );
}

type Row = { id: string; name: string; description: string; phase: string; category: string; minutes: number; material: string | null; own: boolean; mine: boolean };

async function Library({ params }: { params: PageProps<"/club/[club]/entrenamientos/biblioteca">["params"] }) {
  const { club } = await params;
  const { ctx, manage, all } = await requireCoach(club);
  const supabase = await createClient();
  const [user, { data: templates }, { data: exercises }] = await Promise.all([
    getSessionUser(),
    supabase
      .from("exercise_templates")
      .select("key, name, description, phase, category, minutes, material, sport")
      .or(ctx.sport ? `sport.is.null,sport.eq.${ctx.sport}` : "sport.is.null")
      .order("name"),
    supabase.from("exercises").select("id, name, description, phase, category, minutes, material, created_by").eq("club_id", ctx.clubId).order("name"),
  ]);
  const rows: Row[] = [
    ...(exercises ?? []).map((e) => ({ ...e, own: true, mine: all || e.created_by === user?.id })),
    ...(templates ?? []).map((t) => ({ ...t, id: t.key, own: false, mine: false })),
  ];

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/entrenamientos`}>Entrenamientos</BackLink>
      <PageHeader
        title="Biblioteca de ejercicios"
        description={`Los ejercicios para montar el plan de cada sesión: ${(templates ?? []).length} de base de MAGMA para ${ctx.terms.label.toLowerCase()} y para cualquier deporte, y los que añada el club, que solo ve vuestro cuerpo técnico.`}
      />
      {manage ? (
        <section aria-labelledby="t-new" className="grid gap-6">
          <SectionTitle id="t-new">Añadir un ejercicio del club</SectionTitle>
          <ExerciseForm slug={ctx.slug} />
        </section>
      ) : null}
      {PHASES.map((phase) => {
        const list = rows.filter((r) => r.phase === phase).sort((a, b) => Number(b.own) - Number(a.own) || a.name.localeCompare(b.name));
        if (!list.length) return null;
        return (
          <section key={phase} aria-labelledby={`t-${phase}`} className="grid gap-4">
            <SectionTitle id={`t-${phase}`}>{PHASE_LABELS[phase as Phase]}</SectionTitle>
            <ul className="border-t border-border">
              {list.map((r) => (
                <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 border-b border-border py-4">
                  <span className="min-w-0">
                    <span className="block font-medium">
                      {r.name}
                      {r.own ? <span className="ml-2 rounded-full border border-primary px-2 py-0.5 text-xs font-semibold text-primary">Del club</span> : null}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {[CATEGORY_LABELS[r.category as Category], `${r.minutes} min`, r.material].filter(Boolean).join(" · ")}
                    </span>
                    <span className="mt-1 block max-w-3xl">{r.description}</span>
                  </span>
                  {r.mine ? (
                    <form action={deleteExercise}>
                      <input type="hidden" name="slug" value={ctx.slug} />
                      <input type="hidden" name="exerciseId" value={r.id} />
                      <PendingButton aria-label={`Borrar ${r.name}`} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                        <X className="size-4" aria-hidden />
                      </PendingButton>
                    </form>
                  ) : (
                    <span />
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

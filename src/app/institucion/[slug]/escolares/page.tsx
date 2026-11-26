import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { requireInstitution } from "@/modules/institutions/access";
import { EDITION_STATUS_LABELS, type EditionStatus } from "@/modules/institutions/catalog";
import { EditionForm } from "@/modules/institutions/components/forms";
import { CANARY_TZ } from "@/modules/institutions/time";

export const metadata: Metadata = { title: "Juegos Escolares" };

export default function EditionsPage(props: PageProps<"/institucion/[slug]/escolares">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Editions params={props.params} />
    </Suspense>
  );
}

async function Editions({ params }: { params: PageProps<"/institucion/[slug]/escolares">["params"] }) {
  const { slug } = await params;
  const ctx = await requireInstitution(slug);
  const supabase = await createClient();
  const { data: editions } = await supabase
    .from("school_editions")
    .select("id, name, status, starts_on, ends_on, registration_closes_on, school_competitions(id, school_teams(id, status))")
    .eq("institution_id", ctx.id)
    .order("starts_on", { ascending: false });
  const day = (d: string) => formatDate(`${d}T12:00:00Z`, CANARY_TZ);

  return (
    <>
      <PageHeader
        title="Juegos Escolares"
        description="Cada edición tiene sus competiciones (deporte, categoría y modalidad). Los centros y los clubes vinculados inscriben equipos; vosotros los aceptáis, hacéis el calendario y apuntáis los resultados."
      />
      <section aria-labelledby="t-list" className="grid gap-6">
        {(editions ?? []).length === 0 ? <p className="text-muted-foreground">Crea la primera edición más abajo.</p> : null}
        <ul className="grid gap-4 md:grid-cols-2">
          {(editions ?? []).map((e) => {
            const comps = (e.school_competitions ?? []) as { id: string; school_teams: { id: string; status: string }[] }[];
            const teams = comps.flatMap((c) => c.school_teams ?? []);
            const pending = teams.filter((t) => t.status === "pending").length;
            return (
              <li key={e.id}>
                <Link
                  href={`/institucion/${ctx.slug}/escolares/${e.id}`}
                  className="group panel flex h-full flex-col justify-between gap-6 p-7 transition-shadow hover:ring-1 hover:ring-foreground"
                >
                  <span>
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{EDITION_STATUS_LABELS[e.status as EditionStatus]}</Badge>
                      {pending > 0 ? <Badge>{pending === 1 ? "1 equipo por aceptar" : `${pending} equipos por aceptar`}</Badge> : null}
                    </span>
                    <span className="display mt-3 block text-3xl">{e.name}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      Del {day(e.starts_on)} al {day(e.ends_on)} · inscripción hasta el {day(e.registration_closes_on)}
                    </span>
                  </span>
                  <span className="flex items-end justify-between gap-4">
                    <span className="text-muted-foreground">
                      {comps.length} {comps.length === 1 ? "competición" : "competiciones"} · {teams.length} {teams.length === 1 ? "equipo" : "equipos"}
                    </span>
                    <ArrowRight className="size-6 transition-transform group-hover:translate-x-1" aria-hidden strokeWidth={1.5} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="t-new" className="grid gap-6">
        <SectionTitle id="t-new">Nueva edición</SectionTitle>
        <EditionForm slug={ctx.slug} />
      </section>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { setEditionStatus } from "@/modules/institutions/actions";
import { requireInstitution } from "@/modules/institutions/access";
import { EDITION_STATUSES, EDITION_STATUS_HINTS, EDITION_STATUS_LABELS, competitionName, type EditionStatus } from "@/modules/institutions/catalog";
import { ActionButton, CompetitionForm, EditionForm } from "@/modules/institutions/components/forms";
import { CANARY_TZ } from "@/modules/institutions/time";

export const metadata: Metadata = { title: "Edición de los Juegos Escolares" };

export default function EditionPage(props: PageProps<"/institucion/[slug]/escolares/[editionId]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Edition params={props.params} />
    </Suspense>
  );
}

async function Edition({ params }: { params: PageProps<"/institucion/[slug]/escolares/[editionId]">["params"] }) {
  const { slug, editionId } = await params;
  const ctx = await requireInstitution(slug);
  if (!/^[0-9a-f-]{36}$/.test(editionId)) notFound();
  const supabase = await createClient();
  const { data: e } = await supabase
    .from("school_editions")
    .select("id, name, status, starts_on, ends_on, registration_closes_on, notes, school_competitions(id, sport, category, gender, school_teams(id, status), school_matches(id, status))")
    .eq("id", editionId)
    .eq("institution_id", ctx.id)
    .maybeSingle();
  if (!e) notFound();
  const status = e.status as EditionStatus;
  const comps = (e.school_competitions ?? []) as {
    id: string;
    sport: string;
    category: string;
    gender: string;
    school_teams: { id: string; status: string }[];
    school_matches: { id: string; status: string }[];
  }[];
  comps.sort((a, b) => competitionName(a).localeCompare(competitionName(b), "es"));
  const day = (d: string) => formatDate(`${d}T12:00:00Z`, CANARY_TZ);
  const b = `/institucion/${ctx.slug}/escolares`;

  return (
    <>
      <div className="grid gap-6">
        <BackLink href={b}>Juegos Escolares</BackLink>
        <PageHeader
          title={e.name}
          description={`Del ${day(e.starts_on)} al ${day(e.ends_on)}. Inscripción hasta el ${day(e.registration_closes_on)}.`}
        />
      </div>

      <section aria-labelledby="t-state" className="grid gap-4">
        <SectionTitle id="t-state">Estado: {EDITION_STATUS_LABELS[status]}</SectionTitle>
        <p className="max-w-2xl text-muted-foreground">{EDITION_STATUS_HINTS[status]}</p>
        <div className="flex flex-wrap gap-3">
          {EDITION_STATUSES.filter((s) => s !== status).map((s) => (
            <ActionButton
              key={s}
              action={setEditionStatus}
              fields={{ slug: ctx.slug, editionId: e.id, status: s }}
              label={`Pasar a «${EDITION_STATUS_LABELS[s]}»`}
              variant={s === "open" && status === "draft" ? "default" : "outline"}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="t-comps" className="grid gap-6">
        <SectionTitle id="t-comps">Competiciones</SectionTitle>
        {comps.length === 0 ? <p className="text-muted-foreground">Añade la primera competición más abajo.</p> : null}
        <ul className="max-w-5xl border-t border-border">
          {comps.map((c) => {
            const pending = c.school_teams.filter((t) => t.status === "pending").length;
            const accepted = c.school_teams.filter((t) => t.status === "accepted").length;
            const played = c.school_matches.filter((m) => m.status === "played").length;
            return (
              <li key={c.id}>
                <Link href={`${b}/${e.id}/${c.id}`} className="group flex flex-wrap items-center justify-between gap-4 border-b border-border py-5">
                  <span className="min-w-0">
                    <span className="display block text-2xl">{competitionName(c)}</span>
                    <span className="text-sm text-muted-foreground">
                      {accepted} {accepted === 1 ? "equipo" : "equipos"} · {played} de {c.school_matches.length} partidos jugados
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    {pending > 0 ? <Badge>{pending} por aceptar</Badge> : null}
                    <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" aria-hidden strokeWidth={1.5} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <h3 className="text-2xl">Añadir competición</h3>
        <CompetitionForm slug={ctx.slug} editionId={e.id} />
      </section>

      <section aria-labelledby="t-edit" className="grid gap-6">
        <SectionTitle id="t-edit">Datos de la edición</SectionTitle>
        <EditionForm slug={ctx.slug} edition={e} />
      </section>
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { deleteCompetition, deleteMatch, setTeamStatus } from "@/modules/institutions/actions";
import { requireInstitution } from "@/modules/institutions/access";
import { competitionName } from "@/modules/institutions/catalog";
import { MatchList, StandingsTable, TeamList } from "@/modules/institutions/components/competition-board";
import { ActionButton, MatchForm, ResultForm } from "@/modules/institutions/components/forms";
import { loadCompetition } from "@/modules/institutions/queries";

export const metadata: Metadata = { title: "Competición" };

export default function CompetitionPage(props: PageProps<"/institucion/[slug]/escolares/[editionId]/[competitionId]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Competition params={props.params} />
    </Suspense>
  );
}

async function Competition({ params }: { params: PageProps<"/institucion/[slug]/escolares/[editionId]/[competitionId]">["params"] }) {
  const { slug, editionId, competitionId } = await params;
  const ctx = await requireInstitution(slug);
  const data = await loadCompetition(competitionId);
  if (!data || data.edition.id !== editionId || data.edition.institution_id !== ctx.id) notFound();
  const supabase = await createClient();
  const { data: spaces } = await supabase
    .from("facility_spaces")
    .select("id, name, facilities(name)")
    .eq("institution_id", ctx.id)
    .order("name");
  const accepted = data.teams.filter((t) => t.status === "accepted");
  const name = new Map(data.teams.map((t) => [t.id, t.name]));
  const nextRound = data.matches.length ? Math.max(...data.matches.map((m) => m.round)) : 1;
  const ids = { slug: ctx.slug, editionId, competitionId };

  return (
    <>
      <div className="grid gap-6">
        <BackLink href={`/institucion/${ctx.slug}/escolares/${editionId}`}>{data.edition.name}</BackLink>
        <PageHeader title={competitionName(data.competition)} description={`${accepted.length} equipos aceptados · ${data.matches.length} partidos en el calendario.`} />
      </div>

      <section aria-labelledby="t-table" className="grid gap-6">
        <SectionTitle id="t-table">Clasificación</SectionTitle>
        <StandingsTable data={data} />
        <p className="text-sm text-muted-foreground">
          {data.competition.points_win} puntos por victoria, {data.competition.points_draw} por empate y {data.competition.points_loss} por derrota.
        </p>
      </section>

      <section aria-labelledby="t-teams" className="grid gap-6">
        <SectionTitle id="t-teams">Equipos inscritos</SectionTitle>
        <TeamList
          data={data}
          extra={(teamId) => {
            const t = data.teams.find((x) => x.id === teamId);
            if (!t || t.status === "withdrawn") return null;
            return (
              <div className="flex flex-wrap gap-2">
                {t.status !== "accepted" ? (
                  <ActionButton action={setTeamStatus} fields={{ ...ids, teamId, status: "accepted" }} label="Aceptar" variant="default" />
                ) : null}
                {t.status !== "rejected" ? (
                  <ActionButton
                    action={setTeamStatus}
                    fields={{ ...ids, teamId, status: "rejected" }}
                    label="No aceptar"
                    confirm={t.status === "accepted" ? "Sus partidos ya creados se mantienen; revisa el calendario." : undefined}
                  />
                ) : null}
              </div>
            );
          }}
        />
      </section>

      <section aria-labelledby="t-cal" className="grid gap-6">
        <SectionTitle id="t-cal">Calendario y resultados</SectionTitle>
        <MatchList
          data={data}
          extra={(matchId) => {
            const m = data.matches.find((x) => x.id === matchId);
            if (!m) return null;
            return (
              <div className="grid gap-3">
                <ResultForm
                  {...ids}
                  matchId={m.id}
                  home={name.get(m.home_team) ?? "local"}
                  away={name.get(m.away_team) ?? "visitante"}
                  homeScore={m.home_score}
                  awayScore={m.away_score}
                />
                <ActionButton action={deleteMatch} fields={{ ...ids, matchId: m.id }} label="Quitar partido" confirm="Se borra del calendario." />
              </div>
            );
          }}
        />
        {accepted.length >= 2 ? (
          <>
            <h3 className="text-2xl">Añadir partido</h3>
            <MatchForm
              {...ids}
              teams={accepted.map((t) => ({ id: t.id, name: t.name }))}
              spaces={(spaces ?? []).map((s) => ({ id: s.id, label: `${(s.facilities as { name: string } | null)?.name ?? ""} · ${s.name}` }))}
              nextRound={nextRound}
            />
          </>
        ) : (
          <p className="text-muted-foreground">Para hacer el calendario hacen falta al menos dos equipos aceptados.</p>
        )}
      </section>

      <section className="grid gap-3">
        <ActionButton
          action={deleteCompetition}
          fields={ids}
          label="Eliminar competición"
          confirm="Se borran sus equipos, partidos y resultados."
          variant="destructive"
        />
      </section>
    </>
  );
}

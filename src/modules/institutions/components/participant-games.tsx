import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { withdrawTeam } from "../actions";
import { EDITION_STATUS_LABELS, TEAM_STATUS_LABELS, competitionName, type EditionStatus, type TeamStatus } from "../catalog";
import { loadOpenEditions } from "../queries";
import { CANARY_TZ } from "../time";
import { ActionButton, EnterTeamForm } from "./forms";

/**
 * The school games as a school or a club sees them: the editions of the
 * institutions it takes part in, its own teams and, while registration is
 * open, a form to enter one per competition.
 */
export async function ParticipantGames({
  entrant,
  own,
  institutionIds,
  detailHref,
  defaultTeamName,
  today,
}: {
  entrant: string;
  own: { schoolId?: string; clubId?: string };
  institutionIds: string[];
  detailHref: (competitionId: string) => string;
  defaultTeamName: string;
  today: string;
}) {
  const editions = await loadOpenEditions(institutionIds);
  if (editions.length === 0) {
    return <p className="panel p-8 text-lg text-muted-foreground">Todavía no hay ninguna edición de los Juegos Escolares abierta.</p>;
  }
  const supabase = await createClient();
  const compIds = editions.flatMap((e) => e.competitions.map((c) => c.id));
  let q = supabase.from("school_teams").select("id, competition_id, name, status, female_count, male_count").in("competition_id", compIds);
  q = own.schoolId ? q.eq("school_id", own.schoolId) : q.eq("entrant_club", own.clubId ?? "00000000-0000-0000-0000-000000000000");
  const { data: mine } = compIds.length ? await q : { data: [] };
  const day = (d: string) => formatDate(`${d}T12:00:00Z`, CANARY_TZ);

  return (
    <div className="grid gap-14">
      {editions.map((e) => {
        const open = e.status === "open" && e.registration_closes_on >= today;
        const comps = [...e.competitions].sort((a, b) => competitionName(a).localeCompare(competitionName(b), "es"));
        return (
          <section key={e.id} aria-labelledby={`ed-${e.id}`} className="grid gap-6">
            <div className="grid gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{EDITION_STATUS_LABELS[e.status as EditionStatus]}</Badge>
                <span className="text-sm text-muted-foreground">{e.institutionName}</span>
              </div>
              <h2 id={`ed-${e.id}`} className="text-[clamp(2.25rem,5vw,3.75rem)]">
                {e.name}
              </h2>
              <p className="text-muted-foreground">
                Del {day(e.starts_on)} al {day(e.ends_on)}.{" "}
                {open ? `Inscripción abierta hasta el ${day(e.registration_closes_on)}.` : "Inscripción cerrada."}
              </p>
              {e.notes ? <p className="max-w-2xl whitespace-pre-line">{e.notes}</p> : null}
            </div>
            <ul className="grid gap-4">
              {comps.map((c) => {
                const teams = (mine ?? []).filter((t) => t.competition_id === c.id);
                return (
                  <li key={c.id} className="panel grid gap-5 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <h3 className="display text-3xl">{competitionName(c)}</h3>
                      <Link href={detailHref(c.id)} className="display inline-flex items-center gap-2 text-lg hover:underline">
                        Calendario y clasificación
                        <ArrowRight className="size-4" aria-hidden strokeWidth={1.5} />
                      </Link>
                    </div>
                    {teams.length > 0 ? (
                      <ul className="grid gap-3">
                        {teams.map((t) => (
                          <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                            <span>
                              <span className="display text-xl">{t.name}</span>{" "}
                              <span className="text-sm text-muted-foreground">
                                · {t.female_count} chicas y {t.male_count} chicos
                              </span>
                            </span>
                            <span className="flex flex-wrap items-center gap-3">
                              <Badge variant={t.status === "accepted" ? "default" : "outline"}>{TEAM_STATUS_LABELS[t.status as TeamStatus]}</Badge>
                              {t.status !== "withdrawn" && t.status !== "rejected" ? (
                                <ActionButton
                                  action={withdrawTeam}
                                  fields={{ teamId: t.id, entrant }}
                                  label="Retirar"
                                  confirm="El equipo deja de participar. No se puede deshacer desde aquí."
                                />
                              ) : null}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {open ? (
                      <details className="group">
                        <summary className="display cursor-pointer text-lg">{teams.length ? "Inscribir otro equipo" : "Inscribir un equipo"}</summary>
                        <div className="mt-6">
                          <EnterTeamForm competitionId={c.id} entrant={entrant} defaultName={teams.length ? `${defaultTeamName} ${String.fromCharCode(65 + teams.length)}` : defaultTeamName} />
                        </div>
                      </details>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

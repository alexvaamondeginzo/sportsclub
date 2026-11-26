import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/dates";
import { TEAM_STATUS_LABELS } from "../catalog";
import type { CompetitionData } from "../queries";
import { standings } from "../standings";
import { CANARY_TZ } from "../time";

/** League table of a school games competition (accepted teams). */
export function StandingsTable({ data, highlight }: { data: CompetitionData; highlight?: (teamId: string) => boolean }) {
  const accepted = data.teams.filter((t) => t.status === "accepted");
  if (accepted.length === 0) return <p className="text-muted-foreground">Todavía no hay equipos aceptados.</p>;
  const c = data.competition;
  const rows = standings(accepted, data.matches, { win: c.points_win, draw: c.points_draw, loss: c.points_loss });
  return (
    <div className="max-w-4xl overflow-x-auto">
      <table className="w-full text-left">
        <caption className="sr-only">Clasificación</caption>
        <thead className="text-sm text-muted-foreground">
          <tr className="border-b border-border">
            <th className="py-3 pr-3 font-normal">#</th>
            <th className="py-3 pr-4 font-normal">Equipo</th>
            <th className="py-3 pr-3 text-right font-normal" title="Partidos jugados">PJ</th>
            <th className="py-3 pr-3 text-right font-normal" title="Ganados">G</th>
            <th className="py-3 pr-3 text-right font-normal" title="Empatados">E</th>
            <th className="py-3 pr-3 text-right font-normal" title="Perdidos">P</th>
            <th className="py-3 pr-3 text-right font-normal" title="A favor y en contra">+/−</th>
            <th className="py-3 text-right font-normal">Puntos</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.teamId} className={`border-b border-border ${highlight?.(r.teamId) ? "bg-secondary" : ""}`}>
              <td className="py-3 pr-3 tabular-nums">{i + 1}</td>
              <td className="py-3 pr-4">{r.name}</td>
              <td className="py-3 pr-3 text-right tabular-nums">{r.played}</td>
              <td className="py-3 pr-3 text-right tabular-nums">{r.won}</td>
              <td className="py-3 pr-3 text-right tabular-nums">{r.drawn}</td>
              <td className="py-3 pr-3 text-right tabular-nums">{r.lost}</td>
              <td className="py-3 pr-3 text-right tabular-nums">
                {r.scored}–{r.conceded}
              </td>
              <td className="figure py-3 text-right text-xl">{r.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Calendar and results, by round. `extra` renders institution-only controls under a match. */
export function MatchList({ data, extra }: { data: CompetitionData; extra?: (matchId: string) => React.ReactNode }) {
  if (data.matches.length === 0) return <p className="text-muted-foreground">Todavía no hay partidos en el calendario.</p>;
  const name = new Map(data.teams.map((t) => [t.id, t.name]));
  const rounds = [...new Set(data.matches.map((m) => m.round))];
  return (
    <div className="grid max-w-4xl gap-8">
      {rounds.map((r) => (
        <div key={r} className="grid gap-2">
          <h3 className="text-2xl">Jornada {r}</h3>
          <ul className="border-t border-border">
            {data.matches
              .filter((m) => m.round === r)
              .map((m) => (
                <li key={m.id} className="grid gap-3 border-b border-border py-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="text-lg">
                      {name.get(m.home_team) ?? "—"}
                      <span className="figure mx-3 text-2xl">
                        {m.status === "played" ? `${m.home_score} – ${m.away_score}` : "vs"}
                      </span>
                      {name.get(m.away_team) ?? "—"}
                    </p>
                    {m.status === "cancelled" ? <Badge variant="outline">Suspendido</Badge> : null}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {[m.starts_at ? formatDateTime(m.starts_at, CANARY_TZ) : "Fecha por confirmar", m.placeLabel].filter(Boolean).join(" · ")}
                  </p>
                  {extra?.(m.id)}
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Teams entered, with their state and how many pupils (no names). */
export function TeamList({ data, extra }: { data: CompetitionData; extra?: (teamId: string) => React.ReactNode }) {
  if (data.teams.length === 0) return <p className="text-muted-foreground">Todavía no hay equipos inscritos.</p>;
  return (
    <ul className="max-w-4xl border-t border-border">
      {data.teams.map((t) => (
        <li key={t.id} className="grid gap-3 border-b border-border py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="display text-2xl">{t.name}</p>
              <p className="text-sm text-muted-foreground">
                {t.schoolName ?? "Club"} · {t.female_count} chicas y {t.male_count} chicos
              </p>
            </div>
            <Badge variant={t.status === "accepted" ? "default" : "outline"}>{TEAM_STATUS_LABELS[t.status]}</Badge>
          </div>
          {extra?.(t.id)}
        </li>
      ))}
    </ul>
  );
}

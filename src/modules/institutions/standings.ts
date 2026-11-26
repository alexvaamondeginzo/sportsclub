export type StandingTeam = { id: string; name: string };
export type StandingMatch = { home_team: string; away_team: string; home_score: number | null; away_score: number | null; status: string };
export type Points = { win: number; draw: number; loss: number };

export type StandingRow = {
  teamId: string;
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  scored: number;
  conceded: number;
  points: number;
};

/**
 * League table from played matches. Order: points, then difference, then
 * scored, then name (stable and explainable; school games rarely need
 * head-to-head rules).
 */
export function standings(teams: readonly StandingTeam[], matches: readonly StandingMatch[], pts: Points): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    teams.map((t) => [t.id, { teamId: t.id, name: t.name, played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, points: 0 }]),
  );
  for (const m of matches) {
    if (m.status !== "played" || m.home_score == null || m.away_score == null) continue;
    const home = rows.get(m.home_team);
    const away = rows.get(m.away_team);
    if (!home || !away) continue;
    home.played++;
    away.played++;
    home.scored += m.home_score;
    home.conceded += m.away_score;
    away.scored += m.away_score;
    away.conceded += m.home_score;
    if (m.home_score > m.away_score) {
      home.won++;
      away.lost++;
      home.points += pts.win;
      away.points += pts.loss;
    } else if (m.home_score < m.away_score) {
      away.won++;
      home.lost++;
      away.points += pts.win;
      home.points += pts.loss;
    } else {
      home.drawn++;
      away.drawn++;
      home.points += pts.draw;
      away.points += pts.draw;
    }
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.scored - b.conceded - (a.scored - a.conceded) ||
      b.scored - a.scored ||
      a.name.localeCompare(b.name, "es"),
  );
}

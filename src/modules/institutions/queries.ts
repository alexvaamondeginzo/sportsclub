import "server-only";
import { createClient } from "@/core/db/server";
import type { TeamStatus } from "./catalog";

export type BoardTeam = {
  id: string;
  name: string;
  status: TeamStatus;
  female_count: number;
  male_count: number;
  school_id: string | null;
  entrant_club: string | null;
  schoolName: string | null;
};

export type BoardMatch = {
  id: string;
  round: number;
  starts_at: string | null;
  home_team: string;
  away_team: string;
  home_score: number | null;
  away_score: number | null;
  status: string;
  placeLabel: string | null;
};

export type CompetitionData = {
  competition: { id: string; edition_id: string; sport: string; category: string; gender: string; points_win: number; points_draw: number; points_loss: number };
  edition: { id: string; name: string; status: string; registration_closes_on: string; starts_on: string; ends_on: string; notes: string | null; institution_id: string };
  teams: BoardTeam[];
  matches: BoardMatch[];
};

/** A competition with its edition, teams and calendar, as the signed-in user may see it (RLS). */
export async function loadCompetition(competitionId: string): Promise<CompetitionData | null> {
  if (!/^[0-9a-f-]{36}$/.test(competitionId)) return null;
  const supabase = await createClient();
  const { data: competition } = await supabase
    .from("school_competitions")
    .select("id, edition_id, sport, category, gender, points_win, points_draw, points_loss")
    .eq("id", competitionId)
    .maybeSingle();
  if (!competition) return null;
  const [{ data: edition }, { data: teams }, { data: matches }] = await Promise.all([
    supabase
      .from("school_editions")
      .select("id, name, status, registration_closes_on, starts_on, ends_on, notes, institution_id")
      .eq("id", competition.edition_id)
      .maybeSingle(),
    supabase
      .from("school_teams")
      .select("id, name, status, female_count, male_count, school_id, entrant_club, schools(name)")
      .eq("competition_id", competitionId)
      .order("name"),
    supabase
      .from("school_matches")
      .select("id, round, starts_at, home_team, away_team, home_score, away_score, status, place, facility_spaces(name, facilities(name))")
      .eq("competition_id", competitionId)
      .order("round")
      .order("starts_at", { nullsFirst: false }),
  ]);
  if (!edition) return null;
  return {
    competition,
    edition,
    teams: (teams ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      status: t.status as TeamStatus,
      female_count: t.female_count,
      male_count: t.male_count,
      school_id: t.school_id,
      entrant_club: t.entrant_club,
      schoolName: (t.schools as { name: string } | null)?.name ?? null,
    })),
    matches: (matches ?? []).map((m) => {
      const space = m.facility_spaces as { name: string; facilities: { name: string } | null } | null;
      return {
        id: m.id,
        round: m.round,
        starts_at: m.starts_at,
        home_team: m.home_team,
        away_team: m.away_team,
        home_score: m.home_score,
        away_score: m.away_score,
        status: m.status,
        placeLabel: space ? `${space.facilities?.name ?? ""} · ${space.name}`.replace(/^ · /, "") : m.place,
      };
    }),
  };
}

/** Competitions of the editions a school or club can see, with team counts. */
export async function loadOpenEditions(institutionIds: readonly string[]) {
  if (institutionIds.length === 0) return [];
  const supabase = await createClient();
  const { data: editions } = await supabase
    .from("school_editions")
    .select("id, name, status, registration_closes_on, starts_on, ends_on, notes, institution_id, institutions(name), school_competitions(id, sport, category, gender)")
    .in("institution_id", institutionIds)
    .neq("status", "draft")
    .order("starts_on", { ascending: false });
  return (editions ?? []).map((e) => ({
    ...e,
    institutionName: (e.institutions as { name: string } | null)?.name ?? "",
    competitions: (e.school_competitions ?? []) as { id: string; sport: string; category: string; gender: string }[],
  }));
}

import "server-only";
import { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";
import { attendanceRate } from "./catalog";
import { addDays, localDate, type AttendanceRange } from "./time";

export { attendanceRange, type AttendanceRange } from "./time";

export type PlayerStat = { id: string; name: string; groups: string[]; counts: Record<string, number>; total: number; rate: number | null };
export type GroupStat = { id: string; name: string; sessions: number; recorded: number; rate: number | null };

/**
 * Attendance of the sessions this person can see in a range of local days.
 * RLS decides what comes back: managers see the whole club, coaches their groups.
 */
export async function loadAttendance(ctx: TenantContext, range: AttendanceRange) {
  const supabase = await createClient();
  const { data: sessions } = await supabase.rpc("club_sessions", {
    p_club: ctx.clubId,
    p_from: new Date(`${addDays(range.from, -1)}T00:00:00Z`).toISOString(),
    p_to: new Date(`${addDays(range.to, 2)}T00:00:00Z`).toISOString(),
  });
  const inRange = (sessions ?? []).filter((s) => {
    const d = localDate(s.starts_at, ctx.timezone);
    return d >= range.from && d <= range.to && s.status !== "cancelled";
  });
  const ids = inRange.map((s) => s.id);

  const rows: { session_id: string; player_id: string; status: string }[] = [];
  for (let i = 0; i < ids.length; i += 150) {
    const { data } = await supabase.from("attendance").select("session_id, player_id, status").in("session_id", ids.slice(i, i + 150));
    rows.push(...(data ?? []));
  }
  const { data: players } = await supabase.rpc("club_player_list", { p_club: ctx.clubId });
  const playerName = new Map((players ?? []).map((p) => [p.id, `${p.last_name}, ${p.first_name}`]));
  const sessionGroup = new Map(inRange.map((s) => [s.id, s]));

  const groups = new Map<string, GroupStat & { rows: { status: string }[] }>();
  for (const s of inRange) {
    const g = groups.get(s.group_id) ?? { id: s.group_id, name: s.group_name, sessions: 0, recorded: 0, rate: null, rows: [] };
    g.sessions += 1;
    if (s.recorded > 0) g.recorded += 1;
    groups.set(s.group_id, g);
  }
  const byPlayer = new Map<string, { groups: Set<string>; rows: { status: string }[] }>();
  for (const r of rows) {
    const s = sessionGroup.get(r.session_id);
    if (!s) continue;
    groups.get(s.group_id)?.rows.push(r);
    const p = byPlayer.get(r.player_id) ?? { groups: new Set<string>(), rows: [] };
    p.groups.add(s.group_name);
    p.rows.push(r);
    byPlayer.set(r.player_id, p);
  }

  const groupStats: GroupStat[] = [...groups.values()]
    .map(({ rows: gr, ...g }) => ({ ...g, rate: attendanceRate(gr) }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  const playerStats: PlayerStat[] = [...byPlayer.entries()]
    .map(([id, p]) => {
      const counts: Record<string, number> = {};
      for (const r of p.rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
      return { id, name: playerName.get(id) ?? "Jugador", groups: [...p.groups].sort(), counts, total: p.rows.length, rate: attendanceRate(p.rows) };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  return { sessions: inRange.length, recorded: inRange.filter((s) => s.recorded > 0).length, rate: attendanceRate(rows), groups: groupStats, players: playerStats };
}

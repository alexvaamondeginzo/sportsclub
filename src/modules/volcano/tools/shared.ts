import "server-only";
import { ROLE_LABELS } from "@/core/auth/roles";
import type { ClubScope } from "../scope";
import { must } from "../scope";

/** App addresses Volcano links to (relative, inside the club). */
export function clubLinks(slug: string) {
  const base = `/club/${slug}`;
  return {
    home: `${base}/mi-zona`,
    training: `${base}/entrenamientos`,
    session: (id: string) => `${base}/entrenamientos/${id}`,
    attendance: `${base}/entrenamientos/attendance`,
    competition: `${base}/competicion`,
    game: (id: string) => `${base}/competicion/partido/${id}`,
    meet: (id: string) => `${base}/competicion/prueba/${id}`,
    marks: `${base}/competicion/marcas`,
    stats: `${base}/competicion/estadisticas`,
    tournaments: `${base}/torneos`,
    tournament: (id: string) => `${base}/torneos/${id}`,
    bookings: `${base}/reservas`,
    newBooking: `${base}/reservas/new`,
    payments: `${base}/pagos`,
    playerPayments: (id: string) => `${base}/pagos/players/${id}`,
    announcements: `${base}/avisos`,
    announcement: (id: string) => `${base}/avisos/${id}`,
    players: `${base}/gestion/jugadores`,
    player: (id: string) => `${base}/gestion/jugadores/${id}`,
    groups: `${base}/gestion/grupos`,
    members: `${base}/gestion/miembros`,
    settings: `${base}/gestion/ajustes`,
    account: "/account",
  };
}

export type FamilyPlayer = { id: string; name: string; firstName: string; relation: "yo" | "familiar"; groupIds: string[] };

/**
 * The players this person is family of (their children, or themselves as
 * an adult player). Not the players they coach: for that, see the staff
 * tools. RLS already limits what comes back.
 */
export async function myFamily(scope: ClubScope): Promise<FamilyPlayer[]> {
  const { db, ctx, user } = scope;
  const [own, links] = await Promise.all([
    db.from("players").select("id, first_name, last_name, status").eq("club_id", ctx.clubId).eq("user_id", user.id),
    db.from("player_guardians").select("player_id").eq("club_id", ctx.clubId).eq("user_id", user.id),
  ]);
  const ownRows = must(own);
  const linkIds = must(links).map((l) => l.player_id);
  const guarded = linkIds.length
    ? must(await db.from("players").select("id, first_name, last_name, status").in("id", linkIds))
    : [];
  const all = [...ownRows.map((p) => ({ ...p, relation: "yo" as const })), ...guarded.map((p) => ({ ...p, relation: "familiar" as const }))].filter(
    (p) => p.status !== "left",
  );
  const ids = [...new Set(all.map((p) => p.id))];
  const groups = ids.length ? must(await db.from("group_players").select("player_id, group_id").in("player_id", ids)) : [];
  const seen = new Set<string>();
  return all.flatMap((p) => {
    if (seen.has(p.id)) return [];
    seen.add(p.id);
    return [
      {
        id: p.id,
        name: `${p.first_name} ${p.last_name}`,
        firstName: p.first_name,
        relation: p.relation,
        groupIds: groups.filter((g) => g.player_id === p.id).map((g) => g.group_id),
      },
    ];
  });
}

/** Groups this person coaches (as a coach member of the club). */
export async function myCoachedGroups(scope: ClubScope): Promise<string[]> {
  const { db, ctx, user } = scope;
  const members = must(
    await db.from("club_members").select("id").eq("club_id", ctx.clubId).eq("user_id", user.id).eq("status", "active"),
  );
  if (members.length === 0) return [];
  const rows = must(await db.from("group_coaches").select("group_id").in("member_id", members.map((m) => m.id)));
  return [...new Set(rows.map((r) => r.group_id))];
}

export function rolesLabel(scope: ClubScope): string {
  return scope.ctx.roles.map((r) => ROLE_LABELS[r]).join(" y ") || "Miembro";
}

/** What this person can do, in flags the model understands. */
export function abilities(scope: ClubScope) {
  const p = scope.ctx.permissions;
  const m = scope.ctx.modules;
  return {
    isAdmin: scope.ctx.roles.includes("admin"),
    isCoach: scope.ctx.roles.includes("coach"),
    isFamilyOrPlayer: scope.ctx.roles.includes("guardian") || scope.ctx.roles.includes("player"),
    seesAllPlayers: p.has("players.read.all"),
    seesAssignedPlayers: p.has("players.read.assigned"),
    managesTraining: p.has("training.manage.all") || p.has("training.manage.assigned"),
    recordsAttendance: p.has("attendance.record.all") || p.has("attendance.record.assigned"),
    seesTreasury: m.has("treasury") && p.has("treasury.read.all"),
    managesMembers: p.has("members.manage"),
    sendsAnnouncements: p.has("comms.send.all") || p.has("comms.send.assigned"),
    managesCompetition: m.has("competitions") && p.has("competitions.manage"),
    managesBookings: m.has("bookings") && p.has("bookings.manage"),
    managesTournaments: m.has("tournaments") && p.has("tournaments.manage"),
    managesClub: p.has("club.manage"),
  };
}

/** Clamp a yyyy-mm-dd range: at most `maxDays` long. */
export function clampRange(from: string, to: string, maxDays: number): { from: string; to: string } {
  const a = Date.parse(`${from}T00:00:00Z`);
  let b = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return { from, to };
  if (b < a) b = a;
  if (b - a > maxDays * 86_400_000) b = a + maxDays * 86_400_000;
  return { from, to: new Date(b).toISOString().slice(0, 10) };
}

export function addDaysIso(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Start of the sports season that contains `day` (1 August). */
export function seasonStart(day: string): string {
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7));
  return `${m >= 8 ? y : y - 1}-08-01`;
}

/**
 * Instant (ISO, UTC) of a local midnight in the club's time zone, so
 * ranges match the club's days and not the server's.
 */
export function localMidnightUtc(isoDay: string, timeZone: string): string {
  const guess = new Date(`${isoDay}T00:00:00Z`);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(guess);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  const offset = asUtc - guess.getTime();
  return new Date(guess.getTime() - offset).toISOString();
}

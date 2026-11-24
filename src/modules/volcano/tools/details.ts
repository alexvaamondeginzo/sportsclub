import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { findEvent, formatDistance, formatScore, formatTime, usesPool } from "@/modules/competitions/events";
import { gameWords } from "@/modules/competitions/catalog";
import { dayIn, directionsUrl, euros, longDate, longDateTime, timeIn } from "../format";
import type { ClubScope } from "../scope";
import { must, one, safely } from "../scope";
import { addDaysIso, clubLinks, localMidnightUtc, seasonStart } from "./shared";

const ATTENDANCE_WORDS = { present: "presente", absent: "faltó", excused: "falta justificada", late: "llegó tarde" } as const;
const RELATION_WORDS = { mother: "madre", father: "padre", legal_guardian: "tutor legal", other: "familiar" } as const;
const STATUS_WORDS = { trial: "a prueba", active: "activo", inactive: "de baja temporal", left: "baja" } as const;

function markText(sport: ClubScope["ctx"]["sport"], r: { event: string; time_ms: number | null; distance_cm: number | null; score_milli: number | null }) {
  const ev = findEvent(sport, r.event);
  const value =
    r.time_ms !== null ? formatTime(r.time_ms) : r.distance_cm !== null ? formatDistance(r.distance_cm) : r.score_milli !== null ? formatScore(r.score_milli) : "—";
  return { event: ev?.label ?? r.event.replaceAll("_", " "), mark: value };
}

/** A match: when, where, result and the call-up the person can see. */
export function gameDetailsTool(scope: ClubScope) {
  return tool({
    description:
      "Detalle de un partido por su id (sácalo del calendario): rival, fecha, lugar con enlace para llegar, resultado, y la convocatoria con titulares y estadísticas de los jugadores que la persona puede ver (una familia solo ve la fila de su hijo).",
    inputSchema: z.object({ gameId: z.uuid() }),
    execute: ({ gameId }) =>
      safely("game_details", async () => {
        const { db, ctx } = scope;
        if (!ctx.modules.has("competitions")) return { error: "El club no tiene la sección de partidos." };
        const g = one(await db.from("games").select("*").eq("club_id", ctx.clubId).eq("id", gameId).maybeSingle());
        if (!g) return { error: "No encuentro ese partido." };
        const [rows, group] = await Promise.all([
          db.from("game_players").select("player_id, starter, minutes, goals, assists, yellow_cards, red_cards").eq("game_id", gameId),
          g.group_id ? db.from("groups").select("name").eq("id", g.group_id).maybeSingle() : null,
        ]);
        const callup = must(rows);
        const names = callup.length
          ? must(await db.from("players").select("id, first_name, last_name").in("id", callup.map((r) => r.player_id)))
          : [];
        const nameOf = new Map(names.map((p) => [p.id, `${p.first_name} ${p.last_name}`]));
        const words = gameWords(ctx.sport);
        const place = g.place ?? (g.is_home ? ctx.branding.address : null);
        return {
          opponent: g.opponent,
          home: g.is_home,
          when: longDateTime(g.starts_at, ctx.timezone),
          day: dayIn(g.starts_at, ctx.timezone),
          time: timeIn(g.starts_at, ctx.timezone),
          team: group?.data?.name ?? null,
          competition: g.competition,
          place,
          directions: place ? directionsUrl(place) : null,
          status: g.status,
          result: g.status === "played" ? `${g.score_for}-${g.score_against}` : null,
          notes: g.notes,
          callupVisibleRows: callup.length,
          callupNote: "Solo aparecen los convocados que la persona puede ver. Si es una familia, verá solo a su jugador.",
          callup: callup.map((r) => ({
            name: nameOf.get(r.player_id) ?? "—",
            starter: r.starter,
            minutes: r.minutes,
            [words.score.toLowerCase()]: r.goals,
            assists: r.assists,
            ...(words.cards ? { yellowCards: r.yellow_cards, redCards: r.red_cards } : {}),
          })),
          link: clubLinks(ctx.slug).game(gameId),
        };
      }),
  });
}

/** A training session: when, where, coach and (for whoever takes the register) who is coming. */
export function sessionDetailsTool(scope: ClubScope) {
  return tool({
    description:
      "Detalle de un entrenamiento por su id (sácalo del calendario): hora, lugar, entrenador, notas y, si la persona pasa lista en esa sesión, la lista con quién ha dicho que no viene y la asistencia apuntada. Las familias ven solo lo de sus jugadores.",
    inputSchema: z.object({ sessionId: z.uuid() }),
    execute: ({ sessionId }) =>
      safely("session_details", async () => {
        const { db, ctx } = scope;
        if (!ctx.modules.has("training")) return { error: "El club no tiene la sección de entrenamientos." };
        const s = one(
          await db
            .from("training_sessions")
            .select("id, group_id, starts_at, ends_at, status, cancelled_reason, notes, venue_id, court_id, coach_member_id")
            .eq("club_id", ctx.clubId)
            .eq("id", sessionId)
            .maybeSingle());
        if (!s) return { error: "No encuentro ese entrenamiento." };
        const day = dayIn(s.starts_at, ctx.timezone);
        const [listed, venue, court, group, roster, club] = await Promise.all([
          db.rpc("club_sessions", {
            p_club: ctx.clubId,
            p_from: localMidnightUtc(day, ctx.timezone),
            p_to: localMidnightUtc(addDaysIso(day, 1), ctx.timezone),
          }),
          s.venue_id ? db.from("venues").select("name, address").eq("id", s.venue_id).maybeSingle() : null,
          s.court_id ? db.from("courts").select("name").eq("id", s.court_id).maybeSingle() : null,
          db.from("groups").select("name").eq("id", s.group_id).maybeSingle(),
          db.rpc("session_roster", { p_session: sessionId }),
          db.from("clubs").select("rsvp_close_hours").eq("id", ctx.clubId).maybeSingle(),
        ]);
        const row = must(listed).find((x) => x.id === sessionId);
        const v = venue?.data ?? null;
        const canSeeRoster = !roster.error && !!row?.can_record;
        const rosterRows = canSeeRoster ? must(roster) : [];
        const addr = v?.address ?? ctx.branding.address;
        return {
          group: group.data?.name ?? null,
          when: `${longDate(day)}, de ${timeIn(s.starts_at, ctx.timezone)} a ${timeIn(s.ends_at, ctx.timezone)}`,
          status: s.status === "cancelled" ? `cancelado${s.cancelled_reason ? `: ${s.cancelled_reason}` : ""}` : s.status,
          place: [v?.name, court?.data?.name].filter(Boolean).join(" · ") || null,
          address: v?.address ?? null,
          directions: addr ? directionsUrl(v?.address ?? `${v?.name ?? ""} ${ctx.branding.address ?? ""}`) : null,
          coach: row?.coach_name ?? null,
          notes: s.notes,
          rsvpRule: `Se cuenta con que van; quien no pueda, avisa en la app${club.data?.rsvp_close_hours ? ` hasta ${club.data.rsvp_close_hours} h antes` : " antes de que empiece"}.`,
          ...(canSeeRoster
            ? {
                roster: rosterRows.map((r) => ({
                  name: `${r.first_name} ${r.last_name}`,
                  trial: r.trial,
                  saidNotComing: r.rsvp === "no",
                  attendance: r.attendance ? ATTENDANCE_WORDS[r.attendance] : null,
                })),
                counts: { roster: row?.roster ?? rosterRows.length, notComing: row?.not_coming ?? 0, present: row?.present ?? 0 },
              }
            : {}),
          link: clubLinks(ctx.slug).session(sessionId),
        };
      }),
  });
}

/** A swimming / athletics / gymnastics competition and its marks. */
export function meetDetailsTool(scope: ClubScope) {
  return tool({
    description:
      "Detalle de una competición (natación, atletismo, gimnasia) por su id: fecha, lugar, piscina, y las marcas de los deportistas que la persona puede ver.",
    inputSchema: z.object({ meetId: z.uuid() }),
    execute: ({ meetId }) =>
      safely("meet_details", async () => {
        const { db, ctx } = scope;
        const m = one(await db.from("meets").select("*").eq("club_id", ctx.clubId).eq("id", meetId).maybeSingle());
        if (!m) return { error: "No encuentro esa competición." };
        const results = must(
          await db.from("meet_results").select("player_id, event, time_ms, distance_cm, score_milli, position").eq("meet_id", meetId),
        );
        const names = results.length
          ? must(await db.from("players").select("id, first_name, last_name").in("id", [...new Set(results.map((r) => r.player_id))]))
          : [];
        const nameOf = new Map(names.map((p) => [p.id, `${p.first_name} ${p.last_name}`]));
        return {
          name: m.name,
          when: longDate(m.held_on),
          place: m.place,
          directions: m.place ? directionsUrl(m.place) : null,
          pool: usesPool(ctx.sport) && m.pool_length ? `${m.pool_length} m` : null,
          notes: m.notes,
          results: results.map((r) => ({ athlete: nameOf.get(r.player_id) ?? "—", ...markText(ctx.sport, r), position: r.position })),
          link: clubLinks(ctx.slug).meet(meetId),
        };
      }),
  });
}

/** Everything the person may see about one player. */
export function playerProfileTool(scope: ClubScope) {
  return tool({
    description:
      "Ficha de un jugador por su id (de club_overview → myPlayers o de find_players): datos básicos, equipos, asistencia de los últimos 90 días, estadísticas de la temporada, marcas personales, recibos pendientes y, si quien pregunta es del equipo técnico o administración, contactos de la familia y observaciones de los entrenadores. Solo devuelve lo que la persona puede ver en la app.",
    inputSchema: z.object({ playerId: z.uuid() }),
    execute: ({ playerId }) =>
      safely("player_profile", async () => {
        const { db, ctx } = scope;
        const p = one(
          await db
            .from("players")
            .select("id, first_name, last_name, birth_date, status, joined_on, category_id, level_id, contact_email, contact_phone, user_id")
            .eq("club_id", ctx.clubId)
            .eq("id", playerId)
            .maybeSingle());
        if (!p) return { error: "No encuentro a ese jugador o no tienes acceso a su ficha." };
        const today = dayIn(scope.now, ctx.timezone);
        const since = addDaysIso(today, -90);
        const season = seasonStart(today);
        const staffView = ctx.roles.includes("admin") || ctx.roles.includes("coach");
        const [gp, cat, lvl, att, stats, marks, charges, family, notes] = await Promise.all([
          db.from("group_players").select("group_id").eq("player_id", playerId),
          p.category_id ? db.from("categories").select("name").eq("id", p.category_id).maybeSingle() : null,
          p.level_id ? db.from("levels").select("name").eq("id", p.level_id).maybeSingle() : null,
          ctx.modules.has("training")
            ? db.from("attendance").select("status, session_id").eq("player_id", playerId)
            : null,
          ctx.modules.has("competitions")
            ? db.from("game_players").select("game_id, starter, minutes, goals, assists, yellow_cards, red_cards").eq("player_id", playerId)
            : null,
          ctx.modules.has("competitions")
            ? db.from("meet_results").select("meet_id, event, time_ms, distance_cm, score_milli").eq("player_id", playerId)
            : null,
          ctx.modules.has("treasury") ? db.rpc("club_charges", { p_club: ctx.clubId, p_from: "2000-01-01", p_to: "2100-12-31" }) : null,
          staffView && ctx.modules.has("players") ? db.rpc("player_family", { p_club: ctx.clubId, p_player: playerId }) : null,
          staffView ? db.from("player_notes").select("body, created_at").eq("player_id", playerId).order("created_at", { ascending: false }).limit(5) : null,
        ]);
        const groupIds = must(gp).map((g) => g.group_id);
        const attAll = att && !att.error ? (att.data ?? []) : [];
        const statAll = stats && !stats.error ? (stats.data ?? []) : [];
        const markAll = marks && !marks.error ? (marks.data ?? []) : [];
        const sessionIds = [...new Set(attAll.map((a) => a.session_id))];
        const gameIds = [...new Set(statAll.map((r) => r.game_id))];
        const meetIds = [...new Set(markAll.map((r) => r.meet_id))];
        const [groupsRes, sessRes, gamesRes, meetsRes] = await Promise.all([
          groupIds.length ? db.from("groups").select("name").in("id", groupIds) : null,
          sessionIds.length
            ? db.from("training_sessions").select("id").in("id", sessionIds).gte("starts_at", localMidnightUtc(since, ctx.timezone))
            : null,
          gameIds.length
            ? db.from("games").select("id").in("id", gameIds).eq("status", "played").gte("starts_at", localMidnightUtc(season, ctx.timezone))
            : null,
          meetIds.length ? db.from("meets").select("id, held_on, name, pool_length").in("id", meetIds) : null,
        ]);
        const groups = groupsRes ? must(groupsRes) : [];
        const recentSessions = new Set((sessRes ? must(sessRes) : []).map((x) => x.id));
        const seasonGames = new Set((gamesRes ? must(gamesRes) : []).map((x) => x.id));
        const meetOf = new Map((meetsRes ? must(meetsRes) : []).map((x) => [x.id, x]));
        const attRows = attAll.filter((a) => recentSessions.has(a.session_id));
        const statRows = statAll.filter((r) => seasonGames.has(r.game_id));
        const words = gameWords(ctx.sport);
        // Personal bests: best mark per event (and pool in swimming).
        const best = new Map<string, { event: string; mark: string; meet: string; day: string; value: number; kind: string }>();
        for (const r of markAll) {
          const meet = meetOf.get(r.meet_id);
          const ev = findEvent(ctx.sport, r.event);
          const value = r.time_ms ?? r.distance_cm ?? r.score_milli;
          if (value === null) continue;
          const kind = r.time_ms !== null ? "time" : "more";
          const key = `${r.event}:${usesPool(ctx.sport) ? (meet?.pool_length ?? "") : ""}`;
          const prev = best.get(key);
          if (!prev || (kind === "time" ? value < prev.value : value > prev.value)) {
            best.set(key, {
              ...markText(ctx.sport, r),
              event: `${ev?.label ?? r.event}${usesPool(ctx.sport) && meet?.pool_length ? ` (piscina ${meet.pool_length} m)` : ""}`,
              meet: meet?.name ?? "",
              day: meet?.held_on ?? "",
              value,
              kind,
            });
          }
        }
        const mine = charges && !charges.error ? (charges.data ?? []).filter((c) => c.player_id === playerId) : [];
        const open = mine.filter((c) => c.status === "pending" || c.status === "partially_paid");
        const links = clubLinks(ctx.slug);
        const count = (s: string) => attRows.filter((a) => a.status === s).length;
        return {
          name: `${p.first_name} ${p.last_name}`,
          status: STATUS_WORDS[p.status],
          birthDate: p.birth_date,
          joinedOn: p.joined_on,
          category: cat?.data?.name ?? null,
          level: lvl?.data?.name ?? null,
          groups: groups.map((g) => g.name),
          hasOwnAccount: !!p.user_id,
          ...(staffView ? { contact: { email: p.contact_email, phone: p.contact_phone } } : {}),
          attendanceLast90Days: ctx.modules.has("training")
            ? { sessionsRecorded: attRows.length, present: count("present"), late: count("late"), excused: count("excused"), absent: count("absent") }
            : null,
          seasonStats: ctx.modules.has("competitions") && ctx.terms.family === "team"
            ? {
                since: season,
                gamesCalledUp: statRows.length,
                starts: statRows.filter((r) => r.starter).length,
                minutes: statRows.reduce((n, r) => n + (r.minutes ?? 0), 0),
                [words.score.toLowerCase()]: statRows.reduce((n, r) => n + r.goals, 0),
                assists: statRows.reduce((n, r) => n + r.assists, 0),
                ...(words.cards
                  ? { yellowCards: statRows.reduce((n, r) => n + r.yellow_cards, 0), redCards: statRows.reduce((n, r) => n + r.red_cards, 0) }
                  : {}),
              }
            : null,
          personalBests: [...best.values()].map((b) => ({ event: b.event, mark: b.mark, meet: b.meet, day: b.day })),
          payments: ctx.modules.has("treasury")
            ? {
                pendingTotal: euros(open.reduce((n, c) => n + c.amount_cents - Number(c.paid_cents), 0)),
                pending: open.map((c) => ({ concept: c.description, amount: euros(c.amount_cents - Number(c.paid_cents)), dueOn: c.due_on, overdue: c.due_on < today })),
              }
            : null,
          ...(family && !family.error
            ? {
                family: (family.data ?? [])
                  .filter((f) => f.kind !== "invitation")
                  .map((f) => ({
                    name: f.full_name,
                    relation: f.relationship ? RELATION_WORDS[f.relationship] : f.role === "player" ? "el propio jugador" : null,
                    email: f.email,
                    phone: f.phone,
                    receivesMessages: f.receives_comms,
                  })),
              }
            : {}),
          ...(notes && !notes.error && (notes.data ?? []).length
            ? { coachNotes: (notes.data ?? []).map((n) => ({ on: n.created_at.slice(0, 10), text: n.body })) }
            : {}),
          links: {
            file: staffView ? links.player(playerId) : links.home,
            payments: ctx.modules.has("treasury") ? links.payments : null,
            marks: ctx.modules.has("competitions") ? links.marks : null,
          },
        };
      }),
  });
}

/** Staff: search players by name (or list a group's). */
export function findPlayersTool(scope: ClubScope) {
  return tool({
    description:
      "Busca jugadores por nombre o lista los de un equipo/grupo. Para administración y entrenadores devuelve los jugadores que pueden ver (entrenadores: los de sus grupos); para familias, solo los suyos. Devuelve id para usar en player_profile.",
    inputSchema: z.object({
      query: z.string().max(80).optional().describe("Parte del nombre o apellido."),
      groupId: z.uuid().optional(),
      includeLeft: z.boolean().optional().describe("Incluir bajas."),
    }),
    execute: ({ query, groupId, includeLeft }) =>
      safely("find_players", async () => {
        const { db, ctx } = scope;
        const list = must(await db.rpc("club_player_list", { p_club: ctx.clubId }));
        const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
        const q = query ? norm(query) : "";
        const groups = must(await db.from("groups").select("id, name").eq("club_id", ctx.clubId));
        const gname = new Map(groups.map((g) => [g.id, g.name]));
        const rows = list
          .filter((p) => includeLeft || p.status !== "left")
          .filter((p) => !groupId || (p.group_ids ?? []).includes(groupId))
          .filter((p) => !q || norm(`${p.first_name} ${p.last_name}`).includes(q));
        return {
          total: rows.length,
          players: rows.slice(0, 40).map((p) => ({
            id: p.id,
            name: `${p.first_name} ${p.last_name}`,
            status: STATUS_WORDS[p.status],
            groups: (p.group_ids ?? []).map((g) => gname.get(g) ?? "—"),
            birthYear: p.birth_date?.slice(0, 4) ?? null,
            familyLinked: p.guardians > 0 || p.has_account,
          })),
          truncated: rows.length > 40,
        };
      }),
  });
}

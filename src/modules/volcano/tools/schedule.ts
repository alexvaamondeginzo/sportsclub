import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { dayIn, directionsUrl, longDate, longDateTime, timeIn } from "../format";
import type { ClubScope } from "../scope";
import { must, safely } from "../scope";
import { addDaysIso, clampRange, clubLinks, localMidnightUtc, myCoachedGroups, myFamily } from "./shared";

const KINDS = ["training", "games", "meets", "tournaments", "closures"] as const;
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "yyyy-mm-dd");

type Item = {
  kind: (typeof KINDS)[number];
  id: string;
  title: string;
  day: string;
  time: string | null;
  when: string;
  status: string;
  group: string | null;
  groupId: string | null;
  place: string | null;
  directions: string | null;
  mine: boolean;
  details: Record<string, unknown>;
  link: string;
};

/**
 * Calendar of everything that happens in the club between two days:
 * training sessions, matches, competitions, tournaments and days without
 * training. Past days give results. RLS decides what each person sees.
 */
export function scheduleTool(scope: ClubScope) {
  return tool({
    description:
      "Calendario del club entre dos fechas (por defecto, de hoy a 14 días): entrenamientos, partidos (rival, casa/fuera, lugar, resultado si ya se jugó), competiciones, torneos y días sin entrenamiento (festivos, cierres). Cada evento trae lugar, enlace para llegar y enlace a la app. Marca con mine=true lo que afecta a la persona (sus jugadores o los grupos que entrena). Para fechas pasadas devuelve resultados. Máximo 120 días por consulta.",
    inputSchema: z.object({
      from: isoDay.optional().describe("Primer día (yyyy-mm-dd, hora del club). Por defecto hoy."),
      to: isoDay.optional().describe("Último día incluido (yyyy-mm-dd). Por defecto from + 14 días."),
      kinds: z.array(z.enum(KINDS)).optional().describe("Qué tipos incluir. Por defecto todos los disponibles."),
      groupId: z.uuid().optional().describe("Solo un equipo/grupo."),
      onlyMine: z.boolean().optional().describe("Solo lo que afecta a la persona (sus jugadores o grupos)."),
    }),
    execute: (input) =>
      safely("schedule", async () => {
        const { db, ctx } = scope;
        const tz = ctx.timezone;
        const today = dayIn(scope.now, tz);
        const from = input.from ?? today;
        const range = clampRange(from, input.to ?? addDaysIso(from, 14), 120);
        const kinds = new Set(input.kinds?.length ? input.kinds : KINDS);
        const links = clubLinks(ctx.slug);
        const fromTs = localMidnightUtc(range.from, tz);
        const toTs = localMidnightUtc(addDaysIso(range.to, 1), tz);

        const [family, coached, groups] = await Promise.all([
          myFamily(scope),
          myCoachedGroups(scope),
          db.from("groups").select("id, name").eq("club_id", ctx.clubId),
        ]);
        const myGroups = new Set([...family.flatMap((p) => p.groupIds), ...coached]);
        const groupName = new Map(must(groups).map((g) => [g.id, g.name]));
        const clubPlace = ctx.branding.address;
        const items: Item[] = [];

        const wantTraining = kinds.has("training") && ctx.modules.has("training");
        const wantGames = kinds.has("games") && ctx.modules.has("competitions");
        const wantMeets = kinds.has("meets") && ctx.modules.has("competitions");
        const wantTournaments = kinds.has("tournaments") && ctx.modules.has("tournaments");
        const wantClosures = kinds.has("closures") && ctx.modules.has("training");

        const [sessions, venues, games, meets, tournaments, closures, rsvps] = await Promise.all([
          wantTraining ? db.rpc("club_sessions", { p_club: ctx.clubId, p_from: fromTs, p_to: toTs }) : null,
          wantTraining ? db.from("venues").select("name, address").eq("club_id", ctx.clubId) : null,
          wantGames
            ? db
                .from("games")
                .select("id, group_id, opponent, is_home, starts_at, place, competition, status, score_for, score_against, notes")
                .eq("club_id", ctx.clubId)
                .gte("starts_at", fromTs)
                .lt("starts_at", toTs)
                .order("starts_at")
            : null,
          wantMeets
            ? db.from("meets").select("id, name, held_on, place, pool_length, notes").eq("club_id", ctx.clubId).gte("held_on", range.from).lte("held_on", range.to)
            : null,
          wantTournaments
            ? db
                .from("tournaments")
                .select("id, name, starts_on, ends_on, status, registration_closes_at, families_can_enter, entry_fee_cents, play, format")
                .eq("club_id", ctx.clubId)
                .order("starts_on", { ascending: false, nullsFirst: true })
                .limit(60)
            : null,
          wantClosures
            ? db.from("club_closures").select("id, starts_on, ends_on, reason").eq("club_id", ctx.clubId).lte("starts_on", range.to).gte("ends_on", range.from)
            : null,
          wantTraining && family.length
            ? db.from("session_rsvps").select("session_id, player_id, response").in("player_id", family.map((p) => p.id))
            : null,
        ]);

        if (sessions) {
          const venueAddr = new Map((venues ? must(venues) : []).map((v) => [v.name, v.address]));
          const no = new Set((rsvps ? must(rsvps) : []).filter((r) => r.response === "no").map((r) => `${r.session_id}:${r.player_id}`));
          for (const s of must(sessions)) {
            const addr = s.venue_name ? (venueAddr.get(s.venue_name) ?? null) : null;
            const placeText = [s.venue_name, s.court_name].filter(Boolean).join(" · ") || null;
            const kids = family.filter((p) => p.groupIds.includes(s.group_id));
            items.push({
              kind: "training",
              id: s.id,
              title: `Entrenamiento · ${s.group_name}`,
              day: dayIn(s.starts_at, tz),
              time: `${timeIn(s.starts_at, tz)}–${timeIn(s.ends_at, tz)}`,
              when: longDateTime(s.starts_at, tz),
              status: s.status === "cancelled" ? `cancelado${s.cancelled_reason ? `: ${s.cancelled_reason}` : ""}` : "previsto",
              group: s.group_name,
              groupId: s.group_id,
              place: placeText ? `${placeText}${addr ? ` (${addr})` : ""}` : null,
              directions: addr ? directionsUrl(addr) : s.venue_name ? directionsUrl(`${s.venue_name} ${clubPlace ?? ""}`) : clubPlace ? directionsUrl(clubPlace) : null,
              mine: myGroups.has(s.group_id),
              details: {
                coach: s.coach_name,
                ...(kids.length ? { myPlayersAttending: kids.map((k) => ({ name: k.firstName, attends: !no.has(`${s.id}:${k.id}`) })) } : {}),
                ...(s.can_record ? { roster: s.roster, notComing: s.not_coming, attendanceTaken: s.recorded > 0, present: s.present } : {}),
              },
              link: links.session(s.id),
            });
          }
        }

        if (games) {
          for (const g of must(games)) {
            const place = g.place ?? (g.is_home ? clubPlace : null);
            const played = g.status === "played";
            items.push({
              kind: "games",
              id: g.id,
              title: `${g.is_home ? "Partido en casa" : "Partido fuera"} contra ${g.opponent}`,
              day: dayIn(g.starts_at, tz),
              time: timeIn(g.starts_at, tz),
              when: longDateTime(g.starts_at, tz),
              status: played ? `jugado ${g.score_for}-${g.score_against} (${resultWord(g.score_for, g.score_against)})` : g.status === "cancelled" ? "suspendido" : "previsto",
              group: g.group_id ? (groupName.get(g.group_id) ?? null) : null,
              groupId: g.group_id,
              place,
              directions: place ? directionsUrl(place) : null,
              mine: !g.group_id || myGroups.has(g.group_id),
              details: { competition: g.competition, home: g.is_home, notes: g.notes },
              link: links.game(g.id),
            });
          }
        }

        if (meets) {
          for (const m of must(meets)) {
            items.push({
              kind: "meets",
              id: m.id,
              title: `Competición · ${m.name}`,
              day: m.held_on,
              time: null,
              when: longDate(m.held_on),
              status: m.held_on < today ? "celebrada" : "prevista",
              group: null,
              groupId: null,
              place: m.place,
              directions: m.place ? directionsUrl(m.place) : null,
              mine: true,
              details: { pool: m.pool_length ? `${m.pool_length} m` : null, notes: m.notes },
              link: links.meet(m.id),
            });
          }
        }

        if (tournaments) {
          // Those that overlap the range (or have no date yet).
          const overlapping = must(tournaments).filter(
            (t) => (!t.starts_on || t.starts_on <= range.to) && (!(t.ends_on ?? t.starts_on) || (t.ends_on ?? t.starts_on)! >= range.from),
          );
          for (const t of overlapping) {
            const day = t.starts_on ?? range.from;
            items.push({
              kind: "tournaments",
              id: t.id,
              title: `Torneo · ${t.name}`,
              day,
              time: null,
              when: t.starts_on ? `${longDate(t.starts_on)}${t.ends_on && t.ends_on !== t.starts_on ? ` al ${longDate(t.ends_on)}` : ""}` : "fecha por decidir",
              status: t.status,
              group: null,
              groupId: null,
              place: clubPlace,
              directions: clubPlace ? directionsUrl(clubPlace) : null,
              mine: true,
              details: {
                registrationCloses: t.registration_closes_at ? longDateTime(t.registration_closes_at, tz) : null,
                familiesCanEnter: t.families_can_enter,
                entryFeeCents: t.entry_fee_cents,
                play: t.play,
                format: t.format,
              },
              link: links.tournament(t.id),
            });
          }
        }

        if (closures) {
          for (const c of must(closures)) {
            items.push({
              kind: "closures",
              id: c.id,
              title: `Sin entrenamientos: ${c.reason}`,
              day: c.starts_on,
              time: null,
              when: c.starts_on === c.ends_on ? longDate(c.starts_on) : `del ${longDate(c.starts_on)} al ${longDate(c.ends_on)}`,
              status: "cierre",
              group: null,
              groupId: null,
              place: null,
              directions: null,
              mine: true,
              details: {},
              link: links.training,
            });
          }
        }

        const filtered = items
          .filter((i) => !input.groupId || i.kind === "closures" || i.groupId === input.groupId)
          .filter((i) => !input.onlyMine || i.mine)
          .sort((a, b) => (a.day + (a.time ?? "")).localeCompare(b.day + (b.time ?? "")));
        const LIMIT = 80;
        return {
          range: { from: range.from, to: range.to, fromWords: longDate(range.from), toWords: longDate(range.to) },
          today,
          total: filtered.length,
          truncated: filtered.length > LIMIT,
          events: filtered.slice(0, LIMIT),
          sectionsMissing: [
            !ctx.modules.has("training") && "entrenamientos",
            !ctx.modules.has("competitions") && "partidos/competiciones",
            !ctx.modules.has("tournaments") && "torneos",
          ].filter(Boolean),
        };
      }),
  });
}

function resultWord(f: number | null, a: number | null): string {
  if (f === null || a === null) return "sin resultado";
  return f > a ? "victoria" : f < a ? "derrota" : "empate";
}

import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { clip, dayIn, euros, longDate, longDateTime, naturalName, timeIn } from "../format";
import type { ClubScope } from "../scope";
import { must, one, safely } from "../scope";
import { abilities, addDaysIso, clampRange, clubLinks, localMidnightUtc } from "./shared";

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "yyyy-mm-dd");

/** Charges and payments the person can see: their family's, or (treasury) anyone's. */
export function paymentsTool(scope: ClubScope) {
  return tool({
    description:
      "Recibos y pagos: lo pendiente (con vencimiento y si está atrasado), lo pagado recientemente y cómo pagar (IBAN, instrucciones del club). Una familia ve solo lo de sus jugadores; quien lleva los pagos puede filtrar por un jugador.",
    inputSchema: z.object({
      playerId: z.uuid().optional().describe("Solo un jugador."),
      includePaid: z.boolean().optional().describe("Incluir los últimos recibos pagados."),
    }),
    execute: ({ playerId, includePaid }) =>
      safely("payments", async () => {
        const { db, ctx } = scope;
        if (!ctx.modules.has("treasury")) return { error: "El club no gestiona los pagos en MAGMA." };
        const today = dayIn(scope.now, ctx.timezone);
        const [charges, settings] = await Promise.all([
          db.rpc("club_charges", { p_club: ctx.clubId, p_from: "2000-01-01", p_to: "2100-12-31" }),
          db.from("treasury_settings").select("iban, payment_instructions, legal_name").eq("club_id", ctx.clubId).maybeSingle(),
        ]);
        const all = must(charges).filter((c) => !playerId || c.player_id === playerId);
        const treasurer = abilities(scope).seesTreasury;
        if (treasurer && !playerId && all.length > 200) {
          return { note: "Hay muchos recibos en el club: usa treasury_overview para el resumen o indica un jugador.", total: all.length };
        }
        const open = all.filter((c) => c.status === "pending" || c.status === "partially_paid");
        const paid = all.filter((c) => c.status === "paid").slice(-10).reverse();
        const s = settings.data;
        return {
          pendingTotal: euros(open.reduce((n, c) => n + c.amount_cents - Number(c.paid_cents), 0)),
          pending: open.map((c) => ({
            player: naturalName(c.player_name),
            concept: c.description,
            amount: euros(c.amount_cents),
            stillToPay: euros(c.amount_cents - Number(c.paid_cents)),
            dueOn: c.due_on,
            overdue: c.due_on < today,
          })),
          ...(includePaid ? { recentlyPaid: paid.map((c) => ({ player: naturalName(c.player_name), concept: c.description, amount: euros(c.amount_cents), dueOn: c.due_on })) } : {}),
          howToPay: s ? { holder: s.legal_name, iban: s.iban, instructions: clip(s.payment_instructions, 600) } : null,
          link: playerId && treasurer ? clubLinks(ctx.slug).playerPayments(playerId) : clubLinks(ctx.slug).payments,
        };
      }),
  });
}

/** Treasury staff: how collections are going. */
export function treasuryOverviewTool(scope: ClubScope) {
  return tool({
    description:
      "Solo para quien lleva los pagos del club: resumen de un periodo (debido, cobrado, atrasado, nº de pagos) y la lista de jugadores con recibos atrasados (morosidad) con importe y antigüedad.",
    inputSchema: z.object({
      from: isoDay.optional().describe("Inicio del periodo (por defecto, día 1 del mes actual)."),
      to: isoDay.optional().describe("Fin del periodo (por defecto, hoy)."),
    }),
    execute: ({ from, to }) =>
      safely("treasury_overview", async () => {
        const { db, ctx } = scope;
        if (!abilities(scope).seesTreasury) return { error: "Solo quien lleva los pagos del club puede ver este resumen." };
        const today = dayIn(scope.now, ctx.timezone);
        const f = from ?? `${today.slice(0, 7)}-01`;
        const t = to ?? today;
        const [summary, debtors] = await Promise.all([
          db.rpc("treasury_summary", { p_club: ctx.clubId, p_from: f, p_to: t }),
          db.rpc("treasury_debtors", { p_club: ctx.clubId }),
        ]);
        const sum = must(summary)[0];
        const debt = must(debtors);
        return {
          period: { from: f, to: t },
          summary: sum
            ? {
                due: euros(sum.due_cents),
                collectedOfDue: euros(sum.due_paid_cents),
                collectedInPeriod: euros(sum.collected_cents),
                overdueNow: euros(sum.overdue_cents),
                playersWithOverdue: sum.overdue_players,
                payments: sum.payments,
              }
            : null,
          debtors: debt.slice(0, 40).map((d) => ({
            player: naturalName(d.player_name),
            playerId: d.player_id,
            overdue: euros(d.overdue_cents),
            charges: d.charges,
            oldestDue: d.oldest_due,
          })),
          debtorsTotal: debt.length,
          link: clubLinks(ctx.slug).payments,
        };
      }),
  });
}

/** Announcements the person received. */
export function announcementsTool(scope: ClubScope) {
  return tool({
    description: "Avisos del club que le han llegado a la persona (título, texto, autor, fecha, si está leído). Puede pedir solo los no leídos o buscar por palabra.",
    inputSchema: z.object({
      unreadOnly: z.boolean().optional(),
      search: z.string().max(80).optional(),
      limit: z.number().int().min(1).max(30).optional(),
    }),
    execute: ({ unreadOnly, search, limit }) =>
      safely("announcements", async () => {
        const { db, ctx } = scope;
        if (!ctx.modules.has("comms")) return { error: "El club no usa los avisos de MAGMA." };
        const rows = must(await db.rpc("my_announcements", { p_club: ctx.clubId, p_limit: 50 }));
        const q = search?.toLowerCase();
        const list = rows
          .filter((a) => !unreadOnly || !a.read_at)
          .filter((a) => !q || `${a.title} ${a.body}`.toLowerCase().includes(q))
          .slice(0, limit ?? 10);
        const links = clubLinks(ctx.slug);
        return {
          unreadCount: rows.filter((a) => !a.read_at && !a.mine).length,
          announcements: list.map((a) => ({
            title: a.title,
            text: clip(a.body, 700),
            author: a.author_name,
            publishedAt: longDateTime(a.published_at, ctx.timezone),
            read: !!a.read_at || a.mine,
            pinned: a.pinned,
            link: links.announcement(a.id),
          })),
        };
      }),
  });
}

/** Court bookings: mine, the rules and what is free on a day. */
export function bookingsTool(scope: ClubScope) {
  return tool({
    description:
      "Reservas de pistas: mis próximas reservas, las normas del club (horario, duración, antelación, cancelación) y la ocupación de un día (qué está libre). No reserva: para reservar, enlaza a la app.",
    inputSchema: z.object({ day: isoDay.optional().describe("Día a consultar (por defecto hoy).") }),
    execute: ({ day }) =>
      safely("bookings", async () => {
        const { db, ctx } = scope;
        if (!ctx.modules.has("bookings")) return { error: "El club no tiene reservas de pistas en MAGMA." };
        const d = day ?? dayIn(scope.now, ctx.timezone);
        const [mine, settings, busy, courts] = await Promise.all([
          db.rpc("my_bookings", { p_club: ctx.clubId }),
          db.from("booking_settings").select("*").eq("club_id", ctx.clubId).maybeSingle(),
          db.rpc("court_day", { p_club: ctx.clubId, p_day: d }),
          db.from("courts").select("id, name, venue_id").eq("club_id", ctx.clubId).eq("active", true),
        ]);
        const courtName = new Map(must(courts).map((c) => [c.id, c.name]));
        const s = settings.data;
        const links = clubLinks(ctx.slug);
        return {
          myBookings: must(mine).map((b) => ({
            when: `${longDate(dayIn(b.starts_at, ctx.timezone))}, ${timeIn(b.starts_at, ctx.timezone)}–${timeIn(b.ends_at, ctx.timezone)}`,
            court: [b.venue_name, b.court_name].filter(Boolean).join(" · "),
            canCancel: b.can_cancel,
          })),
          rules: s
            ? {
                membersCanBook: s.members_can_book,
                opens: s.open_time?.slice(0, 5),
                closes: s.close_time?.slice(0, 5),
                slotMinutes: s.slot_minutes,
                maxMinutes: s.max_minutes,
                daysAhead: s.days_ahead,
                maxActiveBookings: s.max_active,
                cancelUntilHoursBefore: s.cancel_hours,
              }
            : null,
          day: { day: d, words: longDate(d) },
          courts: [...courtName.values()],
          busy: must(busy).map((b) => ({
            court: courtName.get(b.court_id) ?? "—",
            from: timeIn(b.starts_at, ctx.timezone),
            to: timeIn(b.ends_at, ctx.timezone),
            what: b.kind === "training" ? "entrenamiento" : b.mine ? "tu reserva" : "ocupada",
          })),
          links: { bookings: links.bookings, book: links.newBooking },
        };
      }),
  });
}

/** Tournaments: open ones, dates, and the person's entries. */
export function tournamentsTool(scope: ClubScope) {
  return tool({
    description: "Torneos del club: estado, fechas, inscripción (si está abierta, hasta cuándo, precio) y las inscripciones de los jugadores de la persona. Con tournamentId, la lista de inscritos.",
    inputSchema: z.object({ tournamentId: z.uuid().optional() }),
    execute: ({ tournamentId }) =>
      safely("tournaments", async () => {
        const { db, ctx } = scope;
        if (!ctx.modules.has("tournaments")) return { error: "El club no tiene torneos en MAGMA." };
        const links = clubLinks(ctx.slug);
        if (tournamentId) {
          const [t, entries] = await Promise.all([
            db.from("tournaments").select("*").eq("club_id", ctx.clubId).eq("id", tournamentId).maybeSingle(),
            db.rpc("tournament_entry_list", { p_tournament: tournamentId }),
          ]);
          const row = one(t);
          if (!row) return { error: "No encuentro ese torneo." };
          return {
            name: row.name,
            status: row.status,
            description: clip(row.description, 600),
            dates: row.starts_on ? `${longDate(row.starts_on)}${row.ends_on && row.ends_on !== row.starts_on ? ` – ${longDate(row.ends_on)}` : ""}` : null,
            registrationCloses: row.registration_closes_at ? longDateTime(row.registration_closes_at, ctx.timezone) : null,
            entryFee: euros(row.entry_fee_cents),
            maxEntries: row.max_entries,
            format: row.format,
            play: row.play,
            entries: entries.error
              ? []
              : (entries.data ?? []).map((e) => ({ player: e.player_name, partner: e.partner_name, mine: e.mine, seed: e.seed, group: e.group_no })),
            link: links.tournament(tournamentId),
          };
        }
        const rows = must(
          await db
            .from("tournaments")
            .select("id, name, status, starts_on, ends_on, registration_closes_at, entry_fee_cents, families_can_enter, max_entries")
            .eq("club_id", ctx.clubId)
            .order("starts_on", { ascending: false })
            .limit(20),
        );
        return {
          tournaments: rows.map((t) => ({
            id: t.id,
            name: t.name,
            status: t.status,
            dates: t.starts_on ? longDate(t.starts_on) : "por decidir",
            registrationCloses: t.registration_closes_at ? longDateTime(t.registration_closes_at, ctx.timezone) : null,
            familiesCanEnter: t.families_can_enter,
            entryFee: euros(t.entry_fee_cents),
            link: links.tournament(t.id),
          })),
          link: links.tournaments,
        };
      }),
  });
}

/** Coaches and admins: attendance over a period. */
export function attendanceReportTool(scope: ClubScope) {
  return tool({
    description:
      "Para entrenadores y administración: asistencia a los entrenamientos en un periodo (por defecto, últimos 30 días): sesiones, % de asistencia por sesión y jugadores con más faltas. Solo los grupos que la persona puede ver.",
    inputSchema: z.object({ groupId: z.uuid().optional(), from: isoDay.optional(), to: isoDay.optional() }),
    execute: ({ groupId, from, to }) =>
      safely("attendance_report", async () => {
        const { db, ctx } = scope;
        const can = abilities(scope);
        if (!ctx.modules.has("training")) return { error: "El club no tiene la sección de entrenamientos." };
        if (!(can.recordsAttendance || can.managesTraining || can.seesAllPlayers)) {
          return { error: "Este informe es para el equipo técnico y la administración. Puedes preguntar por la asistencia de tus jugadores." };
        }
        const today = dayIn(scope.now, ctx.timezone);
        const range = clampRange(from ?? addDaysIso(today, -30), to ?? today, 366);
        const sessions = must(
          await db.rpc("club_sessions", {
            p_club: ctx.clubId,
            p_from: localMidnightUtc(range.from, ctx.timezone),
            p_to: localMidnightUtc(addDaysIso(range.to, 1), ctx.timezone),
          }),
        ).filter((s) => (!groupId || s.group_id === groupId) && s.status !== "cancelled" && s.recorded > 0);
        const ids = sessions.map((s) => s.id);
        const att = ids.length ? must(await db.from("attendance").select("player_id, status, session_id").in("session_id", ids)) : [];
        const absences = new Map<string, number>();
        for (const a of att) if (a.status === "absent") absences.set(a.player_id, (absences.get(a.player_id) ?? 0) + 1);
        const top = [...absences.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
        const names = top.length ? must(await db.from("players").select("id, first_name, last_name").in("id", top.map(([id]) => id))) : [];
        const nameOf = new Map(names.map((p) => [p.id, `${p.first_name} ${p.last_name}`]));
        const present = sessions.reduce((n, s) => n + s.present, 0);
        const recorded = sessions.reduce((n, s) => n + s.recorded, 0);
        return {
          range,
          sessionsWithRegister: sessions.length,
          overallAttendance: recorded ? `${Math.round((present / recorded) * 100)} %` : null,
          bySession: sessions.slice(-30).map((s) => ({
            day: dayIn(s.starts_at, ctx.timezone),
            group: s.group_name,
            present: s.present,
            recorded: s.recorded,
            rate: s.recorded ? `${Math.round((s.present / s.recorded) * 100)} %` : null,
          })),
          mostAbsences: top.map(([id, n]) => ({ player: nameOf.get(id) ?? "—", playerId: id, absences: n })),
          link: clubLinks(ctx.slug).attendance,
        };
      }),
  });
}

/** Admins: the people of the club (staff and families with an account). */
export function membersTool(scope: ClubScope) {
  return tool({
    description: "Solo administración del club: personas con cuenta en el club (nombre, correo, perfil, estado). Puede buscar por nombre o filtrar por perfil.",
    inputSchema: z.object({
      query: z.string().max(80).optional(),
      role: z.enum(["admin", "coach", "guardian", "player"]).optional(),
    }),
    execute: ({ query, role }) =>
      safely("members", async () => {
        const { db, ctx } = scope;
        if (!abilities(scope).managesMembers) return { error: "Solo la administración del club puede ver la lista de miembros." };
        const rows = must(await db.rpc("club_member_list", { p_club: ctx.clubId }));
        const q = query?.toLowerCase();
        const list = rows
          .filter((m) => !role || m.role === role)
          .filter((m) => !q || `${m.full_name} ${m.email}`.toLowerCase().includes(q));
        const roleWords = { admin: "Administración", coach: "Entrenador", guardian: "Familia", player: "Jugador" } as Record<string, string>;
        return {
          total: list.length,
          byRole: Object.fromEntries(Object.keys(roleWords).map((r) => [roleWords[r], rows.filter((m) => m.role === r && m.status === "active").length])),
          members: list.slice(0, 50).map((m) => ({ name: m.full_name, email: m.email, role: roleWords[m.role] ?? m.role, status: m.status })),
          link: clubLinks(ctx.slug).members,
        };
      }),
  });
}

/** Team sports: the season so far. */
export function teamStatsTool(scope: ClubScope) {
  return tool({
    description: "Deportes de equipo: balance de la temporada (desde el 1 de agosto) de un equipo o del club: victorias, empates, derrotas, goles/puntos a favor y en contra, racha y últimos 5 resultados.",
    inputSchema: z.object({ groupId: z.uuid().optional(), from: isoDay.optional() }),
    execute: ({ groupId, from }) =>
      safely("team_stats", async () => {
        const { db, ctx } = scope;
        if (!ctx.modules.has("competitions")) return { error: "El club no tiene la sección de partidos." };
        const today = dayIn(scope.now, ctx.timezone);
        const y = Number(today.slice(0, 4));
        const start = from ?? (Number(today.slice(5, 7)) >= 8 ? `${y}-08-01` : `${y - 1}-08-01`);
        let q = db
          .from("games")
          .select("opponent, starts_at, score_for, score_against, is_home, group_id")
          .eq("club_id", ctx.clubId)
          .eq("status", "played")
          .gte("starts_at", localMidnightUtc(start, ctx.timezone))
          .order("starts_at");
        if (groupId) q = q.eq("group_id", groupId);
        const games = must(await q);
        const res = games.map((g) => ((g.score_for ?? 0) > (g.score_against ?? 0) ? "V" : (g.score_for ?? 0) < (g.score_against ?? 0) ? "D" : "E"));
        let streak = 0;
        for (let i = res.length - 1; i >= 0 && res[i] === res.at(-1); i--) streak++;
        return {
          since: start,
          played: games.length,
          won: res.filter((r) => r === "V").length,
          drawn: res.filter((r) => r === "E").length,
          lost: res.filter((r) => r === "D").length,
          scored: games.reduce((n, g) => n + (g.score_for ?? 0), 0),
          conceded: games.reduce((n, g) => n + (g.score_against ?? 0), 0),
          currentStreak: res.length ? `${streak} ${res.at(-1) === "V" ? "victorias" : res.at(-1) === "D" ? "derrotas" : "empates"}` : null,
          lastFive: games.slice(-5).map((g) => `${dayIn(g.starts_at, ctx.timezone)} ${g.is_home ? "vs" : "en casa de"} ${g.opponent}: ${g.score_for}-${g.score_against}`),
          link: clubLinks(ctx.slug).stats,
        };
      }),
  });
}

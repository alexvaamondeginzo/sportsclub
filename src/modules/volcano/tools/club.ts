import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { MODULES } from "@/core/auth/roles";
import { directionsUrl, longDateTime } from "../format";
import type { ClubScope } from "../scope";
import { must, safely } from "../scope";
import { abilities, clubLinks, myCoachedGroups, myFamily, rolesLabel } from "./shared";

const MODULE_WORDS: Record<(typeof MODULES)[number], string> = {
  players: "Jugadores y familias",
  coaches: "Equipo técnico",
  training: "Entrenamientos y asistencia",
  treasury: "Pagos y cuotas",
  comms: "Avisos",
  bookings: "Reservas de pistas",
  tournaments: "Torneos",
  competitions: "Partidos / competiciones",
  volcano: "Volcano",
  inventory: "Material",
  medical: "Salud",
};

/** The club, the person and where things are: the first thing Volcano looks at. */
export function clubOverviewTool(scope: ClubScope) {
  return tool({
    description:
      "Datos del club y de quien pregunta: nombre, deporte, contacto, dirección, instalaciones (sedes) con enlace para llegar, equipos/grupos con sus entrenadores, perfil y permisos de la persona, sus jugadores (hijos o ella misma) y enlaces a cada sección de la app. Úsala primero cuando la pregunta dependa del club o de la persona.",
    inputSchema: z.object({}),
    execute: () =>
      safely("club_overview", async () => {
        const { db, ctx } = scope;
        const links = clubLinks(ctx.slug);
        const [venues, courts, groups, coaches, staff, family, coached, categories] = await Promise.all([
          db.from("venues").select("id, name, address, active").eq("club_id", ctx.clubId).eq("active", true).order("name"),
          ctx.modules.has("bookings") || ctx.modules.has("training")
            ? db.from("courts").select("id, name, venue_id, active").eq("club_id", ctx.clubId).eq("active", true)
            : Promise.resolve({ data: [], error: null }),
          db.from("groups").select("id, name, category_id, active").eq("club_id", ctx.clubId).eq("active", true).order("name"),
          db.from("group_coaches").select("group_id, member_id, is_lead").eq("club_id", ctx.clubId),
          db.rpc("club_staff", { p_club: ctx.clubId }),
          myFamily(scope),
          myCoachedGroups(scope),
          db.from("categories").select("id, name").eq("club_id", ctx.clubId),
        ]);
        const staffRows = must(staff);
        const byMember = new Map(staffRows.map((s) => [s.member_id, s]));
        const catName = new Map(must(categories).map((c) => [c.id, c.name]));
        const courtRows = must(courts);
        const b = ctx.branding;
        return {
          club: {
            name: b.displayName,
            sport: ctx.sport ? ctx.terms.label : "sin elegir",
            sportFamily: ctx.terms.family,
            words: { place: ctx.terms.place, group: ctx.terms.group, groups: ctx.terms.groups, competitionSection: ctx.terms.competition },
            timezone: ctx.timezone,
            nowLocal: longDateTime(scope.now, ctx.timezone),
            contact: { email: b.contactEmail, phone: b.contactPhone, website: b.website },
            address: b.address,
            addressDirections: b.address ? directionsUrl(b.address) : null,
            sections: [...ctx.modules].map((m) => MODULE_WORDS[m]).filter(Boolean),
          },
          venues: must(venues).map((v) => ({
            id: v.id,
            name: v.name,
            address: v.address,
            directions: directionsUrl(v.address ? `${v.address}` : `${v.name} ${b.address ?? ""}`),
            // «pistas», «campos», «piscinas»… (ver club.words.place)
            spaces: courtRows.filter((c) => c.venue_id === v.id).map((c) => c.name),
          })),
          groups: must(groups).map((g) => ({
            id: g.id,
            name: g.name,
            category: g.category_id ? (catName.get(g.category_id) ?? null) : null,
            coaches: must(coaches)
              .filter((c) => c.group_id === g.id)
              .map((c) => ({ name: byMember.get(c.member_id)?.full_name ?? "—", lead: c.is_lead })),
            mine: family.some((p) => p.groupIds.includes(g.id)) || coached.includes(g.id),
          })),
          staff: staffRows.map((s) => ({ name: s.full_name, role: s.role === "admin" ? "Administración / directiva" : "Entrenador" })),
          me: {
            name: scope.user.fullName || null,
            profile: rolesLabel(scope),
            can: abilities(scope),
            myPlayers: family.map((p) => ({ id: p.id, name: p.name, relation: p.relation, groupIds: p.groupIds })),
            groupsICoach: coached,
          },
          appLinks: links,
        };
      }),
  });
}

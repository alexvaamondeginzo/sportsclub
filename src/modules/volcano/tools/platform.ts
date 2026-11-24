import "server-only";
import { tool } from "ai";
import { z } from "zod";
import type { VolcanoScope } from "../scope";
import { must, safely } from "../scope";

/** Platform console: the clubs on MAGMA (no personal data, only counts). */
export function platformOverviewTool(scope: Extract<VolcanoScope, { kind: "platform" }>) {
  return tool({
    description:
      "Consola de la plataforma MAGMA: clubes dados de alta con su estado, plan, módulos, nº de miembros activos y jugadores, administradores e invitaciones pendientes. Solo recuentos, sin datos personales.",
    inputSchema: z.object({ query: z.string().max(80).optional().describe("Parte del nombre o dirección del club.") }),
    execute: ({ query }) =>
      safely("platform_overview", async () => {
        const rows = must(await scope.db.rpc("platform_clubs"));
        const q = query?.toLowerCase();
        const list = rows.filter((c) => !q || `${c.name} ${c.slug}`.toLowerCase().includes(q));
        return {
          totalClubs: rows.length,
          byStatus: rows.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.status]: (acc[c.status] ?? 0) + 1 }), {}),
          clubs: list.slice(0, 60).map((c) => ({
            name: c.name,
            slug: c.slug,
            status: c.status,
            plan: c.plan_key,
            subscription: c.subscription,
            trialEndsAt: c.trial_ends_at,
            modules: c.modules,
            activeMembers: c.active_members,
            players: c.players,
            admins: c.admins,
            pendingAdminInvites: c.pending_admin_invites,
            createdAt: c.created_at?.slice(0, 10),
            consoleLink: `/platform/clubs/${c.club_id}`,
          })),
        };
      }),
  });
}

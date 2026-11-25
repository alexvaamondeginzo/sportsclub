import "server-only";
import type { GatewayProviderOptions } from "@ai-sdk/gateway";
import { gateway, isStepCount, ToolLoopAgent, type ToolSet } from "ai";
import { ROLE_LABELS } from "@/core/auth/roles";
import { volcanoModels, webSearchEnabled } from "./config";
import { dayIn, longDateTime } from "./format";
import { volcanoInstructions } from "./instructions";
import type { VolcanoScope } from "./scope";
import { clubOverviewTool } from "./tools/club";
import {
  announcementsTool,
  attendanceReportTool,
  bookingsTool,
  membersTool,
  paymentsTool,
  teamStatsTool,
  tournamentsTool,
  treasuryOverviewTool,
} from "./tools/club-more";
import { findPlayersTool, gameDetailsTool, meetDetailsTool, playerProfileTool, sessionDetailsTool } from "./tools/details";
import { platformOverviewTool } from "./tools/platform";
import { scheduleTool } from "./tools/schedule";
import { abilities } from "./tools/shared";
import { weatherTool } from "./tools/weather";

/**
 * The tools for this person: only the ones that make sense for their club
 * (its sections) and profile. Hiding a tool is about focus, not security:
 * every tool still reads with the person's own permissions.
 */
export function volcanoTools(scope: VolcanoScope): ToolSet {
  const web: ToolSet = webSearchEnabled()
    ? // Parallel in «fast» mode, set here (not by the model), is free on AI Gateway.
      { web_search: gateway.tools.parallelSearch({ mode: "fast", maxResults: 4, maxCharsTotal: 6000, location: "es" }) }
    : {};
  if (scope.kind === "platform") {
    return { platform_overview: platformOverviewTool(scope), weather: weatherTool(scope), ...web };
  }
  const m = scope.ctx.modules;
  const can = abilities(scope);
  const staff = can.isAdmin || can.isCoach;
  return {
    club_overview: clubOverviewTool(scope),
    schedule: scheduleTool(scope),
    weather: weatherTool(scope),
    ...(m.has("players") ? { player_profile: playerProfileTool(scope), find_players: findPlayersTool(scope) } : {}),
    ...(m.has("training") ? { session_details: sessionDetailsTool(scope) } : {}),
    ...(m.has("training") && staff ? { attendance_report: attendanceReportTool(scope) } : {}),
    ...(m.has("competitions") ? { game_details: gameDetailsTool(scope), meet_details: meetDetailsTool(scope) } : {}),
    ...(m.has("competitions") && scope.ctx.terms.family === "team" ? { team_stats: teamStatsTool(scope) } : {}),
    ...(m.has("treasury") ? { payments: paymentsTool(scope) } : {}),
    ...(can.seesTreasury ? { treasury_overview: treasuryOverviewTool(scope) } : {}),
    ...(m.has("comms") ? { announcements: announcementsTool(scope) } : {}),
    ...(m.has("bookings") ? { bookings: bookingsTool(scope) } : {}),
    ...(m.has("tournaments") ? { tournaments: tournamentsTool(scope) } : {}),
    ...(can.managesMembers ? { members: membersTool(scope) } : {}),
    ...web,
  };
}

const SECTION_WORDS: Record<string, string> = {
  players: "jugadores",
  training: "entrenamientos",
  treasury: "pagos",
  comms: "avisos",
  bookings: "reservas",
  tournaments: "torneos",
  competitions: "partidos/competiciones",
};

export function instructionsFor(scope: VolcanoScope): string {
  const tz = scope.kind === "club" ? scope.ctx.timezone : "Europe/Madrid";
  const base = { nowLocal: longDateTime(scope.now, tz), todayIso: dayIn(scope.now, tz), personName: scope.user.fullName || null, webSearch: webSearchEnabled() };
  if (scope.kind === "platform") return volcanoInstructions({ kind: "platform", ...base });
  const { ctx } = scope;
  const can = abilities(scope);
  return volcanoInstructions({
    kind: "club",
    ...base,
    clubName: ctx.branding.displayName,
    sport: ctx.sport ? ctx.terms.label : "sin elegir",
    sportFamily: ctx.terms.family,
    words: { place: ctx.terms.place, group: ctx.terms.group, groups: ctx.terms.groups, competition: ctx.terms.competition },
    timezone: ctx.timezone,
    profile: ctx.roles.map((r) => ROLE_LABELS[r]).join(" y ") || "Miembro",
    isStaff: can.isAdmin || can.isCoach,
    isAdmin: can.isAdmin,
    sections: [...ctx.modules].map((k) => SECTION_WORDS[k]).filter(Boolean),
  });
}

/** One agent per request: tools close over this person's session and club. */
export function createVolcanoAgent(scope: VolcanoScope) {
  const { main, fallbacks } = volcanoModels();
  return new ToolLoopAgent({
    model: main,
    instructions: instructionsFor(scope),
    tools: volcanoTools(scope),
    // Few steps and short answers: every step resends the instructions and tools.
    stopWhen: isStepCount(6),
    maxOutputTokens: 900,
    providerOptions: {
      gateway: {
        models: fallbacks,
        disallowPromptTraining: true,
        tags: ["volcano", scope.kind],
      } satisfies GatewayProviderOptions,
    },
  });
}

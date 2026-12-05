export const ROLES = ["admin", "coach", "player", "guardian"] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES = ["admin", "coach"] as const satisfies readonly Role[];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrador",
  coach: "Entrenador",
  player: "Jugador",
  guardian: "Familia",
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** Permission keys, mirrored from public.permissions (migration 0200). */
export const PERMISSIONS = [
  "club.manage",
  "members.manage",
  "audit.read",
  "players.read.all",
  "players.read.assigned",
  "players.write",
  "coaches.manage",
  "groups.manage",
  "groups.roster.assigned",
  "training.manage.all",
  "training.manage.assigned",
  "attendance.record.all",
  "attendance.record.assigned",
  "treasury.read.all",
  "treasury.write",
  "comms.send.all",
  "comms.send.assigned",
  "bookings.manage",
  "tournaments.manage",
  "tournaments.results",
  "competitions.manage",
  "photos.manage",
  "site.manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const MODULES = ["players", "coaches", "training", "treasury", "comms", "bookings", "tournaments", "competitions", "fantasy", "stickers", "photos", "volcano", "inventory", "medical"] as const;
export type ModuleKey = (typeof MODULES)[number];

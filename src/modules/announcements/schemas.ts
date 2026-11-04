import { z } from "zod";

export const AUDIENCE_ROLES = ["guardian", "player", "coach", "assistant", "admin"] as const;
export const AUDIENCE_ROLE_LABELS: Record<(typeof AUDIENCE_ROLES)[number], string> = {
  guardian: "Familias",
  player: "Jugadores con cuenta",
  coach: "Entrenadores",
  assistant: "Ayudantes",
  admin: "Administración",
};

export const announcementSchema = z
  .object({
    slug: z.string(),
    title: z.string({ error: "Escribe un título." }).trim().min(1, { error: "Escribe un título." }).max(140, { error: "Máximo 140 caracteres." }),
    body: z.string({ error: "Escribe el aviso." }).trim().min(1, { error: "Escribe el aviso." }).max(5000, { error: "Máximo 5000 caracteres." }),
    audience: z.enum(["club", "some"]),
    roles: z.array(z.enum(AUDIENCE_ROLES)).max(5),
    groups: z.array(z.uuid()).max(200),
    players: z.array(z.uuid()).max(500),
  })
  .refine((d) => d.audience === "club" || d.roles.length + d.groups.length + d.players.length > 0, {
    path: ["audience"],
    error: "Elige a quién va el aviso.",
  });

export type Target =
  | { kind: "club" }
  | { kind: "role"; role_key: string }
  | { kind: "group"; group_id: string }
  | { kind: "player"; player_id: string };

/** The targets stored with an announcement, from what was chosen in the form. */
export function toTargets(d: Pick<z.infer<typeof announcementSchema>, "audience" | "roles" | "groups" | "players">): Target[] {
  if (d.audience === "club") return [{ kind: "club" }];
  return [
    ...d.roles.map((role_key) => ({ kind: "role" as const, role_key })),
    ...[...new Set(d.groups)].map((group_id) => ({ kind: "group" as const, group_id })),
    ...[...new Set(d.players)].map((player_id) => ({ kind: "player" as const, player_id })),
  ];
}

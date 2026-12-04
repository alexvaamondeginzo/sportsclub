import { z } from "zod";

export { AUDIENCE_ROLE_LABELS, AUDIENCE_ROLES } from "./audience";
import { AUDIENCE_ROLES } from "./audience";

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

/** The optional poll that goes with an announcement. */
export const pollSchema = z
  .object({
    poll: z.enum(["on"]).optional().transform((v) => v === "on"),
    pollQuestion: z.string().trim().max(200, { error: "Máximo 200 caracteres." }).optional(),
    pollOptions: z.array(z.string().trim().max(100, { error: "Máximo 100 caracteres por opción." })).max(10),
    pollMultiple: z.enum(["on"]).optional().transform((v) => v === "on"),
    pollNamed: z.enum(["on"]).optional().transform((v) => v === "on"),
    pollCloses: z
      .string()
      .optional()
      .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), { error: "Elige una fecha." }),
  })
  .superRefine((d, ctx) => {
    if (!d.poll) return;
    if (!d.pollQuestion) ctx.addIssue({ code: "custom", path: ["pollQuestion"], message: "Escribe la pregunta." });
    const options = distinctOptions(d.pollOptions);
    if (options.length < 2) ctx.addIssue({ code: "custom", path: ["pollOptions"], message: "Pon al menos dos opciones distintas." });
  });

/** Non-empty options, each once (case does not matter), in their order. */
export function distinctOptions(options: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of options) {
    const o = raw.trim();
    if (!o || seen.has(o.toLowerCase())) continue;
    seen.add(o.toLowerCase());
    out.push(o);
  }
  return out;
}

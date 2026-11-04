import { z } from "zod";

export const groupSchema = z.object({
  slug: z.string(),
  groupId: z.uuid().optional(),
  name: z.string({ error: "Escribe el nombre del grupo." }).min(1, { error: "Escribe el nombre del grupo." }).max(80, { error: "Máximo 80 caracteres." }),
  categoryId: z.uuid().optional(),
});

export const groupRefSchema = z.object({ slug: z.string(), groupId: z.uuid() });

export const groupActiveSchema = groupRefSchema.extend({ active: z.enum(["true", "false"]).transform((v) => v === "true") });

export const rosterChangeSchema = groupRefSchema.extend({ playerId: z.uuid() });

export function readRosterAdd(formData: FormData) {
  return groupRefSchema.extend({ playerIds: z.array(z.uuid()).min(1, { error: "Marca al menos un jugador." }) }).safeParse({
    slug: formData.get("slug"),
    groupId: formData.get("groupId"),
    playerIds: formData.getAll("playerIds"),
  });
}

export const coachChangeSchema = groupRefSchema.extend({
  memberId: z.uuid(),
  lead: z.enum(["true", "false"]).optional().transform((v) => v === "true"),
});

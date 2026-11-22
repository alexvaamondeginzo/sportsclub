import { SPORTS } from "@/core/sports";
import { z } from "zod";
import { MODULES } from "@/core/auth/roles";
import { emailSchema } from "@/modules/auth/schemas";

export { TIMEZONES } from "./timezones";
import { TIMEZONES } from "./timezones";

export const slugSchema = z
  .string({ error: "Escribe la dirección del club." })
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/, {
    error: "Solo minúsculas, números y guiones (3 a 48 caracteres, sin guion al principio ni al final).",
  });

export const createClubSchema = z.object({
  name: z.string({ error: "Escribe el nombre del club." }).min(2, { error: "Mínimo 2 caracteres." }).max(120),
  slug: slugSchema,
  adminEmail: emailSchema,
  timezone: z.enum(TIMEZONES.map((t) => t.value) as [string, ...string[]], { error: "Elige una zona horaria." }),
  sport: z.enum(SPORTS, { error: "Elige el deporte del club." }),
});

export const clubIdSchema = z.uuid();

export const setStatusSchema = z.object({
  clubId: clubIdSchema,
  status: z.enum(["trial", "active", "suspended"]),
});

export const setModuleSchema = z.object({
  clubId: clubIdSchema,
  module: z.enum(MODULES),
  enabled: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export const inviteAdminSchema = z.object({ clubId: clubIdSchema, email: emailSchema });

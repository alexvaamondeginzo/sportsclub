import { z } from "zod";
import { MODULES } from "@/core/auth/roles";
import { emailSchema } from "@/modules/auth/schemas";

export const TIMEZONES = [
  { value: "Europe/Madrid", label: "España peninsular y Baleares" },
  { value: "Atlantic/Canary", label: "Canarias" },
  { value: "Europe/Lisbon", label: "Portugal" },
  { value: "Europe/Warsaw", label: "Polonia" },
] as const;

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

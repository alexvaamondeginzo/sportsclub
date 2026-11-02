import { z } from "zod";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, { error: "Color no válido." }).transform((v) => v.toLowerCase());
const optional = <T extends z.ZodType>(schema: T) => schema.optional().transform((v) => v ?? null);

export const brandingSchema = z.object({
  slug: z.string(),
  displayName: z.string({ error: "Escribe el nombre comercial." }).min(2, { error: "Mínimo 2 caracteres." }).max(120),
  primaryColor: hex,
  secondaryColor: hex,
  contactEmail: optional(z.email({ error: "Correo no válido." }).max(254)),
  contactPhone: optional(z.string().max(32, { error: "Máximo 32 caracteres." })),
  website: optional(z.url({ protocol: /^https$/, error: "Tiene que empezar por https://" }).max(300)),
  address: optional(z.string().max(300, { error: "Máximo 300 caracteres." })),
});

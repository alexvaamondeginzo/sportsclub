import { z } from "zod";
import { isHHMM } from "./slots";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Elige un día." });
const hhmm = z.string().refine(isHHMM, { error: "Elige una hora." });

export const bookSchema = z
  .object({
    slug: z.string(),
    courtId: z.uuid({ error: "Elige una pista." }),
    day,
    time: hhmm,
    minutes: z.coerce.number().int().min(15).max(720),
    kind: z.enum(["member", "club", "block"]).default("member"),
    title: z.string().trim().max(80, { error: "Máximo 80 caracteres." }).optional(),
    note: z.string().trim().max(200, { error: "Máximo 200 caracteres." }).optional(),
  })
  .refine((d) => d.kind === "member" || (d.title ?? "").length > 0, { path: ["title"], error: "Escribe para qué es." });

export const bookingSettingsSchema = z
  .object({
    slug: z.string(),
    openTime: hhmm,
    closeTime: hhmm,
    slotMinutes: z.coerce.number().int().refine((v) => [30, 45, 60, 90].includes(v)),
    maxMinutes: z.coerce.number().int().min(30).max(240),
    daysAhead: z.coerce.number().int().min(1).max(60),
    maxActive: z.coerce.number().int().min(1).max(20),
    cancelHours: z.coerce.number().int().min(0).max(72),
    membersCanBook: z.enum(["on"]).optional().transform((v) => v === "on"),
  })
  .refine((d) => d.closeTime > d.openTime, { path: ["closeTime"], error: "El cierre tiene que ser después de la apertura." })
  .refine((d) => d.maxMinutes >= d.slotMinutes, { path: ["maxMinutes"], error: "Tiene que ser al menos una franja." });

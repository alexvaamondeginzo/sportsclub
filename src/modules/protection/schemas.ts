import { z } from "zod";

export const REQUEST_STATUSES = ["open", "in_progress", "closed"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = { open: "Recibida", in_progress: "En marcha", closed: "Cerrada" };

export const helpSchema = z.object({
  slug: z.string(),
  message: z
    .string({ error: "Cuéntanos qué pasa." })
    .trim()
    .min(10, { error: "Cuéntanos un poco más (al menos 10 letras)." })
    .max(4000, { error: "Máximo 4000 caracteres." }),
  wantsContact: z.literal("on").optional(),
  contactPhone: z.string().trim().max(32, { error: "Máximo 32 caracteres." }).optional(),
});

export const requestStatusSchema = z.object({ slug: z.string(), requestId: z.uuid(), status: z.enum(REQUEST_STATUSES) });

export const requestNoteSchema = z.object({
  slug: z.string(),
  requestId: z.uuid(),
  body: z.string({ error: "Escribe la nota." }).trim().min(1, { error: "Escribe la nota." }).max(4000, { error: "Máximo 4000 caracteres." }),
});

export const protectionSettingsSchema = z.object({
  slug: z.string(),
  delegate: z.union([z.uuid(), z.literal("")]).optional(),
  email: z.union([z.email({ error: "Revisa el correo." }), z.literal("")]).optional(),
  phone: z.string().trim().max(32, { error: "Máximo 32 caracteres." }).optional(),
  certificateMonths: z.coerce.number({ error: "Pon un número de meses." }).int().min(1, { error: "Entre 1 y 60 meses." }).max(60, { error: "Entre 1 y 60 meses." }),
});

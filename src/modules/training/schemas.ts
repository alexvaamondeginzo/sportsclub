import { z } from "zod";
import { ATTENDANCE_STATUSES } from "./catalog";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Usa el formato HH:MM." });
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Elige una fecha." });

export const scheduleSchema = z
  .object({
    slug: z.string(),
    groupId: z.uuid(),
    scheduleId: z.uuid().optional(),
    weekday: z.coerce.number().int().min(1).max(7),
    startTime: time,
    endTime: time,
    courtId: z.uuid().optional(),
    validFrom: day,
    validUntil: day.optional(),
  })
  .refine((v) => v.endTime > v.startTime, { error: "Tiene que terminar después de empezar.", path: ["endTime"] })
  .refine((v) => !v.validUntil || v.validUntil >= v.validFrom, { error: "La fecha de fin no puede ser anterior al inicio.", path: ["validUntil"] });

export const scheduleRefSchema = z.object({ slug: z.string(), groupId: z.uuid(), scheduleId: z.uuid() });

export const sessionSchema = z
  .object({
    slug: z.string(),
    sessionId: z.uuid().optional(),
    groupId: z.uuid({ error: "Elige el grupo." }),
    day,
    startTime: time,
    endTime: time,
    courtId: z.uuid().optional(),
    coachId: z.uuid().optional(),
    notes: z.string().max(500, { error: "Máximo 500 caracteres." }).optional(),
  })
  .refine((v) => v.endTime > v.startTime, { error: "Tiene que terminar después de empezar.", path: ["endTime"] });

export const cancelSessionSchema = z.object({
  slug: z.string(),
  sessionId: z.uuid(),
  reason: z.string({ error: "Indica el motivo." }).min(1, { error: "Indica el motivo." }).max(200, { error: "Máximo 200 caracteres." }),
});

export const sessionRefSchema = z.object({ slug: z.string(), sessionId: z.uuid() });

export const attendanceSchema = z.object({
  slug: z.string(),
  sessionId: z.uuid(),
  entries: z
    .array(z.object({ playerId: z.uuid(), status: z.enum(ATTENDANCE_STATUSES) }))
    .min(1)
    .max(200),
  /** When the list was taken on the phone (sent later if there was no signal). */
  markedAt: z.iso.datetime({ offset: true }).optional(),
});

export const rsvpSchema = z.object({
  slug: z.string(),
  sessionId: z.uuid(),
  playerId: z.uuid(),
  attending: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export const closureSchema = z
  .object({
    slug: z.string(),
    startsOn: day,
    endsOn: day.optional(),
    reason: z.string({ error: "Indica el motivo." }).min(1, { error: "Indica el motivo." }).max(120, { error: "Máximo 120 caracteres." }),
  })
  .refine((v) => !v.endsOn || v.endsOn >= v.startsOn, { error: "El último día no puede ser anterior al primero.", path: ["endsOn"] });

export const closureRefSchema = z.object({ slug: z.string(), closureId: z.uuid() });

export const rsvpDeadlineSchema = z.object({
  slug: z.string(),
  hours: z.coerce.number().int().min(0).max(72),
  reminders: z.enum(["on", "off"]).default("off"),
});

export const hoursSchema = z.object({
  slug: z.string(),
  memberId: z.uuid({ error: "Elige a la persona." }),
  workedOn: day,
  minutes: z.coerce.number({ error: "Escribe los minutos." }).int().min(1, { error: "Mínimo 1 minuto." }).max(1440, { error: "Máximo 24 horas." }),
  notes: z.string().max(280).optional(),
});

export const hoursEditSchema = z.object({
  slug: z.string(),
  hoursId: z.uuid(),
  minutes: z.coerce.number().int().min(1).max(1440),
});

export const hoursRefSchema = z.object({ slug: z.string(), hoursId: z.uuid() });

export const trialPlayerSchema = z.object({
  slug: z.string(),
  sessionId: z.uuid(),
  firstName: z.string({ error: "Escribe el nombre." }).trim().min(1, { error: "Escribe el nombre." }).max(80, { error: "Máximo 80 caracteres." }),
  lastName: z.string({ error: "Escribe los apellidos." }).trim().min(1, { error: "Escribe los apellidos." }).max(120, { error: "Máximo 120 caracteres." }),
  phone: z.string().trim().max(32, { error: "Máximo 32 caracteres." }).optional(),
});

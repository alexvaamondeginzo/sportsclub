import { z } from "zod";

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Como mucho ${max} caracteres.` })
    .optional()
    .transform((v) => (v ? v : null));

const day = z.string({ error: "Elige una fecha." }).regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Elige una fecha." });

export const gameSchema = z.object({
  slug: z.string(),
  gameId: z.uuid().optional(),
  opponent: z.string({ error: "Escribe el rival." }).trim().min(2, { error: "Escribe el rival." }).max(120),
  isHome: z.enum(["home", "away"]).default("home"),
  day,
  time: z.string({ error: "Escribe la hora." }).regex(/^\d{2}:\d{2}$/, { error: "Escribe la hora." }),
  place: optText(160),
  competition: optText(120),
  groupId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  notes: optText(2000),
});

const score = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (v === undefined || v === "") return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 999) {
      ctx.addIssue({ code: "custom", message: "Un número entre 0 y 999." });
      return z.NEVER;
    }
    return n;
  });

// «Jugado» needs a score: typed here, or added up from the periods (checked in the action).
export const resultSchema = z.object({
  slug: z.string(),
  gameId: z.uuid(),
  status: z.enum(["scheduled", "played", "cancelled"]),
  scoreFor: score,
  scoreAgainst: score,
});

export const meetSchema = z.object({
  slug: z.string(),
  meetId: z.uuid().optional(),
  name: z.string({ error: "Escribe un nombre." }).trim().min(2, { error: "Escribe un nombre." }).max(120),
  day,
  place: optText(160),
  pool: z.enum(["", "25", "50"]).optional().transform((v) => (v ? Number(v) : null)),
  notes: optText(2000),
});

export const markSchema = z.object({
  slug: z.string(),
  meetId: z.uuid(),
  playerId: z.uuid({ error: "Elige un deportista." }),
  event: z.string({ error: "Elige la prueba." }).regex(/^[a-z0-9_]{2,40}$/, { error: "Elige la prueba." }),
  // Optional only when a gymnastics score comes as D + E.
  mark: z.string().trim().max(20).optional().transform((v) => v || null),
  wind: z.string().trim().max(10).optional().transform((v) => v || null),
  dScore: z.string().trim().max(10).optional().transform((v) => v || null),
  eScore: z.string().trim().max(10).optional().transform((v) => v || null),
  penalty: z.string().trim().max(10).optional().transform((v) => v || null),
  position: z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 999) {
        ctx.addIssue({ code: "custom", message: "Un número entre 1 y 999." });
        return z.NEVER;
      }
      return n;
    }),
});

const optPosition = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > 999) {
      ctx.addIssue({ code: "custom", message: "Un número entre 1 y 999." });
      return z.NEVER;
    }
    return n;
  });

const optDay = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      ctx.addIssue({ code: "custom", message: "Elige una fecha." });
      return z.NEVER;
    }
    return v;
  });

export const relaySchema = z.object({
  slug: z.string(),
  meetId: z.uuid(),
  event: z.string({ error: "Elige la prueba." }).regex(/^[a-z0-9_]{2,40}$/, { error: "Elige la prueba." }),
  teamName: z.string({ error: "Ponle nombre al equipo." }).trim().min(1, { error: "Ponle nombre al equipo." }).max(60),
  mark: z.string().trim().max(20).optional().transform((v) => v || null),
  position: optPosition,
});

export const standardSchema = z.object({
  slug: z.string(),
  label: z.string({ error: "Escribe para qué es la mínima." }).trim().min(2, { error: "Escribe para qué es la mínima." }).max(80),
  event: z.string({ error: "Elige la prueba." }).regex(/^[a-z0-9_]{2,40}$/, { error: "Elige la prueba." }),
  mark: z.string({ error: "Escribe la marca." }).trim().min(1, { error: "Escribe la marca." }).max(20),
  sex: z.enum(["", "female", "male"]).optional().transform((v) => v || null),
  categoryId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  pool: z.enum(["", "25", "50"]).optional().transform((v) => (v ? Number(v) : null)),
  validUntil: optDay,
});

export const concussionSchema = z
  .object({
    slug: z.string(),
    concussionId: z.uuid().optional(),
    playerId: z.uuid({ error: "Elige el jugador." }),
    gameId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
    happenedOn: day,
    symptomsClearedOn: optDay,
    clearanceOn: optDay,
    notes: optText(500),
  })
  .superRefine((v, ctx) => {
    if (v.symptomsClearedOn && v.symptomsClearedOn < v.happenedOn)
      ctx.addIssue({ code: "custom", path: ["symptomsClearedOn"], message: "No puede ser antes del golpe." });
    if (v.clearanceOn && v.clearanceOn < v.happenedOn) ctx.addIssue({ code: "custom", path: ["clearanceOn"], message: "No puede ser antes del golpe." });
  });

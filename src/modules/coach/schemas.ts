import { z } from "zod";
import { CATEGORIES, INJURY_KINDS, PHASES } from "./catalog";

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Como mucho ${max} caracteres.` })
    .optional()
    .transform((v) => (v ? v : null));
const day = z.string({ error: "Elige una fecha." }).regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Elige una fecha." });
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
const minutes = z.coerce
  .number({ error: "Escribe los minutos." })
  .int({ error: "Minutos enteros." })
  .min(1, { error: "Entre 1 y 120 minutos." })
  .max(120, { error: "Entre 1 y 120 minutos." });

export const exerciseSchema = z.object({
  slug: z.string(),
  name: z.string({ error: "Ponle nombre." }).trim().min(2, { error: "Ponle nombre." }).max(80),
  description: z.string({ error: "Explica el ejercicio." }).trim().min(2, { error: "Explica el ejercicio." }).max(1000),
  phase: z.enum(PHASES, { error: "Elige la parte de la sesión." }),
  category: z.enum(CATEGORIES, { error: "Elige el tipo." }),
  minutes,
  material: optText(120),
});

export const planItemSchema = z.object({
  slug: z.string(),
  sessionId: z.uuid(),
  // «t:<key>» (MAGMA), «e:<uuid>» (club) or «custom».
  source: z.string().regex(/^(t:[a-z0-9_]{2,40}|e:[0-9a-f-]{36}|custom)$/, { error: "Elige un ejercicio." }),
  phase: z.enum(PHASES, { error: "Elige la parte de la sesión." }),
  name: optText(80),
  minutes: z.union([minutes, z.literal("").transform(() => null)]).optional(),
});

export const copyPlanSchema = z.object({ slug: z.string(), sessionId: z.uuid(), fromSessionId: z.uuid({ error: "Elige una sesión." }) });

export const injurySchema = z
  .object({
    slug: z.string(),
    injuryId: z.uuid().optional(),
    playerId: z.uuid({ error: "Elige el jugador." }),
    kind: z.enum(INJURY_KINDS, { error: "Elige el tipo de lesión." }),
    bodyPart: z.string({ error: "Escribe la zona." }).trim().min(2, { error: "Escribe la zona." }).max(60),
    happenedOn: day,
    expectedReturnOn: optDay,
    returnedOn: optDay,
    notes: optText(500),
  })
  .superRefine((v, ctx) => {
    if (v.expectedReturnOn && v.expectedReturnOn < v.happenedOn)
      ctx.addIssue({ code: "custom", path: ["expectedReturnOn"], message: "No puede ser antes de la lesión." });
    if (v.returnedOn && v.returnedOn < v.happenedOn) ctx.addIssue({ code: "custom", path: ["returnedOn"], message: "No puede ser antes de la lesión." });
  });

export const evaluationSchema = z.object({
  slug: z.string(),
  playerId: z.uuid(),
  seasonId: z.uuid(),
  term: z.coerce.number().int().min(1).max(3),
  comment: optText(1000),
  publish: z.enum(["draft", "published"]).default("draft"),
});

// The button pressed says what happened: «score|for|3», «yellow», «sub», «note».
const evt = z
  .string()
  .regex(/^(score\|(for|against)\|[1-6]|yellow|red|sub|note)$/, { error: "Elige qué ha pasado." })
  .transform((v) => {
    const [kind, side, points] = v.split("|");
    return { kind: kind as "score" | "yellow" | "red" | "sub" | "note", side: side as "for" | "against" | undefined, points: points ? Number(points) : undefined };
  });

export const liveEventSchema = z.object({
  slug: z.string(),
  gameId: z.uuid(),
  minute: z.coerce.number({ error: "Minuto." }).int().min(0, { error: "Entre 0 y 200." }).max(200, { error: "Entre 0 y 200." }),
  evt,
  playerId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  playerOutId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  note: optText(140),
});

export const boardSchema = z.object({
  slug: z.string(),
  boardId: z.uuid().optional(),
  name: z.string({ error: "Ponle nombre." }).trim().min(1, { error: "Ponle nombre." }).max(60),
  data: z.string().max(60_000),
});

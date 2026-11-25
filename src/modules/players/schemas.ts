import { z } from "zod";
import { emailSchema } from "@/modules/auth/schemas";
import { CONSENT_KINDS, PLAYER_STATUSES, RELATIONSHIPS, SEXES } from "./catalog";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Usa el formato AAAA-MM-DD." });
const pastDate = isoDate.refine((v) => !Number.isNaN(Date.parse(v)) && v >= "1900-01-01" && v <= new Date().toISOString().slice(0, 10), {
  error: "Revisa la fecha.",
});

export const playerFieldsSchema = z
  .object({
    firstName: z.string({ error: "Escribe el nombre." }).min(1, { error: "Escribe el nombre." }).max(80, { error: "Máximo 80 caracteres." }),
    lastName: z.string({ error: "Escribe los apellidos." }).min(1, { error: "Escribe los apellidos." }).max(120, { error: "Máximo 120 caracteres." }),
    birthDate: pastDate.optional(),
    contactEmail: emailSchema.optional(),
    contactPhone: z.string().max(32, { error: "Máximo 32 caracteres." }).optional(),
    categoryId: z.uuid().optional(),
    levelId: z.uuid().optional(),
    joinedOn: isoDate.optional(),
    sex: z.enum(SEXES).optional(),
    municipality: z.string().trim().max(80, { error: "Máximo 80 caracteres." }).optional(),
    adapted: z.literal("on").optional(),
  });

export const playerFormSchema = playerFieldsSchema.extend({ slug: z.string(), playerId: z.uuid().optional() });

export const playerRefSchema = z.object({ slug: z.string(), playerId: z.uuid() });

export const playerStatusSchema = playerRefSchema.extend({ status: z.enum(PLAYER_STATUSES) });

export const familyInviteSchema = playerRefSchema.extend({
  email: emailSchema,
  role: z.enum(["guardian", "player"]),
  relationship: z.enum(RELATIONSHIPS).default("legal_guardian"),
  canManage: z.literal("on").optional(),
  receivesComms: z.literal("on").optional(),
});

export const familyInvitationRefSchema = playerRefSchema.extend({ invitationId: z.uuid() });

export const guardianRefSchema = playerRefSchema.extend({ userId: z.uuid() });

export const guardianOptionsSchema = guardianRefSchema.extend({
  canManage: z.literal("on").optional(),
  receivesComms: z.literal("on").optional(),
});

export const consentSchema = playerRefSchema.extend({
  kind: z.enum(CONSENT_KINDS),
  method: z.enum(["app", "paper"]),
});

export const consentRefSchema = playerRefSchema.extend({ consentId: z.uuid() });

const careText = z.string().trim().max(1000, { error: "Máximo 1000 caracteres." }).optional();

export const careSchema = playerRefSchema.extend({
  emergencyName: z.string().trim().max(120, { error: "Máximo 120 caracteres." }).optional(),
  emergencyPhone: z.string().trim().max(32, { error: "Máximo 32 caracteres." }).optional(),
  allergies: careText,
  conditions: careText,
  medication: careText,
  notes: careText,
  healthConsent: z.literal("on").optional(),
});

import { z } from "zod";
import { SPORTS } from "@/core/sports";
import { emailSchema } from "@/modules/auth/schemas";
import { EDITION_STATUSES, GENDERS, INSTITUTION_KINDS, SCHOOL_CATEGORIES, SCHOOL_KINDS, TEAM_STATUSES } from "./catalog";

const name = (what: string, max = 120) =>
  z.string({ error: `Escribe ${what}.` }).trim().min(2, { error: "Mínimo 2 caracteres." }).max(max, { error: `Máximo ${max} caracteres.` });
const optionalText = (max: number) => z.string().trim().max(max, { error: `Máximo ${max} caracteres.` }).optional();
const day = z.iso.date({ error: "Pon una fecha." });
const time = z.string({ error: "Pon una hora." }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Hora en formato 17:30." });
const count = z.coerce.number({ error: "Pon un número." }).int({ error: "Pon un número entero." }).min(0, { error: "Entre 0 y 60." }).max(60, { error: "Entre 0 y 60." });

export const createInstitutionSchema = z.object({
  name: name("el nombre de la institución"),
  slug: z
    .string({ error: "Escribe la dirección." })
    .regex(/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])$/, { error: "Solo minúsculas, números y guiones." }),
  kind: z.enum(INSTITUTION_KINDS, { error: "Elige el tipo." }),
  adminEmail: emailSchema,
  subsidyKeyword: z.string().trim().min(5, { error: "Mínimo 5 caracteres." }).max(60).optional(),
});

const base = { slug: z.string() };

export const inviteSchema = z.object({ ...base, email: emailSchema, role: z.enum(["admin", "staff"], { error: "Elige el papel." }) });
export const invitationIdSchema = z.object({ ...base, invitationId: z.uuid() });
export const memberIdSchema = z.object({ ...base, memberId: z.uuid() });

export const schoolSchema = z.object({
  ...base,
  schoolId: z.uuid().optional(),
  name: name("el nombre del centro"),
  municipality: optionalText(80),
  kind: z.enum(SCHOOL_KINDS),
  code: optionalText(20),
});
export const schoolIdSchema = z.object({ ...base, schoolId: z.uuid() });
export const schoolInviteSchema = z.object({ ...base, schoolId: z.uuid(), email: emailSchema });
export const schoolMemberIdSchema = z.object({ ...base, memberId: z.uuid() });

export const facilitySchema = z
  .object({
    ...base,
    facilityId: z.uuid().optional(),
    name: name("el nombre de la instalación"),
    address: optionalText(200),
    municipality: optionalText(80),
    opensAt: time,
    closesAt: time,
  })
  .refine((v) => v.opensAt < v.closesAt, { path: ["closesAt"], error: "Cierra después de abrir." });
export const facilityIdSchema = z.object({ ...base, facilityId: z.uuid() });
export const spaceSchema = z.object({ ...base, facilityId: z.uuid(), name: name("el nombre del espacio", 60) });
export const spaceIdSchema = z.object({ ...base, facilityId: z.uuid(), spaceId: z.uuid() });

export const slotSchema = z
  .object({
    ...base,
    facilityId: z.uuid(),
    spaceId: z.uuid({ error: "Elige el espacio." }),
    // A club id, or «otro» with a label (maintenance, school games…).
    assignee: z.string({ error: "Elige a quién se asigna." }).min(1, { error: "Elige a quién se asigna." }),
    label: optionalText(80),
    weekday: z.coerce.number({ error: "Elige el día." }).int().min(1).max(7),
    startsAt: time,
    endsAt: time,
    validFrom: day,
    validTo: day.optional(),
    notes: optionalText(300),
  })
  .refine((v) => v.startsAt < v.endsAt, { path: ["endsAt"], error: "Termina después de empezar." })
  .refine((v) => !v.validTo || v.validTo >= v.validFrom, { path: ["validTo"], error: "No puede acabar antes de empezar." })
  .refine((v) => v.assignee !== "otro" || (v.label && v.label.length >= 2), { path: ["label"], error: "Escribe para qué es." });
export const slotIdSchema = z.object({ ...base, facilityId: z.uuid(), slotId: z.uuid() });

export const editionSchema = z
  .object({
    ...base,
    editionId: z.uuid().optional(),
    name: name("el nombre de la edición"),
    startsOn: day,
    endsOn: day,
    registrationClosesOn: day,
    notes: optionalText(2000),
  })
  .refine((v) => v.endsOn >= v.startsOn, { path: ["endsOn"], error: "Acaba después de empezar." });
export const editionStatusSchema = z.object({ ...base, editionId: z.uuid(), status: z.enum(EDITION_STATUSES) });

export const competitionSchema = z.object({
  ...base,
  editionId: z.uuid(),
  sport: z.enum(SPORTS, { error: "Elige el deporte." }),
  category: z.enum(SCHOOL_CATEGORIES, { error: "Elige la categoría." }),
  gender: z.enum(GENDERS, { error: "Elige si es mixto, femenino o masculino." }),
});
export const competitionIdSchema = z.object({ ...base, editionId: z.uuid(), competitionId: z.uuid() });

/** A school or a club enters a team. `entrant` is «school:<id>» or «club:<slug>». */
export const enterTeamSchema = z.object({
  competitionId: z.uuid(),
  entrant: z.string().regex(/^(school:[0-9a-f-]{36}|club:[a-z0-9-]{2,60})$/),
  name: name("el nombre del equipo", 80),
  femaleCount: count,
  maleCount: count,
});
export const withdrawTeamSchema = z.object({ teamId: z.uuid(), entrant: z.string().regex(/^(school:[0-9a-f-]{36}|club:[a-z0-9-]{2,60})$/) });
export const teamStatusSchema = z.object({ ...base, editionId: z.uuid(), competitionId: z.uuid(), teamId: z.uuid(), status: z.enum(TEAM_STATUSES) });

export const matchSchema = z
  .object({
    ...base,
    editionId: z.uuid(),
    competitionId: z.uuid(),
    round: z.coerce.number({ error: "Pon la jornada." }).int().min(1, { error: "De 1 a 99." }).max(99, { error: "De 1 a 99." }),
    homeTeam: z.uuid({ error: "Elige el equipo local." }),
    awayTeam: z.uuid({ error: "Elige el equipo visitante." }),
    date: day.optional(),
    time: time.optional(),
    spaceId: z.uuid().optional(),
    place: optionalText(120),
  })
  .refine((v) => v.homeTeam !== v.awayTeam, { path: ["awayTeam"], error: "Elige dos equipos distintos." })
  .refine((v) => !v.time || v.date, { path: ["date"], error: "Pon también el día." });
export const resultSchema = z.object({
  ...base,
  editionId: z.uuid(),
  competitionId: z.uuid(),
  matchId: z.uuid(),
  homeScore: z.coerce.number({ error: "Pon el resultado." }).int().min(0).max(999),
  awayScore: z.coerce.number({ error: "Pon el resultado." }).int().min(0).max(999),
});
export const matchIdSchema = z.object({ ...base, editionId: z.uuid(), competitionId: z.uuid(), matchId: z.uuid() });

export const linkSchema = z.object({ slug: z.string(), institutionId: z.uuid({ error: "Elige la institución." }) });

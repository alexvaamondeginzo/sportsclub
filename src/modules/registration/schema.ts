import { z } from "zod";
import { TEXTS, type Lang } from "./i18n";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
/** Letters (any language), spaces, apostrophes, dots and hyphens: names go into an e-mail. */
const NAME = /^[\p{L}\p{M}' .-]+$/u;

/** The public form, with messages in the family's language. */
export function registrationSchema(lang: Lang, today = new Date().toISOString().slice(0, 10)) {
  const e = TEXTS[lang].errors;
  return z
    .object({
      slug: z.string().regex(/^[a-z0-9-]{2,60}$/),
      lang: z.enum(["es", "en"]),
      applicant: z.enum(["guardian", "self"]),
      firstName: z.string({ error: e.firstName }).trim().min(1, { error: e.firstName }).max(80, { error: e.firstName }).regex(NAME, { error: e.firstName }),
      lastName: z.string({ error: e.lastName }).trim().min(1, { error: e.lastName }).max(120, { error: e.lastName }).regex(NAME, { error: e.lastName }),
      birthDate: z.iso.date({ error: e.birthDate }).refine((d) => d > "1920-01-01" && d <= today, { error: e.birthDate }),
      sex: z.preprocess(blank, z.enum(["female", "male", "other"]).optional()),
      municipality: z.preprocess(blank, z.string().trim().min(2).max(80).optional()),
      groupId: z.preprocess(blank, z.uuid().optional()),
      contactName: z.string({ error: e.contactName }).trim().min(2, { error: e.contactName }).max(120, { error: e.contactName }).regex(NAME, { error: e.contactName }),
      contactEmail: z.email({ error: e.email }).max(254, { error: e.email }).transform((v) => v.trim().toLowerCase()),
      contactPhone: z.preprocess(blank, z.string().regex(/^[0-9 +()-]{6,20}$/, { error: e.phone }).optional()),
      relationship: z.preprocess(blank, z.enum(["mother", "father", "legal_guardian", "other"]).optional()),
      consentData: z.literal("on", { error: e.consentData }),
      consentImage: z.preprocess((v) => v === "on", z.boolean()),
      consentTravel: z.preprocess((v) => v === "on", z.boolean()),
      message: z.preprocess(blank, z.string().trim().max(500).optional()),
    })
    .refine((v) => v.applicant === "guardian" || adultOn(v.birthDate, today), { path: ["birthDate"], error: e.minorSelf });
}

/** 18 or older on that day (both YYYY-MM-DD). */
export function adultOn(birthDate: string, today: string): boolean {
  const y = Number(birthDate.slice(0, 4)) + 18;
  return `${y}${birthDate.slice(4)}` <= today;
}

import { z } from "zod";
import { SECTION_KEYS } from "./sections";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Como mucho ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

const thisYear = new Date().getFullYear();

export const trialRequestSchema = z.object({
  slug: z.string().min(1),
  lang: z.enum(["es", "en"]).default("es"),
  groupId: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid().nullable()),
  playerName: z.string().trim().min(2, "Escribe el nombre.").max(120),
  birthYear: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number().int().min(1920).max(thisYear, "Revisa el año.").nullable()),
  guardianName: optionalText(120),
  email: z.email("Escribe un correo válido.").max(254),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.string().regex(/^[0-9 +()-]{6,20}$/, "Revisa el teléfono.").nullable()),
  message: optionalText(1000),
  consent: z.literal("on", { error: "Necesitamos tu conformidad para contactarte." }),
  // Honeypot: people never see or fill it.
  website: z.string().max(0).optional(),
});

export const siteSettingsSchema = z.object({
  slug: z.string().min(1),
  published: z.boolean(),
  tagline: optionalText(120),
  heroTitle: optionalText(90),
  heroSubtitle: optionalText(240),
  about: optionalText(4000),
  aboutEn: optionalText(4000),
  foundedYear: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number().int().min(1850, "Revisa el año.").max(thisYear, "Revisa el año.").nullable()),
  sections: z.array(z.enum(SECTION_KEYS)).max(SECTION_KEYS.length),
  instagram: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v.replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "") : null))
    .pipe(z.string().regex(/^[A-Za-z0-9._]{1,30}$/, "Escribe solo el usuario, sin @.").nullable()),
  tiktok: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v.replace(/^@/, "") : null))
    .pipe(z.string().regex(/^[A-Za-z0-9._]{1,30}$/, "Escribe solo el usuario, sin @.").nullable()),
  facebook: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.string().regex(/^https:\/\/(www\.)?facebook\.com\/\S+$/, "Pega el enlace completo de Facebook.").nullable()),
  youtube: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.string().regex(/^https:\/\/(www\.)?youtube\.com\/\S+$/, "Pega el enlace completo de YouTube.").nullable()),
  english: z.boolean(),
  trialsEnabled: z.boolean(),
  heroPath: z
    .string()
    .optional()
    .transform((v) => (v ? v : null)),
});

export const postSchema = z.object({
  slug: z.string().min(1),
  postId: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid().nullable()),
  title: z.string().trim().min(3, "Escribe un título.").max(140),
  excerpt: optionalText(300),
  body: z.string().trim().min(1, "Escribe el texto.").max(20000),
  titleEn: optionalText(140),
  bodyEn: optionalText(20000),
  publish: z.enum(["draft", "now"]),
  coverPath: optionalText(200),
});

export const sponsorSchema = z.object({
  slug: z.string().min(1),
  sponsorId: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid().nullable()),
  name: z.string().trim().min(2, "Escribe el nombre.").max(80),
  url: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.string().regex(/^https:\/\/\S+$/, "El enlace empieza por https://").nullable()),
  tier: z.enum(["main", "gold", "partner"]),
  logoPath: optionalText(200),
});

export const TRIAL_STATUSES = ["new", "contacted", "trial_scheduled", "joined", "waitlist", "declined"] as const;
export const TRIAL_STATUS_LABELS: Record<(typeof TRIAL_STATUSES)[number], string> = {
  new: "Nueva",
  contacted: "Contactada",
  trial_scheduled: "Prueba fijada",
  joined: "Se ha apuntado",
  waitlist: "Lista de espera",
  declined: "Descartada",
};

export const requestStatusSchema = z.object({
  slug: z.string().min(1),
  requestId: z.uuid(),
  status: z.enum(TRIAL_STATUSES),
  notes: optionalText(2000),
});

export const capacitySchema = z.object({
  slug: z.string().min(1),
  groupId: z.uuid(),
  capacity: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number().int().min(1, "Al menos 1.").max(500).nullable()),
  showOnSite: z.boolean(),
});

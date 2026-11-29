"use server";

import { isBot, LOOKS_LIKE_A_BOT } from "@/core/security/anonymous";

import { createHmac } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { invitationUrl } from "@/core/auth/invitations";
import { createAdminClient } from "@/core/db/admin";
import { createClient } from "@/core/db/server";
import { emailRegistrationApproved, emailRegistrationReceived } from "@/core/email/notify";
import { serverEnv } from "@/core/env.server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { formToObject } from "@/lib/forms";
import { CONSENT_VERSION } from "@/modules/players/catalog";
import { TEXTS, isLang } from "./i18n";
import { registrationSchema } from "./schema";

/** A keyed hash of the sender's address: enough to rate-limit, never the address itself. */
async function visitorHash(): Promise<string> {
  const h = await headers();
  const raw = (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim();
  // IPv6: one household gets a whole /64, so count the /64, not each address.
  const ip = raw.includes(":") ? raw.split(":").slice(0, 4).join(":") : raw;
  return createHmac("sha256", serverEnv().SUPABASE_SECRET_KEY).update(`reg:${ip}`).digest("hex").slice(0, 32);
}

/** The public form. Answers in the family's language. */
export async function submitRegistration(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const raw = formToObject(formData);
  const lang = isLang(raw.lang) ? raw.lang : "es";
  const t = TEXTS[lang];
  const parsed = registrationSchema(lang).safeParse(raw);
  // A filled honeypot is a bot: answer as if it worked and store nothing.
  if (raw.website) return ok(t.done(typeof raw.firstName === "string" ? raw.firstName : ""));
  if (!parsed.success) return fail(t.errors.generic, z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
  const d = parsed.data;
  if (await isBot()) return fail(lang === "en" ? "We could not check that you are not a robot. Reload the page and try again." : LOOKS_LIKE_A_BOT);

  const admin = createAdminClient();
  const { data: id, error } = await admin.rpc("submit_registration", {
    p_slug: d.slug,
    p_ip_hash: await visitorHash(),
    p_first_name: d.firstName,
    p_last_name: d.lastName,
    p_birth_date: d.birthDate,
    p_sex: d.sex ?? (null as unknown as string),
    p_municipality: d.municipality ?? (null as unknown as string),
    p_group: d.groupId ?? (null as unknown as string),
    p_applicant: d.applicant,
    p_contact_name: d.contactName,
    p_contact_email: d.contactEmail,
    p_contact_phone: d.contactPhone ?? (null as unknown as string),
    p_relationship: d.applicant === "guardian" ? (d.relationship ?? "legal_guardian") : (null as unknown as "mother"),
    p_consent_image: d.consentImage,
    p_consent_travel: d.consentTravel,
    p_consent_version: CONSENT_VERSION,
    p_message: d.message ?? (null as unknown as string),
    p_lang: lang,
  });
  if (error || !id) {
    if (error?.code === "PT429") return fail(t.errors.tooMany);
    if (error?.code === "P0002") return fail(t.errors.unavailable);
    console.error("registration failed", { code: error?.code });
    return fail(t.errors.failed);
  }
  const { data: club } = await admin.rpc("registration_form", { p_slug: d.slug });
  const clubName = (club as { name?: string } | null)?.name ?? "";
  const requestId = id;
  after(() => emailRegistrationReceived({ email: d.contactEmail, lang, clubName, playerName: `${d.firstName} ${d.lastName}`, requestId }));
  return ok(t.done(d.firstName));
}

const decideSchema = z.object({
  slug: z.string(),
  requestId: z.uuid(),
  groupId: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
});

/** The board approves: file, group, consents and the family's access, all at once. */
export async function approveRegistration(
  _prev: ActionResult<{ inviteUrl: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string }>> {
  const parsed = decideSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("Vuelve a abrir la solicitud.");
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "players", permission: "players.write" });
  if (!ctx) return fail("No tienes permiso para dar de alta jugadores.");
  const supabase = await createClient();
  const { data: req } = await supabase
    .from("registration_requests")
    .select("first_name, last_name")
    .eq("id", parsed.data.requestId)
    .eq("club_id", ctx.clubId)
    .maybeSingle();
  if (!req) return fail("No encontramos esa solicitud.");
  const { data, error } = await supabase.rpc("approve_registration", {
    p_request: parsed.data.requestId,
    p_group: parsed.data.groupId ?? (null as unknown as string),
  });
  const res = data as { player_id: string; token: string; email: string; lang: string; role: string } | null;
  if (error || !res?.token) {
    if (error?.message?.includes("already handled")) return fail("Esta solicitud ya estaba resuelta.");
    return fail(friendlyDbError(error));
  }
  const url = invitationUrl(res.token);
  const mailed = await emailRegistrationApproved({
    email: res.email,
    lang: res.lang === "en" ? "en" : "es",
    clubName: ctx.branding.displayName,
    playerName: `${req.first_name} ${req.last_name}`,
    url,
    self: res.role === "player",
  });
  // No revalidation: refreshing would re-render this page and take the
  // access link off the screen. The players list loads fresh when opened.
  return ok(
    mailed
      ? `Inscripción aprobada: ${req.first_name} ya está en el club y la familia ha recibido su acceso.`
      : `Inscripción aprobada. Copia el enlace y envíaselo a ${res.email}.`,
    { inviteUrl: url },
  );
}

export async function rejectRegistration(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = decideSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("Vuelve a abrir la solicitud.");
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "players", permission: "players.write" });
  if (!ctx) return fail("No tienes permiso para gestionar inscripciones.");
  const supabase = await createClient();
  const { data: req } = await supabase.from("registration_requests").select("id").eq("id", parsed.data.requestId).eq("club_id", ctx.clubId).maybeSingle();
  if (!req) return fail("No encontramos esa solicitud.");
  const { error } = await supabase.rpc("reject_registration", { p_request: parsed.data.requestId });
  if (error) return fail(error.message.includes("already handled") ? "Esta solicitud ya estaba resuelta." : friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}/gestion/inscripciones`);
  return ok("Solicitud descartada. No se ha creado nada.");
}

export async function deleteRegistration(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = decideSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("Vuelve a abrir la solicitud.");
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "players", permission: "players.write" });
  if (!ctx) return fail("No tienes permiso para gestionar inscripciones.");
  const supabase = await createClient();
  const { error } = await supabase.from("registration_requests").delete().eq("id", parsed.data.requestId).eq("club_id", ctx.clubId).neq("status", "new");
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}/gestion/inscripciones`);
  return ok("Solicitud borrada.");
}

const settingsSchema = z.object({
  slug: z.string(),
  open: z.preprocess((v) => v === "on", z.boolean()),
  note: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(1000, { error: "Máximo 1000 caracteres." }).optional()),
});

export async function saveRegistrationSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("Revisa los campos marcados.", z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return fail("Solo la directiva abre o cierra la inscripción.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("clubs")
    .update({ registrations_open: parsed.data.open, registration_note: parsed.data.note ?? null })
    .eq("id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}/gestion/inscripciones`);
  return ok(parsed.data.open ? "Inscripción online abierta." : "Inscripción online cerrada.");
}

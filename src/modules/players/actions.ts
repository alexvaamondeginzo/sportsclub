"use server";

import { TOO_MANY, allowAction } from "@/core/security/rate-limit";

import { revalidatePath, updateTag } from "next/cache";
import { clubTag } from "@/modules/site/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { invitationUrl } from "@/core/auth/invitations";
import { emailInvitation, emailInvitations, emailRenewedInvitation } from "@/core/email/notify";
import { emailConfigured } from "@/core/email/send";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction, can, getTenantContext } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { CONSENT_VERSION } from "./catalog";
import { MAX_IMPORT_ROWS } from "./import";
import {
  careSchema,
  consentRefSchema,
  consentSchema,
  familyInvitationRefSchema,
  familyInviteSchema,
  guardianOptionsSchema,
  guardianRefSchema,
  playerFieldsSchema,
  playerFormSchema,
  playerRefSchema,
  playerStatusSchema,
} from "./schemas";

const NOT_ALLOWED = "No tienes permiso para gestionar jugadores en este club.";
const writer = { permission: "players.write", module: "players" } as const;

function columns(d: z.infer<typeof playerFieldsSchema>) {
  return {
    first_name: d.firstName,
    last_name: d.lastName,
    birth_date: d.birthDate ?? null,
    contact_email: d.contactEmail ?? null,
    contact_phone: d.contactPhone ?? null,
    category_id: d.categoryId ?? null,
    level_id: d.levelId ?? null,
    sex: d.sex ?? null,
    municipality: d.municipality || null,
    adapted: d.adapted === "on",
    ...(d.joinedOn ? { joined_on: d.joinedOn } : {}),
  };
}

const path = (slug: string, playerId?: string) => `/club/${slug}/gestion/jugadores${playerId ? `/${playerId}` : ""}`;

export async function savePlayer(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(playerFormSchema, formData);
  if (parsed.error) return parsed.error;
  const { slug, playerId, ...fields } = parsed.data;
  const ctx = await authorizeClubAction(slug, writer);
  if (!ctx) return fail(NOT_ALLOWED);

  const supabase = await createClient();
  if (playerId) {
    const { error } = await supabase.from("players").update(columns(fields)).eq("id", playerId).eq("club_id", ctx.clubId);
    if (error) return fail(friendlyDbError(error));
    revalidatePath(path(ctx.slug), "layout");
    updateTag(clubTag(ctx.clubId));
    return ok("Ficha guardada.");
  }
  const { data, error } = await supabase
    .from("players")
    .insert({ club_id: ctx.clubId, ...columns(fields) })
    .select("id")
    .single();
  if (error || !data) return fail(friendlyDbError(error));
  revalidatePath(path(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
  redirect(`${path(ctx.slug, data.id)}?created=1`);
}

export async function setPlayerStatus(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(playerStatusSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, writer);
  if (!ctx) return fail(NOT_ALLOWED);

  const today = new Date().toISOString().slice(0, 10);
  const supabase = await createClient();
  const { error } = await supabase
    .from("players")
    .update({ status: parsed.data.status, left_on: parsed.data.status === "left" ? today : null })
    .eq("id", parsed.data.playerId)
    .eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(path(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(parsed.data.status === "left" ? "Jugador dado de baja." : "Estado guardado.");
}

export async function deletePlayer(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(playerRefSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, writer);
  if (!ctx) return fail(NOT_ALLOWED);

  const supabase = await createClient();
  const { error, count } = await supabase
    .from("players")
    .delete({ count: "exact" })
    .eq("id", parsed.data.playerId)
    .eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  if (!count) return fail("No se ha encontrado el jugador.");
  revalidatePath(path(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
  redirect(`${path(ctx.slug)}?deleted=1`);
}

// ------------------------------------------------------------------ family

export async function inviteFamily(
  _prev: ActionResult<{ inviteUrl: string; email: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string; email: string }>> {
  const parsed = parseForm(familyInviteSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, writer);
  if (!ctx) return fail(NOT_ALLOWED);
  if (!(await allowAction("invite"))) return fail(TOO_MANY);

  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("invite_family", {
    p_club: ctx.clubId,
    p_player: d.playerId,
    p_email: d.email,
    p_role: d.role,
    p_relationship: d.relationship,
    p_can_manage: d.canManage === "on",
    p_receives_comms: d.receivesComms === "on",
  });
  if (error || typeof token !== "string") return fail(friendlyDbError(error));
  revalidatePath(path(ctx.slug, d.playerId));
  updateTag(clubTag(ctx.clubId));
  const url = invitationUrl(token);
  const mailed = await emailInvitation({ email: d.email, clubName: ctx.branding.displayName, role: d.role, url });
  return ok(mailed ? `Invitación enviada por correo a ${d.email}.` : `Invitación creada para ${d.email}.`, { inviteUrl: url, email: d.email });
}

export async function renewFamilyInvitation(
  _prev: ActionResult<{ inviteUrl: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string }>> {
  const parsed = parseForm(familyInvitationRefSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, writer);
  if (!ctx) return fail(NOT_ALLOWED);
  if (!(await allowAction("invite"))) return fail(TOO_MANY);
  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("regenerate_invitation", { p_invitation: parsed.data.invitationId });
  if (error || typeof token !== "string") return fail(friendlyDbError(error));
  const url = invitationUrl(token);
  const mailed = await emailRenewedInvitation({ invitationId: parsed.data.invitationId, clubName: ctx.branding.displayName, url });
  return ok(mailed ? "Enlace nuevo enviado por correo. El anterior ya no funciona." : "Enlace nuevo creado. El anterior ya no funciona.", { inviteUrl: url });
}

export async function cancelFamilyInvitation(formData: FormData): Promise<void> {
  const parsed = parseForm(familyInvitationRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, writer);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase
    .from("invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", parsed.data.invitationId)
    .eq("club_id", ctx.clubId)
    .in("role", ["guardian", "player"])
    .is("accepted_at", null);
  revalidatePath(path(ctx.slug, parsed.data.playerId));
  updateTag(clubTag(ctx.clubId));
}

export async function updateGuardian(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(guardianOptionsSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, writer);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase
    .from("player_guardians")
    .update({ can_manage: parsed.data.canManage === "on", receives_comms: parsed.data.receivesComms === "on" })
    .eq("club_id", ctx.clubId)
    .eq("player_id", parsed.data.playerId)
    .eq("user_id", parsed.data.userId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(path(ctx.slug, parsed.data.playerId));
  updateTag(clubTag(ctx.clubId));
  return ok("Guardado.");
}

export async function unlinkGuardian(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(guardianRefSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, writer);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase
    .from("player_guardians")
    .delete()
    .eq("club_id", ctx.clubId)
    .eq("player_id", parsed.data.playerId)
    .eq("user_id", parsed.data.userId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(path(ctx.slug, parsed.data.playerId));
  updateTag(clubTag(ctx.clubId));
  return ok("Tutor desvinculado de este jugador.");
}

// ------------------------------------------------------------------ consents

/**
 * method "app": the family accepts on their own account (RLS checks they
 * are a managing guardian or the adult player). method "paper": staff
 * record a signed form (RLS checks players.write).
 */
export async function grantConsent(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(consentSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await getTenantContext(parsed.data.slug);
  const user = await getSessionUser();
  if (!ctx || !user || !ctx.modules.has("players")) return fail("No se ha podido registrar el consentimiento.");

  const supabase = await createClient();
  const { error } = await supabase.from("consents").insert({
    club_id: ctx.clubId,
    player_id: parsed.data.playerId,
    kind: parsed.data.kind,
    method: parsed.data.method,
    document_version: CONSENT_VERSION,
    granted_by: user.id,
  });
  if (error) {
    if (error.code === "23505") return fail("Este consentimiento ya está registrado.");
    if (error.code === "42501") return fail("No puedes registrar este consentimiento.");
    return fail(friendlyDbError(error));
  }
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(parsed.data.method === "paper" ? "Consentimiento en papel registrado." : "Consentimiento aceptado.");
}

export async function revokeConsent(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(consentRefSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await getTenantContext(parsed.data.slug);
  if (!ctx) return fail("No se ha podido retirar el consentimiento.");
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("consents")
    .update({ revoked_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", parsed.data.consentId)
    .eq("club_id", ctx.clubId)
    .is("revoked_at", null);
  if (error) return fail(friendlyDbError(error));
  if (!count) return fail("No puedes retirar este consentimiento.");
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Consentimiento retirado.");
}

// ------------------------------------------------------------------ import

const importSchema = z.object({
  slug: z.string(),
  players: z.array(playerFieldsSchema).min(1).max(MAX_IMPORT_ROWS),
});

/** Saves the rows the preview marked as valid, all or nothing. */
export async function importPlayers(input: unknown): Promise<ActionResult<{ count: number }>> {
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return fail("Hay filas con datos no válidos. Vuelve a cargar el archivo.");
  const ctx = await authorizeClubAction(parsed.data.slug, writer);
  if (!ctx) return fail(NOT_ALLOWED);
  if (!(await allowAction("importPlayers"))) return fail(TOO_MANY);

  const supabase = await createClient();
  const { error, count } = await supabase
    .from("players")
    .insert(parsed.data.players.map((p) => ({ club_id: ctx.clubId, ...columns(p) })), { count: "exact" });
  if (error) return fail(friendlyDbError(error, "No se ha importado ningún jugador. Revisa el archivo y vuelve a intentarlo."));
  revalidatePath(path(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(`${count ?? parsed.data.players.length} jugadores importados.`, { count: count ?? parsed.data.players.length });
}

// ------------------------------------------------------------------ bulk invitations

/**
 * Invites every family still missing (players with e-mail, no family
 * linked, no open invitation). Siblings sharing an e-mail get one
 * invitation; adults are invited as themselves.
 */
export async function inviteAllFamilies(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const slug = String(formData.get("slug") ?? "");
  const ctx = await authorizeClubAction(slug, writer);
  if (!ctx) return fail(NOT_ALLOWED);
  if (!emailConfigured()) return fail("El envío de correos no está configurado todavía. Invita a cada familia desde su ficha y copia el enlace.");
  if (!(await allowAction("invite"))) return fail(TOO_MANY);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("invite_pending_families", { p_club: ctx.clubId });
  if (error) return fail(friendlyDbError(error));
  const items = (data ?? []).filter((r) => r.token).map((r) => ({ email: r.email, role: r.role, url: invitationUrl(r.token!) }));
  if (items.length === 0) return ok("No queda ninguna familia por invitar.");
  // No revalidation: the page would re-render without this panel and the
  // message would vanish. The next visit no longer shows these families.
  const sent = await emailInvitations({ clubName: ctx.branding.displayName, items });
  const n = items.length;
  if (sent === n) return ok(n === 1 ? "Listo: 1 invitación enviada por correo. Caduca en 7 días." : `Listo: ${n} invitaciones enviadas por correo. Caducan en 7 días.`);
  return ok(`${n === 1 ? "1 invitación creada" : `${n} invitaciones creadas`}, pero solo han salido ${sent} correos. Reenvía las que falten desde la ficha de cada jugador.`);
}

// ------------------------------------------------------------------ trial and observations

/** «Confirmar alta»: a player on trial becomes an active player of the club. */
export async function confirmPlayer(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(playerRefSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, writer);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("players")
    .update({ status: "active" })
    .eq("id", parsed.data.playerId)
    .eq("club_id", ctx.clubId)
    .eq("status", "trial")
    .select("first_name")
    .maybeSingle();
  if (error) return fail(friendlyDbError(error));
  if (!data) return fail("Este jugador ya no está a prueba.");
  revalidatePath(path(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
  // The trial panel disappears with the new status: the file says it at the top.
  redirect(`${path(ctx.slug, parsed.data.playerId)}?alta=1`);
}

const noteSchema = playerRefSchema.extend({ body: z.string().trim().min(1, "Escribe la observación.").max(1000, "Como mucho 1000 caracteres.") });

/** A coach's observation about a player (staff only; families never see them). */
export async function addPlayerNote(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(noteSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "players" });
  if (!ctx || !(can(ctx, "players.read.all") || can(ctx, "players.read.assigned"))) return fail(NOT_ALLOWED);
  const user = await getSessionUser();
  if (!user) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  // RLS checks that this person coaches the player (or sees every player).
  const { error } = await supabase.from("player_notes").insert({ club_id: ctx.clubId, player_id: parsed.data.playerId, author_id: user.id, body: parsed.data.body });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(path(ctx.slug, parsed.data.playerId));
  return ok("Observación guardada.");
}

const noteRefSchema = playerRefSchema.extend({ noteId: z.uuid() });

export async function deletePlayerNote(formData: FormData): Promise<void> {
  const parsed = parseForm(noteRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "players" });
  if (!ctx) return;
  const supabase = await createClient();
  // RLS: only the author or someone who manages players.
  await supabase.from("player_notes").delete().eq("id", parsed.data.noteId).eq("club_id", ctx.clubId);
  revalidatePath(path(ctx.slug, parsed.data.playerId));
}

// ------------------------------------------------------------------ emergency and health

/**
 * Emergency contact and health data. Health data need the «health»
 * consent in force: the family gives it here by ticking the box; the
 * board can only record it on paper (Consentimientos). The database
 * enforces both rules.
 */
export async function saveCare(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(careSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const [ctx, user] = await Promise.all([getTenantContext(d.slug), getSessionUser()]);
  if (!ctx || !user || !ctx.modules.has("players")) return fail("No se han podido guardar los datos.");
  const supabase = await createClient();
  const health = {
    allergies: d.allergies || null,
    conditions: d.conditions || null,
    medication: d.medication || null,
    notes: d.notes || null,
  };
  const hasHealth = Object.values(health).some(Boolean);

  if (hasHealth && d.healthConsent === "on") {
    const { data: active } = await supabase
      .from("consents")
      .select("id")
      .eq("player_id", d.playerId)
      .eq("kind", "health")
      .is("revoked_at", null)
      .maybeSingle();
    if (!active) {
      const { error } = await supabase.from("consents").insert({
        club_id: ctx.clubId,
        player_id: d.playerId,
        kind: "health",
        method: "app",
        document_version: CONSENT_VERSION,
        granted_by: user.id,
      });
      if (error && error.code !== "23505") {
        return fail(error.code === "42501" ? "El consentimiento de salud lo da la familia (o el jugador si es mayor de edad)." : friendlyDbError(error));
      }
    }
  }

  const { error } = await supabase.from("player_care").upsert(
    {
      player_id: d.playerId,
      club_id: ctx.clubId,
      emergency_name: d.emergencyName || null,
      emergency_phone: d.emergencyPhone || null,
      ...health,
      updated_by: user.id,
    },
    { onConflict: "player_id" },
  );
  if (error) {
    if (error.code === "23514") return fail("Para guardar datos de salud hace falta el consentimiento de salud.", { healthConsent: ["Marca la casilla para dar el consentimiento."] });
    if (error.code === "42501") return fail("No puedes cambiar estos datos.");
    return fail(friendlyDbError(error));
  }
  revalidatePath(path(ctx.slug, d.playerId));
  return ok("Datos guardados.");
}

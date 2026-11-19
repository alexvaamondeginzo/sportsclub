"use server";

import { TOO_MANY, allowAction } from "@/core/security/rate-limit";

import { revalidatePath, updateTag } from "next/cache";
import { clubTag } from "@/modules/site/cache";
import { redirect } from "next/navigation";
import { invitationUrl } from "@/core/auth/invitations";
import { emailInvitation, emailRenewedInvitation } from "@/core/email/notify";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { invitationRefSchema, inviteMemberSchema, memberRefSchema, memberStatusSchema, readMemberRoles } from "./schemas";

const NOT_ALLOWED = "No tienes permiso para gestionar los miembros de este club.";

export async function inviteMember(
  _prev: ActionResult<{ inviteUrl: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string }>> {
  const parsed = parseForm(inviteMemberSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "members.manage" });
  if (!ctx) return fail(NOT_ALLOWED);
  if (!(await allowAction("invite"))) return fail(TOO_MANY);

  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("create_invitation", {
    p_club: ctx.clubId,
    p_email: parsed.data.email,
    p_role: parsed.data.role,
  });
  if (error || typeof token !== "string") return fail(friendlyDbError(error));

  revalidatePath(`/club/${ctx.slug}/gestion/miembros`);
  updateTag(clubTag(ctx.clubId));
  const url = invitationUrl(token);
  const mailed = await emailInvitation({ email: parsed.data.email, clubName: ctx.branding.displayName, role: parsed.data.role, url });
  return ok(mailed ? `Invitación enviada por correo a ${parsed.data.email}.` : `Invitación creada para ${parsed.data.email}.`, { inviteUrl: url });
}

export async function revokeInvitation(formData: FormData): Promise<void> {
  const parsed = parseForm(invitationRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "members.manage" });
  if (!ctx) return;

  const supabase = await createClient();
  await supabase
    .from("invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", parsed.data.invitationId)
    .eq("club_id", ctx.clubId)
    .is("accepted_at", null);

  revalidatePath(`/club/${ctx.slug}/gestion/miembros`);
  updateTag(clubTag(ctx.clubId));
}

/** A new link for a pending invitation; the old link stops working. */
export async function regenerateInvitation(
  _prev: ActionResult<{ inviteUrl: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string }>> {
  const parsed = parseForm(invitationRefSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "members.manage" });
  if (!ctx) return fail(NOT_ALLOWED);
  if (!(await allowAction("invite"))) return fail(TOO_MANY);

  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("regenerate_invitation", { p_invitation: parsed.data.invitationId });
  if (error || typeof token !== "string") return fail(friendlyDbError(error));
  const url = invitationUrl(token);
  const mailed = await emailRenewedInvitation({ invitationId: parsed.data.invitationId, clubName: ctx.branding.displayName, url });
  return ok(mailed ? "Enlace nuevo enviado por correo. El anterior ya no funciona." : "Enlace nuevo creado. El anterior ya no funciona.", { inviteUrl: url });
}

export async function setMemberRoles(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = readMemberRoles(formData);
  if (!parsed.success) return fail("Revisa los roles marcados.");
  if (parsed.data.roles.length === 0) return fail("Marca al menos un rol. Para que deje de tener acceso, quítalo del club.");
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "members.manage" });
  if (!ctx) return fail(NOT_ALLOWED);

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_member_roles", {
    p_club: ctx.clubId,
    p_user: parsed.data.userId,
    p_roles: parsed.data.roles,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}/gestion/miembros`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Roles guardados.");
}

export async function setMemberStatus(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(memberStatusSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "members.manage" });
  if (!ctx) return fail(NOT_ALLOWED);

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_member_status", {
    p_club: ctx.clubId,
    p_user: parsed.data.userId,
    p_status: parsed.data.status,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}/gestion/miembros`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(parsed.data.status === "suspended" ? "Acceso suspendido." : "Acceso reactivado.");
}

export async function removeMember(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(memberRefSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "members.manage" });
  if (!ctx) return fail(NOT_ALLOWED);

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", { p_club: ctx.clubId, p_user: parsed.data.userId });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}/gestion/miembros`, "layout");
  updateTag(clubTag(ctx.clubId));
  redirect(`/club/${ctx.slug}/gestion/miembros?removed=1`);
}

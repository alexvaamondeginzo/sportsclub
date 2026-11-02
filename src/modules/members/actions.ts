"use server";

import { revalidatePath } from "next/cache";
import { invitationUrl } from "@/core/auth/invitations";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { inviteMemberSchema, revokeInvitationSchema } from "./schemas";

const NOT_ALLOWED = "No tienes permiso para gestionar los miembros de este club.";

export async function inviteMember(
  _prev: ActionResult<{ inviteUrl: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string }>> {
  const parsed = parseForm(inviteMemberSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "members.manage" });
  if (!ctx) return fail(NOT_ALLOWED);

  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("create_invitation", {
    p_club: ctx.clubId,
    p_email: parsed.data.email,
    p_role: parsed.data.role,
  });
  if (error || typeof token !== "string") return fail(friendlyDbError(error));

  revalidatePath(`/c/${ctx.slug}/members`);
  return ok(`Invitación creada para ${parsed.data.email}.`, { inviteUrl: invitationUrl(token) });
}

export async function revokeInvitation(formData: FormData): Promise<void> {
  const parsed = parseForm(revokeInvitationSchema, formData);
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

  revalidatePath(`/c/${ctx.slug}/members`);
}

"use server";

import { redirect } from "next/navigation";
import { isInvitationToken } from "@/core/auth/invitations";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, type ActionResult } from "@/core/errors/result";

/**
 * Accepts an invitation as the signed-in user. The database checks the
 * token, expiry, single use and that the account's confirmed email is
 * the invited one; this action only forwards the token.
 */
export async function acceptInvitation(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const token = formData.get("token");
  if (!isInvitationToken(token)) return fail("Esta invitación no es válida.");

  const supabase = await createClient();
  const { data: clubId, error } = await supabase.rpc("accept_invitation", { p_token: token });
  if (error || typeof clubId !== "string") return fail(friendlyDbError(error));

  const { data: club } = await supabase.from("clubs").select("slug").eq("id", clubId).maybeSingle();
  redirect(club?.slug ? `/club/${club.slug}/mi-zona` : "/clubs");
}

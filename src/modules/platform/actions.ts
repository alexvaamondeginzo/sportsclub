"use server";

import { z } from "zod";

import { revalidatePath } from "next/cache";
import { invitationUrl } from "@/core/auth/invitations";
import { isPlatformAdmin } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { parseForm } from "@/lib/forms";
import { createClubSchema, inviteAdminSchema, setModuleSchema, setStatusSchema } from "./schemas";

const NOT_ALLOWED = "No tienes permiso para hacer esto.";

/** Creates the club and returns the first admin's invitation link (shown once). */
export async function createClub(
  _prev: ActionResult<{ inviteUrl: string; slug: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string; slug: string }>> {
  if (!(await isPlatformAdmin())) return fail(NOT_ALLOWED);
  const parsed = parseForm(createClubSchema, formData);
  if (parsed.error) return parsed.error;
  const { name, slug, adminEmail, timezone } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_club", {
    p_name: name,
    p_slug: slug,
    p_admin_email: adminEmail,
    p_plan_key: "base",
    p_timezone: timezone,
  });
  const row = Array.isArray(data) ? data[0] : null;
  if (error || !row) return fail(friendlyDbError(error));

  revalidatePath("/platform");
  return ok(`Club «${name}» creado.`, { inviteUrl: invitationUrl(row.invitation_token), slug });
}

export async function setClubStatus(formData: FormData): Promise<void> {
  if (!(await isPlatformAdmin())) return;
  const parsed = parseForm(setStatusSchema, formData);
  if (parsed.error) return;
  const supabase = await createClient();
  await supabase.rpc("set_club_status", { p_club: parsed.data.clubId, p_status: parsed.data.status });
  revalidatePath("/platform");
}

export async function setClubModule(formData: FormData): Promise<void> {
  if (!(await isPlatformAdmin())) return;
  const parsed = parseForm(setModuleSchema, formData);
  if (parsed.error) return;
  const supabase = await createClient();
  await supabase.rpc("set_club_module", {
    p_club: parsed.data.clubId,
    p_module: parsed.data.module,
    p_enabled: parsed.data.enabled,
  });
  revalidatePath("/platform");
}

export async function inviteClubAdmin(
  _prev: ActionResult<{ inviteUrl: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string }>> {
  if (!(await isPlatformAdmin())) return fail(NOT_ALLOWED);
  const parsed = parseForm(inviteAdminSchema, formData);
  if (parsed.error) return parsed.error;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("platform_invite_admin", {
    p_club: parsed.data.clubId,
    p_email: parsed.data.email,
  });
  if (error || typeof data !== "string") return fail(friendlyDbError(error));

  revalidatePath("/platform");
  return ok("Invitación creada. Las anteriores para ese correo quedan anuladas.", { inviteUrl: invitationUrl(data) });
}

const whiteLabelSchema = z.object({ clubId: z.uuid(), enabled: z.enum(["true", "false"]).transform((v) => v === "true") });

/** Premium perk: hide "con SportsClub" in a club's app, public page and sign-in screens. */
export async function setClubWhiteLabel(formData: FormData): Promise<void> {
  if (!(await isPlatformAdmin())) return;
  const parsed = parseForm(whiteLabelSchema, formData);
  if (parsed.error) return;
  const supabase = await createClient();
  await supabase.rpc("set_club_white_label", { p_club: parsed.data.clubId, p_enabled: parsed.data.enabled });
  revalidatePath("/platform");
  revalidatePath("/c", "layout");
  revalidatePath("/club", "layout");
}

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { brandingSchema } from "./schemas";

export async function updateBranding(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(brandingSchema, formData);
  if (parsed.error) return parsed.error;
  const { slug, displayName, primaryColor, secondaryColor, contactEmail, contactPhone, website, address } = parsed.data;

  const ctx = await authorizeClubAction(slug, { permission: "club.manage" });
  if (!ctx) return fail("No tienes permiso para cambiar los ajustes de este club.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("club_branding")
    .update({
      display_name: displayName,
      primary_color: primaryColor,
      secondary_color: secondaryColor,
      contact_email: contactEmail,
      contact_phone: contactPhone,
      website,
      address,
    })
    .eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));

  revalidatePath(`/c/${ctx.slug}`, "layout");
  return ok("Cambios guardados.");
}

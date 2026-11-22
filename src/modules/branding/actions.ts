"use server";

import { revalidatePath, updateTag } from "next/cache";
import { clubTag } from "@/modules/site/cache";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { z } from "zod";
import { CLUB_ASSETS_BUCKET, isClubLogoPath } from "@/core/branding/assets";
import { brandingSchema } from "./schemas";
import { isSport, SPORT_TERMS } from "@/core/sports";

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

  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Cambios guardados.");
}

// ------------------------------------------------------------------ logo

const logoSchema = z.object({ slug: z.string(), path: z.string().max(120) });

/**
 * The browser uploads the resized logo straight to Storage (RLS lets only
 * the club's admins write in the club's folder); this records it and
 * removes the previous file.
 */
export async function setLogo(input: { slug: string; path: string }): Promise<ActionResult> {
  const parsed = logoSchema.safeParse(input);
  if (!parsed.success) return fail("No se ha podido guardar el logotipo.");
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return fail("No tienes permiso para cambiar los ajustes de este club.");
  if (!isClubLogoPath(ctx.clubId, parsed.data.path)) return fail("No se ha podido guardar el logotipo.");

  const supabase = await createClient();
  const previous = ctx.branding.logoPath;
  const { error } = await supabase.from("club_branding").update({ logo_path: parsed.data.path }).eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  if (previous && previous !== parsed.data.path) {
    await supabase.storage.from(CLUB_ASSETS_BUCKET).remove([previous]);
  }
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  return ok("Logotipo guardado.");
}

export async function removeLogo(formData: FormData): Promise<void> {
  const slug = formData.get("slug");
  if (typeof slug !== "string") return;
  const ctx = await authorizeClubAction(slug, { permission: "club.manage" });
  if (!ctx || !ctx.branding.logoPath) return;
  const supabase = await createClient();
  const { error } = await supabase.from("club_branding").update({ logo_path: null }).eq("club_id", ctx.clubId);
  if (!error) await supabase.storage.from(CLUB_ASSETS_BUCKET).remove([ctx.branding.logoPath]);
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  revalidatePath(`/club/${ctx.slug}`, "layout");
}

const coverSchema = z.object({ slug: z.string().min(1), heroPath: z.string().max(200).optional() });

/** Cover photo for the top of «Inicio» (stored as club_sites.hero_path). Empty = no photo. */
export async function saveCoverPhoto(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = coverSchema.safeParse({ slug: formData.get("slug"), heroPath: formData.get("heroPath") ?? undefined });
  if (!parsed.success) return fail("No se ha podido guardar la foto.");
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return fail("No tienes permiso para cambiar los ajustes de este club.");
  const path = parsed.data.heroPath || null;
  if (path && !new RegExp(`^${ctx.clubId}/hero-\\d{10,16}\\.(png|webp|jpg)$`).test(path)) return fail("La foto de portada no es válida.");
  const supabase = await createClient();
  const { error } = await supabase.from("club_sites").update({ hero_path: path }).eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(path ? "Foto de portada guardada." : "Foto de portada quitada.");
}

/** The club's sport (one per club). It changes the app's words. */
export async function saveSport(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const slug = formData.get("slug");
  const sport = formData.get("sport");
  if (!isSport(sport)) return fail("Elige el deporte del club.", { sport: ["Elige el deporte del club."] });
  const ctx = await authorizeClubAction(slug, { permission: "club.manage" });
  if (!ctx) return fail("No tienes permiso para cambiar los ajustes de este club.");
  const supabase = await createClient();
  const { error } = await supabase.from("clubs").update({ sport }).eq("id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(`Deporte guardado: ${SPORT_TERMS[sport].label}.`);
}

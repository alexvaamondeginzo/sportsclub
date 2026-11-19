"use server";

import { createHmac } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { clubTag } from "@/modules/site/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/core/db/admin";
import { createClient } from "@/core/db/server";
import { notifyTrialRequest } from "@/core/email/notify";
import { emailConfigured } from "@/core/email/send";
import { serverEnv } from "@/core/env.server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { formToObject, parseForm } from "@/lib/forms";
import { dict } from "./i18n";
import { capacitySchema, postSchema, requestStatusSchema, siteSettingsSchema, sponsorSchema, trialRequestSchema } from "./schemas";
import { SECTION_KEYS, slugify } from "./sections";

const fieldErrors = (e: z.ZodError) => z.flattenError(e).fieldErrors as Record<string, string[]>;
const sitePaths = (ctx: { slug: string; clubId: string }) => {
  const { slug } = ctx;
  updateTag(clubTag(ctx.clubId));
  revalidatePath(`/club/${slug}`, "layout");
  revalidatePath(`/club/${slug}/gestion/web`, "layout");
};

// ---------------------------------------------------------------------
// Public: "try a free session" (no account)
// ---------------------------------------------------------------------

/** A keyed hash of the visitor's address: enough to rate-limit, never the address itself. */
async function visitorHash(): Promise<string> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
  return createHmac("sha256", serverEnv().SUPABASE_SECRET_KEY).update(`trial:${ip}`).digest("hex").slice(0, 32);
}

export async function submitTrialRequest(_prev: ActionResult<{ waitlisted: boolean }> | null, formData: FormData): Promise<ActionResult<{ waitlisted: boolean }>> {
  const raw = formToObject(formData);
  const t = dict(raw.lang === "en" ? "en" : "es");
  const parsed = trialRequestSchema.safeParse(raw);
  if (!parsed.success) {
    // A filled honeypot is a bot: answer as if it worked and store nothing.
    if (raw.website) return ok(t.formDone, { waitlisted: false });
    return fail(raw.lang === "en" ? "Please check the highlighted fields." : "Revisa los campos marcados.", fieldErrors(parsed.error));
  }
  const d = parsed.data;
  const admin = createAdminClient();
  const { data, error } = await admin
    .rpc("submit_trial_request", {
      p_slug: d.slug,
      p_ip_hash: await visitorHash(),
      p_group: d.groupId as string,
      p_player_name: d.playerName,
      p_birth_year: d.birthYear as number,
      p_guardian_name: d.guardianName as string,
      p_email: d.email,
      p_phone: d.phone as string,
      p_message: d.message as string,
      p_lang: d.lang,
    })
    .single();
  if (error || !data) {
    if (error?.code === "P0002") return fail(t.formClosed);
    if (error?.code === "PT429") return fail(d.lang === "en" ? "Too many requests from this connection. Please try again later." : "Demasiadas solicitudes desde esta conexión. Inténtalo más tarde.");
    if (error?.message?.includes("group not available")) return fail(d.lang === "en" ? "That group is no longer available." : "Ese grupo ya no está disponible.");
    return fail(d.lang === "en" ? "The request could not be sent. Please try again." : "No se ha podido enviar la solicitud. Vuelve a intentarlo.");
  }
  if (emailConfigured()) {
    const slug = d.slug;
    const name = d.playerName;
    after(() => notifyTrialRequest({ slug, playerName: name, waitlisted: data.waitlisted }));
  }
  revalidatePath(`/club/${d.slug}/gestion/web/solicitudes`);
  return ok(data.waitlisted ? t.formWaitlist : t.formDone, { waitlisted: data.waitlisted });
}

// ---------------------------------------------------------------------
// Club side (site.manage)
// ---------------------------------------------------------------------

async function manager(slug: unknown) {
  return authorizeClubAction(slug, { permission: "site.manage" });
}
const NO_PERMISSION = "No tienes permiso para gestionar la web del club.";

export async function saveSiteSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const raw = formToObject(formData);
  const order = formData.getAll("sections").filter((v): v is string => typeof v === "string");
  const parsed = siteSettingsSchema.safeParse({
    ...raw,
    published: raw.published === "on",
    english: raw.english === "on",
    trialsEnabled: raw.trialsEnabled === "on",
    // Keep the canonical order of the page, whatever order the boxes come in.
    sections: SECTION_KEYS.filter((k) => order.includes(k)),
  });
  if (!parsed.success) return fail("Revisa los campos marcados.", fieldErrors(parsed.error));
  const d = parsed.data;
  const ctx = await manager(d.slug);
  if (!ctx) return fail(NO_PERMISSION);
  if (d.heroPath && !new RegExp(`^${ctx.clubId}/hero-\\d{10,16}\\.(png|webp|jpg)$`).test(d.heroPath)) return fail("La foto de portada no es válida.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("club_sites")
    .update({
      published: d.published,
      tagline: d.tagline,
      hero_title: d.heroTitle,
      hero_subtitle: d.heroSubtitle,
      about: d.about,
      about_en: d.aboutEn,
      founded_year: d.foundedYear,
      sections: d.sections,
      instagram: d.instagram,
      tiktok: d.tiktok,
      facebook: d.facebook,
      youtube: d.youtube,
      english: d.english,
      trials_enabled: d.trialsEnabled,
      // Only when it changed, so saving works before the cover-photo migration is applied.
      ...((raw.heroPathInitial ?? "") !== (raw.heroPath ?? "") ? { hero_path: d.heroPath } : {}),
    })
    .eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  sitePaths(ctx);
  return ok(d.published ? "Web guardada y publicada." : "Web guardada. Todavía no es pública.");
}

export async function savePost(_prev: ActionResult<{ postId: string }> | null, formData: FormData): Promise<ActionResult<{ postId: string }>> {
  const parsed = parseForm(postSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await manager(d.slug);
  if (!ctx) return fail(NO_PERMISSION);
  if (d.coverPath && !new RegExp(`^${ctx.clubId}/news-\\d{10,16}\\.(png|webp|jpg)$`).test(d.coverPath)) return fail("La foto de portada no es válida.");
  const supabase = await createClient();
  const fields = {
    title: d.title,
    excerpt: d.excerpt,
    body: d.body,
    title_en: d.titleEn,
    body_en: d.bodyEn,
    cover_path: d.coverPath,
  };
  if (d.postId) {
    const { data: current } = await supabase.from("site_posts").select("published_at").eq("id", d.postId).eq("club_id", ctx.clubId).maybeSingle();
    if (!current) return fail("Esa noticia ya no existe.");
    const published_at = d.publish === "now" ? (current.published_at ?? new Date().toISOString()) : null;
    const { error } = await supabase.from("site_posts").update({ ...fields, published_at }).eq("id", d.postId).eq("club_id", ctx.clubId);
    if (error) return fail(friendlyDbError(error));
    sitePaths(ctx);
    return ok(published_at ? "Noticia guardada y publicada." : "Borrador guardado.", { postId: d.postId });
  }
  // A unique address from the title: "gran-victoria", "gran-victoria-2"…
  const base = slugify(d.title);
  const { data: taken } = await supabase.from("site_posts").select("slug").eq("club_id", ctx.clubId).like("slug", `${base}%`);
  const used = new Set((taken ?? []).map((r) => r.slug));
  let postSlug = base;
  for (let i = 2; used.has(postSlug); i++) postSlug = `${base}-${i}`.slice(0, 90);
  const { data, error } = await supabase
    .from("site_posts")
    .insert({ ...fields, club_id: ctx.clubId, slug: postSlug, published_at: d.publish === "now" ? new Date().toISOString() : null })
    .select("id")
    .single();
  if (error || !data) return fail(friendlyDbError(error));
  sitePaths(ctx);
  return ok(d.publish === "now" ? "Noticia publicada." : "Borrador guardado.", { postId: data.id });
}

export async function deletePost(formData: FormData): Promise<void> {
  const slug = formData.get("slug");
  const postId = z.uuid().safeParse(formData.get("postId"));
  const ctx = await manager(slug);
  if (!ctx || !postId.success) return;
  const supabase = await createClient();
  await supabase.from("site_posts").delete().eq("id", postId.data).eq("club_id", ctx.clubId);
  sitePaths(ctx);
}

export async function saveSponsor(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(sponsorSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await manager(d.slug);
  if (!ctx) return fail(NO_PERMISSION);
  if (d.logoPath && !new RegExp(`^${ctx.clubId}/sponsor-\\d{10,16}\\.(png|webp|jpg)$`).test(d.logoPath)) return fail("El logotipo no es válido.");
  const supabase = await createClient();
  const fields = { name: d.name, url: d.url, tier: d.tier, logo_path: d.logoPath };
  const { error } = d.sponsorId
    ? await supabase.from("sponsors").update(fields).eq("id", d.sponsorId).eq("club_id", ctx.clubId)
    : await supabase.from("sponsors").insert({ ...fields, club_id: ctx.clubId });
  if (error) return fail(friendlyDbError(error));
  sitePaths(ctx);
  return ok(d.sponsorId ? "Patrocinador guardado." : "Patrocinador añadido.");
}

export async function deleteSponsor(formData: FormData): Promise<void> {
  const ctx = await manager(formData.get("slug"));
  const id = z.uuid().safeParse(formData.get("sponsorId"));
  if (!ctx || !id.success) return;
  const supabase = await createClient();
  await supabase.from("sponsors").delete().eq("id", id.data).eq("club_id", ctx.clubId);
  sitePaths(ctx);
}

export async function setRequestStatus(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(requestStatusSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await manager(d.slug);
  if (!ctx) return fail(NO_PERMISSION);
  const supabase = await createClient();
  const { error } = await supabase.from("trial_requests").update({ status: d.status, notes: d.notes }).eq("id", d.requestId).eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}/gestion/web/solicitudes`);
  updateTag(clubTag(ctx.clubId));
  return ok("Solicitud actualizada.");
}

export async function deleteRequest(formData: FormData): Promise<void> {
  const ctx = await manager(formData.get("slug"));
  const id = z.uuid().safeParse(formData.get("requestId"));
  if (!ctx || !id.success) return;
  const supabase = await createClient();
  await supabase.from("trial_requests").delete().eq("id", id.data).eq("club_id", ctx.clubId);
  revalidatePath(`/club/${ctx.slug}/gestion/web/solicitudes`);
  updateTag(clubTag(ctx.clubId));
}

export async function saveGroupPlaces(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const raw = formToObject(formData);
  const parsed = capacitySchema.safeParse({ ...raw, showOnSite: raw.showOnSite === "on" });
  if (!parsed.success) return fail("Revisa los campos marcados.", fieldErrors(parsed.error));
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug);
  if (!ctx) return fail("No tienes permiso.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("groups")
    .update({ capacity: d.capacity, show_on_site: d.showOnSite })
    .eq("id", d.groupId)
    .eq("club_id", ctx.clubId)
    .select("id");
  if (error) return fail(friendlyDbError(error));
  if (!data?.length) return fail("No tienes permiso para cambiar este grupo.");
  sitePaths(ctx);
  revalidatePath(`/club/${ctx.slug}/gestion/grupos/${d.groupId}`);
  updateTag(clubTag(ctx.clubId));
  return ok("Plazas guardadas.");
}

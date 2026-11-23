"use server";

import { cap } from "@/core/sports";
import { revalidatePath, updateTag } from "next/cache";
import { clubTag } from "@/modules/site/cache";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { catalogRefSchema, categorySchema, courtSchema, levelSchema, placeRefSchema, venueSchema } from "./schemas";

const NOT_ALLOWED = "Solo los administradores cambian las categorías y los niveles.";

function duplicate(error: { code?: string } | null) {
  return error?.code === "23505" ? "Ya existe una con ese nombre." : null;
}

export async function saveCategory(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(categorySchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return fail(NOT_ALLOWED);
  const row = { name: parsed.data.name, min_age: parsed.data.minAge ?? null, max_age: parsed.data.maxAge ?? null };
  const supabase = await createClient();
  const { error } = parsed.data.id
    ? await supabase.from("categories").update(row).eq("id", parsed.data.id).eq("club_id", ctx.clubId)
    : await supabase.from("categories").insert({ club_id: ctx.clubId, ...row });
  if (error) return fail(duplicate(error) ?? friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(parsed.data.id ? "Categoría guardada." : `Categoría «${parsed.data.name}» creada.`);
}

export async function saveLevel(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(levelSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = parsed.data.id
    ? await supabase.from("levels").update({ name: parsed.data.name }).eq("id", parsed.data.id).eq("club_id", ctx.clubId)
    : await supabase.from("levels").insert({ club_id: ctx.clubId, name: parsed.data.name });
  if (error) return fail(duplicate(error) ?? friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(parsed.data.id ? "Nivel guardado." : `Nivel «${parsed.data.name}» creado.`);
}

/** Categories and levels are archived, not deleted: players keep pointing at them. */
export async function setCatalogActive(formData: FormData): Promise<void> {
  const parsed = parseForm(catalogRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return;
  const supabase = await createClient();
  const table = parsed.data.kind === "category" ? "categories" : "levels";
  await supabase.from(table).update({ active: parsed.data.active }).eq("id", parsed.data.id).eq("club_id", ctx.clubId);
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
}

export async function saveVenue(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(venueSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return fail(NOT_ALLOWED);
  const row = { name: parsed.data.name, address: parsed.data.address ?? null };
  const supabase = await createClient();
  const { error } = parsed.data.id
    ? await supabase.from("venues").update(row).eq("id", parsed.data.id).eq("club_id", ctx.clubId)
    : await supabase.from("venues").insert({ club_id: ctx.clubId, ...row });
  if (error) return fail(duplicate(error) ?? friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(parsed.data.id ? "Sede guardada." : `Sede «${parsed.data.name}» creada.`);
}

export async function addCourt(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(courtSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("courts").insert({ club_id: ctx.clubId, venue_id: parsed.data.venueId, name: parsed.data.name });
  if (error) return fail(duplicate(error) ?? friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  const place = ctx.terms.place;
  return ok(`${cap(place)} «${parsed.data.name}» cread${place === "pista" ? "a" : "o"}.`);
}

export async function setPlaceActive(formData: FormData): Promise<void> {
  const parsed = parseForm(placeRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return;
  const supabase = await createClient();
  const table = parsed.data.kind === "venue" ? "venues" : "courts";
  await supabase.from(table).update({ active: parsed.data.active }).eq("id", parsed.data.id).eq("club_id", ctx.clubId);
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
}

/** «Cargar categorías de <deporte>»: adds the sport's usual ones that the club does not have yet. */
export async function loadSportCategories(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ctx = await authorizeClubAction(formData.get("slug"), { permission: "club.manage" });
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("load_sport_categories", { p_club: ctx.clubId });
  if (error) return fail(error.code === "22023" ? "Elige antes el deporte del club en Ajustes." : friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(data ? `Añadidas ${data} categorías.` : "Ya tenías todas las categorías de tu deporte.");
}

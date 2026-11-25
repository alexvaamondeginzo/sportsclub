"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { emailProtectionRequest } from "@/core/email/notify";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction, getTenantContext } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { updateTag } from "next/cache";
import { clubTag } from "@/modules/site/cache";
import { helpSchema, protectionSettingsSchema, requestNoteSchema, requestStatusSchema } from "./schemas";

const page = (slug: string) => `/club/${slug}/proteccion`;

/** «Pedir ayuda»: any member writes to the delegate. Only the delegate (or, without one, the board) reads it. */
export async function askForHelp(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(helpSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await getTenantContext(d.slug);
  if (!ctx) return fail("No se ha podido enviar. Vuelve a intentarlo.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("protection_requests")
    .insert({ club_id: ctx.clubId, message: d.message, wants_contact: d.wantsContact === "on", contact_phone: d.contactPhone || null })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.code === "PT429") return fail("Has enviado varias peticiones seguidas. Si es urgente, llama al teléfono del delegado o al 112.");
    return fail(friendlyDbError(error));
  }
  after(() => emailProtectionRequest({ clubId: ctx.clubId, slug: ctx.slug, clubName: ctx.branding.displayName, requestId: data.id }));
  revalidatePath(page(ctx.slug));
  return ok("Enviado. El delegado de protección lo ha recibido y te contestará lo antes posible.");
}

export async function setRequestStatus(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(requestStatusSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await getTenantContext(parsed.data.slug);
  if (!ctx) return fail("No se ha podido cambiar.");
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("protection_requests")
    .update({ status: parsed.data.status }, { count: "exact" })
    .eq("id", parsed.data.requestId)
    .eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  if (!count) return fail("Solo el delegado de protección puede cambiarla.");
  revalidatePath(page(ctx.slug), "layout");
  return ok("Estado actualizado.");
}

export async function addRequestNote(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(requestNoteSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await getTenantContext(parsed.data.slug);
  if (!ctx) return fail("No se ha podido guardar la nota.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("protection_notes")
    .insert({ club_id: ctx.clubId, request_id: parsed.data.requestId, body: parsed.data.body });
  if (error) return fail(error.code === "42501" ? "Solo el delegado de protección puede escribir notas." : friendlyDbError(error));
  revalidatePath(`${page(ctx.slug)}/${parsed.data.requestId}`);
  return ok("Nota guardada.");
}

/** Delegate, contact and how long a background check counts (admins). */
export async function saveProtectionSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(protectionSettingsSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { permission: "club.manage" });
  if (!ctx) return fail("Solo la directiva cambia estos datos.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("clubs")
    .update({
      protection_delegate: d.delegate || null,
      protection_email: d.email || null,
      protection_phone: d.phone || null,
      certificate_months: d.certificateMonths,
    })
    .eq("id", ctx.clubId);
  if (error) return fail(error.code === "22023" ? "El delegado tiene que ser alguien de la directiva o un entrenador en activo." : friendlyDbError(error));
  revalidatePath(page(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Guardado.");
}

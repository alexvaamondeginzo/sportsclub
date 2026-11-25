"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { getTenantContext } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { clubTag } from "@/modules/site/cache";
import { DOCUMENTS_BUCKET } from "./catalog";
import { documentRefSchema, documentSchema } from "./schemas";

/**
 * Saves a document whose file the browser has just uploaded to the
 * club's folder. The database decides who may keep what (RLS); if it
 * refuses, the uploaded file is removed again.
 */
export async function addDocument(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(documentSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const [ctx, user] = await Promise.all([getTenantContext(d.slug), getSessionUser()]);
  if (!ctx || !user) return fail("No se ha podido guardar el documento.");
  const supabase = await createClient();
  if (!d.path.startsWith(`${ctx.clubId}/`)) return fail("Sube el archivo de nuevo.");

  const { error } = await supabase.from("club_documents").insert({
    club_id: ctx.clubId,
    owner: d.owner,
    player_id: d.owner === "player" ? (d.playerId ?? null) : null,
    member_id: d.owner === "member" ? (d.memberId ?? null) : null,
    kind: d.kind,
    title: d.title,
    file_path: d.path,
    issued_on: d.issuedOn ?? null,
    expires_on: d.expiresOn ?? null,
    uploaded_by: user.id,
  });
  if (error) {
    await supabase.storage.from(DOCUMENTS_BUCKET).remove([d.path]);
    if (error.code === "42501") return fail("No puedes guardar este documento aquí.");
    if (error.code === "23514" && error.message.includes("health consent"))
      return fail("Para guardar el reconocimiento médico hace falta el consentimiento de datos de salud (en «Consentimientos» o en «Emergencia y salud»).");
    if (error.code === "23514") return fail("Este tipo de documento no va aquí.");
    return fail(friendlyDbError(error));
  }
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Documento guardado.");
}

export async function removeDocument(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(documentRefSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await getTenantContext(parsed.data.slug);
  if (!ctx) return fail("No se ha podido borrar el documento.");
  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("club_documents")
    .select("file_path")
    .eq("id", parsed.data.documentId)
    .eq("club_id", ctx.clubId)
    .maybeSingle();
  if (!doc) return fail("Ese documento ya no está.");
  const { error, count } = await supabase
    .from("club_documents")
    .delete({ count: "exact" })
    .eq("id", parsed.data.documentId)
    .eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  if (!count) return fail("Solo puede borrarlo quien lo subió o la directiva.");
  await supabase.storage.from(DOCUMENTS_BUCKET).remove([doc.file_path]);
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Documento borrado.");
}

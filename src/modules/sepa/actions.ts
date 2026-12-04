"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { isValidIban } from "@/modules/treasury/money";

const isoDay = z.string({ error: "Elige una fecha." }).regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Elige una fecha." });
const iban = z
  .string({ error: "Escribe el IBAN." })
  .transform((v) => v.replace(/\s+/g, "").toUpperCase())
  .refine(isValidIban, { error: "Ese IBAN no es válido. Revísalo." });

const mandateSchema = z.object({
  slug: z.string(),
  playerId: z.uuid(),
  debtorName: z.string({ error: "Escribe el nombre del titular." }).trim().min(2, { error: "Escribe el nombre del titular." }).max(70, { error: "Máximo 70 caracteres." }),
  iban,
  reference: z
    .string()
    .trim()
    .max(35, { error: "Máximo 35 caracteres." })
    .regex(/^[A-Za-z0-9+?/:().,' -]*$/, { error: "Solo letras sin tilde, números y - / : ( ) . , ' +" })
    .optional(),
  signedOn: isoDay.optional(),
  accept: z.enum(["on"]).optional(),
});
const mandateRefSchema = z.object({ slug: z.string(), mandateId: z.uuid() });
const batchSchema = z.object({ slug: z.string(), collectionDate: isoDay, dueUntil: isoDay });
const batchRefSchema = z.object({ slug: z.string(), batchId: z.uuid() });
const collectSchema = batchRefSchema.extend({ collectedOn: isoDay });
const returnSchema = batchRefSchema.extend({ chargeId: z.uuid() });

const refresh = (slug: string) => revalidatePath(`/club/${slug}`, "layout");

export async function saveMandate(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(mandateSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "treasury" });
  if (!ctx) return fail("No puedes domiciliar los recibos de este jugador.");
  const staff = ctx.permissions.has("treasury.write");
  if (!staff && d.accept !== "on") return fail("Marca la casilla para autorizar los cargos.", { accept: ["Marca la casilla para autorizar los cargos."] });
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_sepa_mandate", {
    p_player: d.playerId,
    p_debtor_name: d.debtorName,
    p_iban: d.iban,
    p_reference: staff ? d.reference || undefined : undefined,
    p_signed_on: staff ? d.signedOn : undefined,
  });
  if (error) {
    if (error.code === "22023") return fail(error.message.includes("future") ? "La fecha de firma no puede ser futura." : "El club todavía no cobra por domiciliación.");
    if (error.code === "23505") return fail("Esa referencia de mandato ya existe en el club.");
    return fail(error.code === "42501" ? "No puedes domiciliar los recibos de este jugador." : friendlyDbError(error));
  }
  refresh(ctx.slug);
  return ok(staff ? "Mandato guardado. Sus recibos entrarán en las próximas remesas." : "Domiciliación hecha. A partir de ahora los recibos se cargarán en tu cuenta.");
}

export async function revokeMandate(formData: FormData): Promise<void> {
  const parsed = parseForm(mandateRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "treasury" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.rpc("revoke_sepa_mandate", { p_mandate: parsed.data.mandateId });
  refresh(ctx.slug);
}

export async function createBatch(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(batchSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "treasury", permission: "treasury.write" });
  if (!ctx) return fail("Solo quien lleva los pagos prepara las remesas.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_sepa_batch", { p_club: ctx.clubId, p_collection_date: d.collectionDate, p_due_until: d.dueUntil });
  if (error || !data) {
    const m = error?.message ?? "";
    if (m.includes("nothing")) return fail("No hay recibos pendientes de jugadores con mandato hasta esa fecha.");
    if (m.includes("two days")) return fail("La fecha de cobro tiene que ser al menos dentro de dos días.");
    if (m.includes("creditor")) return fail("Pon primero el identificador de acreedor y el IBAN del club en Ajustes de pagos.");
    return fail(error ? friendlyDbError(error) : "No se ha podido crear la remesa.");
  }
  refresh(ctx.slug);
  redirect(`/club/${ctx.slug}/pagos/remesas/${data}`);
}

export async function cancelBatch(formData: FormData): Promise<void> {
  const parsed = parseForm(batchRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "treasury", permission: "treasury.write" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.rpc("cancel_sepa_batch", { p_batch: parsed.data.batchId });
  refresh(ctx.slug);
}

export async function collectBatch(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(collectSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "treasury", permission: "treasury.write" });
  if (!ctx) return fail("Solo quien lleva los pagos confirma las remesas.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("collect_sepa_batch", { p_batch: d.batchId, p_on: d.collectedOn });
  if (error) return fail(friendlyDbError(error));
  refresh(ctx.slug);
  // The form goes away once the batch is collected: the page shows the outcome.
  redirect(`/club/${ctx.slug}/pagos/remesas/${d.batchId}?cobrados=${Number(data) || 0}`);
}

export async function returnItem(formData: FormData): Promise<void> {
  const parsed = parseForm(returnSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "treasury", permission: "treasury.write" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.rpc("return_sepa_item", { p_batch: parsed.data.batchId, p_charge: parsed.data.chargeId });
  refresh(ctx.slug);
}

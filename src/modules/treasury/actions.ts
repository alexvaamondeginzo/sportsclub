"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { formToObject, parseForm } from "@/lib/forms";
import { z } from "zod";
import { formatEuros } from "./money";
import { expenseRefSchema, expenseSchema } from "./expenses";
import { DOCUMENTS_BUCKET } from "@/modules/documents/catalog";
import {
  assignFeeSchema,
  assignmentRefSchema,
  bulkChargeSchema,
  chargeRefSchema,
  endAssignmentSchema,
  discountRulesSchema,
  feePlanActiveSchema,
  feePlanSchema,
  largeFamilySchema,
  generateSchema,
  paymentRefSchema,
  paymentSchema,
  settingsSchema,
  voidChargeSchema,
} from "./schemas";

const write = { module: "treasury", permission: "treasury.write" } as const;
const NOT_ALLOWED = "No tienes permiso para gestionar los pagos de este club.";
const refresh = (slug: string) => revalidatePath(`/club/${slug}`, "layout");

// ------------------------------------------------------------------ fee plans

export async function saveFeePlan(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(feePlanSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, write);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  // Instalments only make sense for fees charged once a season or once.
  const splittable = d.periodicity === "yearly" || d.periodicity === "one_off";
  const row = {
    name: d.name,
    kind: d.kind,
    periodicity: d.periodicity,
    amount_cents: d.amount,
    discounts_apply: d.discountsApply,
    installments: splittable ? d.installments : 1,
  };
  const { error } = d.feePlanId
    ? await supabase.from("fee_plans").update(row).eq("id", d.feePlanId).eq("club_id", ctx.clubId)
    : await supabase.from("fee_plans").insert({ ...row, club_id: ctx.clubId });
  if (error) return fail(error.code === "23505" ? "Ya hay un tipo de cuota con ese nombre." : friendlyDbError(error));
  refresh(ctx.slug);
  return ok(d.feePlanId ? "Tipo de cuota guardado. Los recibos ya creados no cambian." : `Tipo de cuota «${d.name}» creado.`);
}

export async function setFeePlanActive(formData: FormData): Promise<void> {
  const parsed = parseForm(feePlanActiveSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, write);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("fee_plans").update({ active: parsed.data.active }).eq("id", parsed.data.feePlanId).eq("club_id", ctx.clubId);
  refresh(ctx.slug);
}

// ------------------------------------------------------------------ fees of a player

export async function assignFee(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(assignFeeSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, write);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("player_fee_plans").insert({
    club_id: ctx.clubId,
    player_id: d.playerId,
    fee_plan_id: d.feePlanId,
    custom_amount_cents: d.customAmount,
    starts_on: d.startsOn,
    installments: d.installments,
  });
  if (error) return fail(friendlyDbError(error));
  // Charge the current period straight away (idempotent), so the treasurer sees it.
  await supabase.rpc("generate_charges", { p_club: ctx.clubId });
  refresh(ctx.slug);
  return ok("Cuota asignada. Se le cobrará cada periodo.");
}

export async function endAssignment(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(endAssignmentSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, write);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase
    .from("player_fee_plans")
    .update({ ends_on: d.endsOn })
    .eq("id", d.assignmentId)
    .eq("club_id", ctx.clubId);
  if (error) return fail(error.code === "23514" ? "La fecha de fin no puede ser anterior al inicio." : friendlyDbError(error));
  refresh(ctx.slug);
  return ok("Hecho: no se le cobrará después de esa fecha.");
}

export async function removeAssignment(formData: FormData): Promise<void> {
  const parsed = parseForm(assignmentRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, write);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("player_fee_plans").delete().eq("id", parsed.data.assignmentId).eq("club_id", ctx.clubId);
  refresh(ctx.slug);
}

// ------------------------------------------------------------------ charges and payments

export async function registerPayment(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(paymentSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, write);
  const user = await getSessionUser();
  if (!ctx || !user) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("payments").insert({
    club_id: ctx.clubId,
    charge_id: d.chargeId,
    amount_cents: d.amount,
    paid_on: d.paidOn,
    method: d.method,
    reference: d.reference ?? null,
    recorded_by: user.id,
  });
  if (error) return fail(friendlyDbError(error));
  refresh(ctx.slug);
  return ok(`Pago de ${formatEuros(d.amount)} registrado.`);
}

export async function deletePayment(formData: FormData): Promise<void> {
  const parsed = parseForm(paymentRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, write);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("payments").delete().eq("id", parsed.data.paymentId).eq("club_id", ctx.clubId);
  refresh(ctx.slug);
}

export async function voidCharge(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(voidChargeSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, write);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.rpc("void_charge", { p_charge: d.chargeId, p_status: d.status, p_reason: d.reason ?? "" });
  if (error) return fail(friendlyDbError(error));
  refresh(ctx.slug);
  return ok(d.status === "waived" ? "Recibo perdonado." : "Recibo anulado.");
}

export async function reopenCharge(formData: FormData): Promise<void> {
  const parsed = parseForm(chargeRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, write);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.rpc("reopen_charge", { p_charge: parsed.data.chargeId });
  refresh(ctx.slug);
}

export async function createCharges(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const raw = { ...formToObject(formData), playerIds: formData.getAll("playerIds").filter((v): v is string => typeof v === "string") };
  const result = bulkChargeSchema.safeParse(raw);
  if (!result.success) {
    return fail("Revisa los campos marcados.", z.flattenError(result.error).fieldErrors as Record<string, string[]>);
  }
  const d = result.data;
  const ctx = await authorizeClubAction(d.slug, write);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_charges", {
    p_club: ctx.clubId,
    p_players: d.playerIds,
    p_description: d.description,
    p_kind: d.kind,
    p_amount: d.amount,
    p_due: d.dueOn,
    p_notes: d.notes ?? "",
  });
  if (error) return fail(friendlyDbError(error));
  refresh(ctx.slug);
  redirect(`/club/${ctx.slug}/pagos/charges?mes=${d.dueOn.slice(0, 7)}&creados=${data ?? 0}`);
}

export async function generateCharges(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(generateSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, write);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("generate_charges", { p_club: ctx.clubId, p_day: parsed.data.day });
  if (error) return fail(friendlyDbError(error));
  refresh(ctx.slug);
  const n = data ?? 0;
  return ok(n === 0 ? "No había recibos nuevos: ya estaban todos creados." : n === 1 ? "1 recibo creado." : `${n} recibos creados.`);
}

// ------------------------------------------------------------------ settings

export async function saveTreasurySettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(settingsSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "treasury", permission: "club.manage" });
  if (!ctx) return fail("Solo la administración del club cambia estos ajustes.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("treasury_settings")
    .update({
      auto_charges: d.autoCharges,
      payment_reminders: d.paymentReminders,
      due_day: d.dueDay,
      season_start_month: d.seasonStartMonth,
      legal_name: d.legalName ?? null,
      tax_id: d.taxId ?? null,
      iban: d.iban ?? null,
      payment_instructions: d.paymentInstructions ?? null,
      sepa_creditor_id: d.sepaCreditorId ?? null,
      sepa_bic: d.sepaBic ?? null,
    })
    .eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  refresh(ctx.slug);
  return ok("Ajustes guardados.");
}

// ------------------------------------------------------------------ discounts

export async function saveDiscountRules(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(discountRulesSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "treasury", permission: "club.manage" });
  if (!ctx) return fail("Solo la administración del club cambia los descuentos.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("treasury_settings")
    .update({ sibling_second_pct: d.siblingSecondPct, sibling_third_pct: d.siblingThirdPct, large_family_pct: d.largeFamilyPct })
    .eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  refresh(ctx.slug);
  return ok("Descuentos guardados. Se aplican a los próximos recibos; los ya creados no cambian.");
}

export async function setLargeFamily(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(largeFamilySchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, write);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("players")
    .update({ large_family: d.largeFamily, large_family_until: d.largeFamily ? (d.until ?? null) : null })
    .eq("id", d.playerId)
    .eq("club_id", ctx.clubId)
    .select("id");
  if (error) return fail(friendlyDbError(error));
  if (!data?.length) return fail("No tienes permiso para cambiar la ficha de este jugador.");
  refresh(ctx.slug);
  return ok(d.largeFamily ? "Marcado como familia numerosa." : "Ya no cuenta como familia numerosa.");
}

// ------------------------------------------------------------------ expenses

/**
 * A club expense, with its invoice when the browser has uploaded one
 * (it becomes a document of the club, kind «invoice»).
 */
export async function saveExpense(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(expenseSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const [ctx, user] = await Promise.all([authorizeClubAction(d.slug, { permission: "treasury.write", module: "treasury" }), getSessionUser()]);
  if (!ctx || !user) return fail("No tienes permiso para apuntar gastos en este club.");
  const supabase = await createClient();

  let documentId: string | null = null;
  if (d.invoicePath) {
    if (!d.invoicePath.startsWith(`${ctx.clubId}/`)) return fail("Sube la factura de nuevo.");
    const { data: doc, error } = await supabase
      .from("club_documents")
      .insert({ club_id: ctx.clubId, owner: "expense", kind: "invoice", title: `Factura: ${d.concept}`.slice(0, 120), file_path: d.invoicePath, issued_on: d.spentOn, uploaded_by: user.id })
      .select("id")
      .single();
    if (error || !doc) {
      await supabase.storage.from(DOCUMENTS_BUCKET).remove([d.invoicePath]);
      return fail(friendlyDbError(error));
    }
    documentId = doc.id;
  }

  const row = {
    spent_on: d.spentOn,
    category: d.category,
    concept: d.concept,
    supplier: d.supplier || null,
    amount_cents: d.amount,
    method: d.method,
    subsidy_line: d.subsidyLine || null,
    ...(documentId ? { document_id: documentId } : {}),
  };
  const { error, count } = d.expenseId
    ? await supabase.from("expenses").update(row, { count: "exact" }).eq("id", d.expenseId).eq("club_id", ctx.clubId)
    : await supabase.from("expenses").insert({ club_id: ctx.clubId, ...row }, { count: "exact" });
  if (error || !count) {
    // Leave no invoice behind for an expense that was not saved.
    if (documentId) await supabase.from("club_documents").delete().eq("id", documentId);
    if (d.invoicePath) await supabase.storage.from(DOCUMENTS_BUCKET).remove([d.invoicePath]);
    return fail(error ? friendlyDbError(error) : "Ese gasto ya no está.");
  }
  revalidatePath(`/club/${ctx.slug}/pagos`, "layout");
  return ok(d.expenseId ? "Gasto guardado." : "Gasto apuntado.");
}

export async function deleteExpense(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(expenseRefSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "treasury.write", module: "treasury" });
  if (!ctx) return fail("No tienes permiso para borrar gastos.");
  const supabase = await createClient();
  const { data: e } = await supabase.from("expenses").select("document_id").eq("id", parsed.data.expenseId).eq("club_id", ctx.clubId).maybeSingle();
  if (!e) return fail("Ese gasto ya no está.");
  const { error } = await supabase.from("expenses").delete().eq("id", parsed.data.expenseId).eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  if (e.document_id) {
    const { data: doc } = await supabase.from("club_documents").select("file_path").eq("id", e.document_id).maybeSingle();
    await supabase.from("club_documents").delete().eq("id", e.document_id);
    if (doc) await supabase.storage.from(DOCUMENTS_BUCKET).remove([doc.file_path]);
  }
  revalidatePath(`/club/${ctx.slug}/pagos`, "layout");
  return ok("Gasto borrado.");
}

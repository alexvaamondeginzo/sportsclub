"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { formToObject, parseForm } from "@/lib/forms";
import { findEvent, parseMark, parseTime, relayEvents } from "./events";
import { concussionSchema, relaySchema, standardSchema } from "./schemas";

const manage = { module: "competitions", permission: "competitions.manage" } as const;
const NOT_ALLOWED = "No tienes permiso para gestionar la competición de este club.";
const base = (slug: string) => `/club/${slug}/competicion`;
const uuid = z.uuid();

// ------------------------------------------------------------------ tarjetas

const cycleSchema = z.object({
  slug: z.string(),
  cycle: z.coerce.number({ error: "Elige un número." }).int().min(2, { error: "Entre 2 y 10." }).max(10, { error: "Entre 2 y 10." }),
});

/** Cada cuántas amarillas hay un partido de sanción. Lo cambia quien administra el club. */
export async function saveYellowCycle(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(cycleSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "competitions", permission: "club.manage" });
  if (!ctx) return fail("Solo quien administra el club puede cambiar esto.");
  const supabase = await createClient();
  const { error } = await supabase.from("clubs").update({ yellow_card_cycle: parsed.data.cycle }).eq("id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(base(ctx.slug), "layout");
  return ok(`Guardado: un partido de sanción cada ${parsed.data.cycle} amarillas.`);
}

// ------------------------------------------------------------------ conmociones

export async function saveConcussion(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(concussionSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, manage);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const row = {
    game_id: d.gameId ?? null,
    happened_on: d.happenedOn,
    symptoms_cleared_on: d.symptomsClearedOn,
    medical_clearance_on: d.clearanceOn,
    notes: d.notes,
  };
  const { error } = d.concussionId
    ? await supabase.from("concussions").update(row).eq("id", d.concussionId).eq("club_id", ctx.clubId)
    : await supabase.from("concussions").insert({ ...row, club_id: ctx.clubId, player_id: d.playerId });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(base(ctx.slug), "layout");
  return ok(d.concussionId ? "Conmoción actualizada." : "Conmoción apuntada. No se le podrá convocar hasta que acabe el protocolo.");
}

export async function deleteConcussion(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  if (!uuid.safeParse(v.concussionId).success) return;
  const ctx = await authorizeClubAction(v.slug, manage);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("concussions").delete().eq("id", v.concussionId!).eq("club_id", ctx.clubId);
  revalidatePath(base(ctx.slug), "layout");
}

// ------------------------------------------------------------------ relevos

export async function saveRelay(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(relaySchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, manage);
  if (!ctx) return fail(NOT_ALLOWED);
  const event = relayEvents(ctx.sport).find((e) => e.key === d.event);
  if (!event) return fail("Revisa los campos marcados.", { event: ["Elige la prueba."] });
  const time = d.mark ? parseTime(d.mark) : null;
  if (d.mark && time === null) return fail("Revisa los campos marcados.", { mark: ["Escribe el tiempo así: 52.34 o 3:45.10"] });
  const legs = [1, 2, 3, 4].map((n) => formData.get(`leg_${n}`)).map((v) => (typeof v === "string" && uuid.safeParse(v).success ? v : null));
  if (legs.some((l) => l === null)) return fail("Elige a los cuatro componentes del relevo.", { leg_1: ["Faltan componentes."] });
  if (new Set(legs).size !== 4) return fail("Cada componente corre una sola posta.", { leg_1: ["Hay un nombre repetido."] });

  const supabase = await createClient();
  const { data: relay, error } = await supabase
    .from("meet_relays")
    .insert({ club_id: ctx.clubId, meet_id: d.meetId, event: event.key, team_name: d.teamName, time_ms: time, position: d.position })
    .select("id")
    .single();
  if (error || !relay) {
    if (error?.code === "23505") return fail("Ya hay un equipo con ese nombre en esta prueba.", { teamName: ["Usa otro nombre (A, B…)."] });
    return fail(error ? friendlyDbError(error) : "No se ha podido guardar el relevo.");
  }
  const { error: legsError } = await supabase
    .from("meet_relay_legs")
    .insert(legs.map((player_id, i) => ({ club_id: ctx.clubId, relay_id: relay.id, leg: i + 1, player_id: player_id! })));
  if (legsError) {
    await supabase.from("meet_relays").delete().eq("id", relay.id);
    return fail(friendlyDbError(legsError));
  }
  revalidatePath(base(ctx.slug), "layout");
  return ok("Relevo guardado.");
}

export async function deleteRelay(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  if (!uuid.safeParse(v.relayId).success) return;
  const ctx = await authorizeClubAction(v.slug, manage);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("meet_relays").delete().eq("id", v.relayId!).eq("club_id", ctx.clubId);
  revalidatePath(base(ctx.slug), "layout");
}

// ------------------------------------------------------------------ mínimas

export async function addStandard(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(standardSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, manage);
  if (!ctx) return fail(NOT_ALLOWED);
  const event = findEvent(ctx.sport, d.event);
  if (!event) return fail("Revisa los campos marcados.", { event: ["Elige la prueba."] });
  const value = parseMark(event.kind, d.mark);
  if (value === null) {
    const hint = { time: "Escribe el tiempo así: 34.56 o 1:02.34", distance: "Escribe la marca en metros, así: 5.42", score: "Escribe la nota así: 13,450" };
    return fail("Revisa los campos marcados.", { mark: [hint[event.kind]] });
  }
  const supabase = await createClient();
  const { error } = await supabase.from("qualifying_standards").insert({
    club_id: ctx.clubId,
    label: d.label,
    event: event.key,
    sex: d.sex,
    category_id: d.categoryId ?? null,
    pool_length: ctx.sport === "natacion" ? d.pool : null,
    time_ms: event.kind === "time" ? value : null,
    distance_cm: event.kind === "distance" ? value : null,
    score_milli: event.kind === "score" ? value : null,
    valid_until: d.validUntil,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(base(ctx.slug), "layout");
  return ok("Mínima guardada.");
}

export async function deleteStandard(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  if (!uuid.safeParse(v.standardId).success) return;
  const ctx = await authorizeClubAction(v.slug, manage);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("qualifying_standards").delete().eq("id", v.standardId!).eq("club_id", ctx.clubId);
  revalidatePath(base(ctx.slug), "layout");
}

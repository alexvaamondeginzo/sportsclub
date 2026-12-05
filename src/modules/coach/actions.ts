"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { formToObject, parseForm } from "@/lib/forms";
import { sheetKind, type StatColumn } from "@/modules/competitions/sport-rules";
import { boardDataSchema } from "./board";
import { criteriaFor } from "./catalog";
import { liveColumns, liveScore, statsFromEvents } from "./live";
import { moved } from "./plan";
import { boardSchema, copyPlanSchema, evaluationSchema, exerciseSchema, injurySchema, liveEventSchema, planItemSchema } from "./schemas";

const training = { module: "training" } as const;
const competitions = { module: "competitions", permission: "competitions.manage" } as const;
const uuid = z.uuid();
const NOT_ALLOWED = "No tienes permiso para hacer esto en este club.";
const denied = (error: { code?: string } | null) => (error?.code === "42501" ? NOT_ALLOWED : null);
const training$ = (slug: string) => `/club/${slug}/entrenamientos`;

// ------------------------------------------------------------------ biblioteca

export async function saveExercise(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(exerciseSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("exercises").insert({
    club_id: ctx.clubId,
    name: d.name,
    description: d.description,
    phase: d.phase,
    category: d.category,
    minutes: d.minutes,
    material: d.material,
  });
  if (error) return fail(denied(error) ?? friendlyDbError(error));
  revalidatePath(`${training$(ctx.slug)}/biblioteca`);
  return ok("Ejercicio guardado en la biblioteca del club.");
}

export async function deleteExercise(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  if (!uuid.safeParse(v.exerciseId).success) return;
  const ctx = await authorizeClubAction(v.slug, training);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("exercises").delete().eq("id", v.exerciseId!).eq("club_id", ctx.clubId);
  revalidatePath(`${training$(ctx.slug)}/biblioteca`);
}

// ------------------------------------------------------------------ plan de sesión

export async function addPlanItem(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(planItemSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();

  let item: { name: string; minutes: number; description: string | null; exercise_id: string | null; template_key: string | null };
  if (d.source.startsWith("t:")) {
    const { data: t } = await supabase.from("exercise_templates").select("key, name, minutes, description").eq("key", d.source.slice(2)).maybeSingle();
    if (!t) return fail("Revisa los campos marcados.", { source: ["Ese ejercicio ya no existe."] });
    item = { name: t.name, minutes: t.minutes, description: t.description, exercise_id: null, template_key: t.key };
  } else if (d.source.startsWith("e:")) {
    const { data: e } = await supabase.from("exercises").select("id, name, minutes, description").eq("id", d.source.slice(2)).eq("club_id", ctx.clubId).maybeSingle();
    if (!e) return fail("Revisa los campos marcados.", { source: ["Ese ejercicio ya no existe."] });
    item = { name: e.name, minutes: e.minutes, description: e.description, exercise_id: e.id, template_key: null };
  } else {
    if (!d.name) return fail("Revisa los campos marcados.", { name: ["Escribe qué vais a hacer."] });
    if (!d.minutes) return fail("Revisa los campos marcados.", { minutes: ["Escribe los minutos."] });
    item = { name: d.name, minutes: d.minutes, description: null, exercise_id: null, template_key: null };
  }
  if (d.minutes) item.minutes = d.minutes;

  const { data: last } = await supabase
    .from("session_plan_items")
    .select("position")
    .eq("session_id", d.sessionId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const position = (last?.position ?? 0) + 1;
  if (position > 40) return fail("Una sesión admite como mucho 40 ejercicios.");
  const { error } = await supabase
    .from("session_plan_items")
    .insert({ ...item, club_id: ctx.clubId, session_id: d.sessionId, phase: d.phase, position });
  if (error) return fail(denied(error) ?? friendlyDbError(error));
  revalidatePath(`${training$(ctx.slug)}/${d.sessionId}`);
  return ok(`Añadido: ${item.name}.`);
}

export async function removePlanItem(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  if (!uuid.safeParse(v.itemId).success || !uuid.safeParse(v.sessionId).success) return;
  const ctx = await authorizeClubAction(v.slug, training);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("session_plan_items").delete().eq("id", v.itemId!).eq("club_id", ctx.clubId);
  revalidatePath(`${training$(ctx.slug)}/${v.sessionId}`);
}

export async function movePlanItem(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  if (!uuid.safeParse(v.itemId).success || !uuid.safeParse(v.sessionId).success) return;
  const dir = v.dir === "up" ? -1 : 1;
  const ctx = await authorizeClubAction(v.slug, training);
  if (!ctx) return;
  const supabase = await createClient();
  const { data: items } = await supabase.from("session_plan_items").select("id, position").eq("session_id", v.sessionId!).eq("club_id", ctx.clubId);
  const changes = moved(items ?? [], v.itemId!, dir);
  // Two-step swap: positions are not unique, so a plain update per row is enough.
  for (const c of changes) await supabase.from("session_plan_items").update({ position: c.position }).eq("id", c.id);
  revalidatePath(`${training$(ctx.slug)}/${v.sessionId}`);
}

export async function copyPlan(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(copyPlanSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { data: source } = await supabase
    .from("session_plan_items")
    .select("position, phase, minutes, name, description, exercise_id, template_key")
    .eq("session_id", d.fromSessionId)
    .eq("club_id", ctx.clubId)
    .order("position");
  if (!source?.length) return fail("Esa sesión no tiene plan.");
  const { data: last } = await supabase.from("session_plan_items").select("position").eq("session_id", d.sessionId).order("position", { ascending: false }).limit(1).maybeSingle();
  const start = last?.position ?? 0;
  if (start + source.length > 40) return fail("Una sesión admite como mucho 40 ejercicios.");
  const { error } = await supabase
    .from("session_plan_items")
    .insert(source.map((s, i) => ({ ...s, position: start + i + 1, club_id: ctx.clubId, session_id: d.sessionId })));
  if (error) return fail(denied(error) ?? friendlyDbError(error));
  revalidatePath(`${training$(ctx.slug)}/${d.sessionId}`);
  return ok(`Plan copiado: ${source.length} ${source.length === 1 ? "ejercicio" : "ejercicios"}.`);
}

// ------------------------------------------------------------------ lesiones

export async function saveInjury(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(injurySchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const row = {
    kind: d.kind,
    body_part: d.bodyPart,
    happened_on: d.happenedOn,
    expected_return_on: d.expectedReturnOn,
    returned_on: d.returnedOn,
    notes: d.notes,
  };
  const { error } = d.injuryId
    ? await supabase.from("injuries").update(row).eq("id", d.injuryId).eq("club_id", ctx.clubId)
    : await supabase.from("injuries").insert({ ...row, club_id: ctx.clubId, player_id: d.playerId });
  if (error) return fail(denied(error) ?? friendlyDbError(error));
  revalidatePath(training$(ctx.slug), "layout");
  revalidatePath(`/club/${ctx.slug}/competicion`, "layout");
  return ok(d.injuryId ? "Lesión actualizada." : "Lesión apuntada. Saldrá como «no disponible» al convocar y al pasar lista.");
}

export async function deleteInjury(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  if (!uuid.safeParse(v.injuryId).success) return;
  const ctx = await authorizeClubAction(v.slug, training);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("injuries").delete().eq("id", v.injuryId!).eq("club_id", ctx.clubId);
  revalidatePath(training$(ctx.slug), "layout");
}

// ------------------------------------------------------------------ evaluaciones

export async function saveEvaluation(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(evaluationSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);
  const scores: Record<string, number> = {};
  const errors: Record<string, string[]> = {};
  for (const c of criteriaFor(ctx.sport)) {
    const n = Number(formData.get(`score_${c.key}`));
    if (Number.isInteger(n) && n >= 1 && n <= 5) scores[c.key] = n;
    else errors[`score_${c.key}`] = ["Elige una nota del 1 al 5."];
  }
  if (Object.keys(errors).length) return fail("Puntúa todos los criterios.", errors);

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("player_evaluations")
    .select("id")
    .eq("player_id", d.playerId)
    .eq("season_id", d.seasonId)
    .eq("term", d.term)
    .maybeSingle();
  const row = { scores, comment: d.comment, status: d.publish };
  const { error } = existing
    ? await supabase.from("player_evaluations").update(row).eq("id", existing.id)
    : await supabase.from("player_evaluations").insert({ ...row, club_id: ctx.clubId, player_id: d.playerId, season_id: d.seasonId, term: d.term });
  if (error) return fail(denied(error) ?? friendlyDbError(error));
  revalidatePath(`${training$(ctx.slug)}/evaluaciones`, "layout");
  return ok(d.publish === "published" ? "Evaluación publicada: la familia ya puede verla." : "Borrador guardado. La familia no lo ve hasta que lo publiques.");
}

// ------------------------------------------------------------------ partido en directo

const live$ = (slug: string, gameId: string) => `/club/${slug}/competicion/partido/${gameId}`;

export async function startLive(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  if (!uuid.safeParse(v.gameId).success) return;
  const ctx = await authorizeClubAction(v.slug, competitions);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase
    .from("games")
    .update({ live_started_at: new Date().toISOString(), live_ended_at: null })
    .eq("id", v.gameId!)
    .eq("club_id", ctx.clubId)
    .is("live_started_at", null);
  revalidatePath(live$(ctx.slug, v.gameId!), "layout");
}

/**
 * One thing that happened in the match. Called from the live console, at
 * once or later from the phone's queue when there was no signal: the event
 * id comes from the phone, so sending it twice records it once.
 */
export async function saveLiveEvent(input: unknown): Promise<ActionResult> {
  const parsed = liveEventSchema.extend({ eventId: uuid }).safeParse(input);
  if (!parsed.success) {
    const fields = z.flattenError(parsed.error).fieldErrors as Record<string, string[]>;
    return fail(fields.minute?.[0] ? `Minuto: ${fields.minute[0]}` : "Revisa lo que has apuntado.", fields);
  }
  const d = { ...parsed.data, ...parsed.data.evt };
  const ctx = await authorizeClubAction(d.slug, competitions);
  if (!ctx) return fail(NOT_ALLOWED);
  if (d.kind === "score" && (!d.side || !d.points)) return fail("Falta quién marca.");
  if ((d.kind === "yellow" || d.kind === "red") && !d.playerId) return fail("Elige el jugador.", { playerId: ["Elige el jugador."] });
  if (d.kind === "sub" && (!d.playerId || !d.playerOutId || d.playerId === d.playerOutId))
    return fail("Elige quién entra y quién sale.", { playerId: ["Elige quién entra."], playerOutId: ["Elige quién sale."] });
  if (d.kind === "note" && !d.note) return fail("Escribe la nota.", { note: ["Escribe la nota."] });
  const supabase = await createClient();
  const { error } = await supabase.from("game_events").insert({
    id: d.eventId,
    club_id: ctx.clubId,
    game_id: d.gameId,
    minute: d.minute,
    kind: d.kind,
    side: d.kind === "score" ? d.side : null,
    points: d.kind === "score" ? d.points : null,
    player_id: d.kind === "score" && d.side === "against" ? null : (d.playerId ?? null),
    player_out_id: d.kind === "sub" ? d.playerOutId : null,
    note: d.note,
  });
  // 23505: it was already recorded (the first attempt got through but its answer did not).
  if (error && error.code !== "23505") return fail(friendlyDbError(error));
  revalidatePath(`${live$(ctx.slug, d.gameId)}/directo`);
  return ok("Apuntado.");
}

/** Deletes a line of the live feed (also from the phone's queue: deleting it twice is harmless). */
export async function removeLiveEvent(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ slug: z.string(), gameId: uuid, eventId: uuid }).safeParse(input);
  if (!parsed.success) return fail("No se ha podido borrar.");
  const ctx = await authorizeClubAction(parsed.data.slug, competitions);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("game_events").delete().eq("id", parsed.data.eventId).eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`${live$(ctx.slug, parsed.data.gameId)}/directo`);
  return ok("Borrado.");
}

/** Ends the match: score and each player's sheet from the live events. */
export async function finishLive(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const v = formToObject(formData);
  if (!uuid.safeParse(v.gameId).success) return fail("Partido no válido.");
  const ctx = await authorizeClubAction(v.slug, competitions);
  if (!ctx) return fail(NOT_ALLOWED);
  const gameId = v.gameId!;
  const kind = sheetKind(ctx.sport);
  const supabase = await createClient();
  const [{ data: events }, { data: called }] = await Promise.all([
    supabase.from("game_events").select("id, minute, kind, side, points, player_id, player_out_id").eq("game_id", gameId).eq("club_id", ctx.clubId),
    supabase.from("game_players").select("player_id").eq("game_id", gameId).eq("club_id", ctx.clubId),
  ]);
  const score = liveScore(events ?? []);
  // Volleyball is decided by sets: the points live do not make the final score.
  const scoreUpdate = kind === "volleyball" ? {} : { score_for: score.for, score_against: score.against };
  const { error } = await supabase
    .from("games")
    .update({ live_ended_at: new Date().toISOString(), status: "played", ...scoreUpdate })
    .eq("id", gameId)
    .eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));

  const stats = statsFromEvents(kind, events ?? []);
  const cols = liveColumns(kind);
  const calledIds = new Set((called ?? []).map((c) => c.player_id));
  let missing = 0;
  for (const id of new Set([...calledIds, ...stats.keys()])) {
    const row = Object.fromEntries(cols.map((c) => [c, stats.get(id)?.[c] ?? 0])) as Partial<Record<StatColumn, number>>;
    const res = calledIds.has(id)
      ? await supabase.from("game_players").update(row).eq("game_id", gameId).eq("player_id", id)
      : await supabase.from("game_players").insert({ ...row, club_id: ctx.clubId, game_id: gameId, player_id: id });
    if (res.error) missing++;
  }
  revalidatePath(`/club/${ctx.slug}/competicion`, "layout");
  redirect(`${live$(ctx.slug, gameId)}?terminado=${missing ? `revisar-${missing}` : "1"}`);
}

// ------------------------------------------------------------------ pizarra

export async function saveBoard(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(boardSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);
  let data;
  try {
    data = boardDataSchema.parse(JSON.parse(d.data));
  } catch {
    return fail("La jugada no se ha podido leer. Vuelve a intentarlo.");
  }
  const supabase = await createClient();
  if (d.boardId) {
    const { error } = await supabase.from("tactic_boards").update({ name: d.name, data }).eq("id", d.boardId).eq("club_id", ctx.clubId);
    if (error) return fail(denied(error) ?? friendlyDbError(error));
    revalidatePath(`${training$(ctx.slug)}/pizarra`, "layout");
    return ok("Jugada guardada.");
  }
  const { data: created, error } = await supabase.from("tactic_boards").insert({ club_id: ctx.clubId, name: d.name, data }).select("id").single();
  if (error || !created) return fail(error ? (denied(error) ?? friendlyDbError(error)) : "No se ha podido guardar.");
  redirect(`${training$(ctx.slug)}/pizarra/${created.id}?nueva=1`);
}

export async function deleteBoard(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  if (!uuid.safeParse(v.boardId).success) return;
  const ctx = await authorizeClubAction(v.slug, training);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("tactic_boards").delete().eq("id", v.boardId!).eq("club_id", ctx.clubId);
  redirect(`${training$(ctx.slug)}/pizarra`);
}

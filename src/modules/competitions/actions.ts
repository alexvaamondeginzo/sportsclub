"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { pushCallup } from "@/core/push/notify";
import { allowAction } from "@/core/security/rate-limit";
import { z } from "zod";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { formToObject, parseForm } from "@/lib/forms";
import { zonedToUtc } from "@/modules/bookings/slots";
import { findEvent, gymTotal, parseMark, parseScore, parseWind, usesDE, usesWind } from "./events";
import { derivedGoals, periodRule, scoreFromPeriods, SHEET_FIELDS, sheetKind, type Period, type StatColumn } from "./sport-rules";
import { gameSchema, markSchema, meetSchema, resultSchema } from "./schemas";

const manage = { module: "competitions", permission: "competitions.manage" } as const;
const NOT_ALLOWED = "No tienes permiso para gestionar la competición de este club.";
const base = (slug: string) => `/club/${slug}/competicion`;

// ------------------------------------------------------------------ partidos

export async function saveGame(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(gameSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, manage);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const row = {
    opponent: d.opponent,
    is_home: d.isHome === "home",
    starts_at: zonedToUtc(d.day, d.time, ctx.timezone),
    place: d.place,
    competition: d.competition,
    group_id: d.groupId ?? null,
    notes: d.notes,
  };
  if (d.gameId) {
    const { error } = await supabase.from("games").update(row).eq("id", d.gameId).eq("club_id", ctx.clubId);
    if (error) return fail(friendlyDbError(error));
    revalidatePath(base(ctx.slug), "layout");
    return ok("Partido guardado.");
  }
  const { data, error } = await supabase.from("games").insert({ ...row, club_id: ctx.clubId }).select("id").single();
  if (error || !data) return fail(error ? friendlyDbError(error) : "No se ha podido crear el partido.");
  revalidatePath(base(ctx.slug), "layout");
  redirect(`${base(ctx.slug)}/partido/${data.id}?creado=1`);
}

const refSchema = z.object({ slug: z.string(), gameId: z.uuid() });

export async function deleteGame(formData: FormData): Promise<void> {
  const parsed = refSchema.safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, manage);
  if (!ctx) return;
  const supabase = await createClient();
  const { error } = await supabase.from("games").delete().eq("id", parsed.data.gameId).eq("club_id", ctx.clubId);
  revalidatePath(base(ctx.slug), "layout");
  if (!error) redirect(base(ctx.slug));
}

/** Convocatoria: who is called up and who starts. Stats of those who stay are kept. */
export async function saveCallup(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = refSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("Vuelve a abrir el partido e inténtalo otra vez.");
  const ctx = await authorizeClubAction(parsed.data.slug, manage);
  if (!ctx) return fail(NOT_ALLOWED);
  const uuid = z.uuid();
  const called = new Set(formData.getAll("called").filter((v): v is string => uuid.safeParse(v).success));
  const starters = new Set(formData.getAll("starter").filter((v): v is string => uuid.safeParse(v).success && called.has(v as string)));
  const gameId = parsed.data.gameId;

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("game_players")
    .select("player_id, starter")
    .eq("game_id", gameId)
    .eq("club_id", ctx.clubId);
  if (readError) return fail(friendlyDbError(readError));
  const had = new Map((existing ?? []).map((r) => [r.player_id, r.starter]));

  const gone = [...had.keys()].filter((id) => !called.has(id));
  if (gone.length) {
    const { error } = await supabase.from("game_players").delete().eq("game_id", gameId).in("player_id", gone);
    if (error) return fail(friendlyDbError(error));
  }
  const added = [...called].filter((id) => !had.has(id));
  if (added.length) {
    const { error } = await supabase
      .from("game_players")
      .insert(added.map((player_id) => ({ club_id: ctx.clubId, game_id: gameId, player_id, starter: starters.has(player_id) })));
    if (error) return fail(friendlyDbError(error));
  }
  for (const [id, wasStarter] of had) {
    if (!called.has(id) || wasStarter === starters.has(id)) continue;
    const { error } = await supabase.from("game_players").update({ starter: starters.has(id) }).eq("game_id", gameId).eq("player_id", id);
    if (error) return fail(friendlyDbError(error));
  }
  revalidatePath(base(ctx.slug), "layout");
  if (added.length && (await allowAction("pushChange"))) {
    after(() => pushCallup({ gameId, playerIds: added, slug: ctx.slug, clubName: ctx.branding.displayName, timezone: ctx.timezone }));
  }
  return ok(called.size ? `Convocatoria guardada: ${called.size} ${called.size === 1 ? "jugador" : "jugadores"}, ${starters.size} titulares.` : "Convocatoria vacía.");
}

const stat = (formData: FormData, key: string, max: number): number | null | "bad" => {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : "bad";
};

/**
 * Resultado del partido, marcador por periodos y la ficha de cada
 * convocado, en un solo formulario. Lo que se apunta depende del deporte.
 */
export async function saveResult(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(resultSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, manage);
  if (!ctx) return fail(NOT_ALLOWED);
  const kind = sheetKind(ctx.sport);
  const fields = SHEET_FIELDS[kind];
  const supabase = await createClient();

  const { data: rows, error: readError } = await supabase.from("game_players").select("player_id").eq("game_id", d.gameId).eq("club_id", ctx.clubId);
  if (readError) return fail(friendlyDbError(readError));

  const fieldErrors: Record<string, string[]> = {};
  const updates: { player_id: string; values: Partial<Record<StatColumn, number | null>> }[] = [];
  for (const { player_id } of rows ?? []) {
    const values: Partial<Record<StatColumn, number | null>> = {};
    let bad = false;
    for (const field of fields) {
      const v = stat(formData, `${field.key}_${player_id}`, field.max);
      if (v === "bad") {
        fieldErrors[`${field.key}_${player_id}`] = [`Número entre 0 y ${field.max}.`];
        bad = true;
        continue;
      }
      values[field.column] = field.column === "minutes" ? v : (v ?? 0);
    }
    if (bad) continue;
    const goals = derivedGoals(kind, values);
    if (goals !== null) values.goals = Math.min(goals, 200);
    updates.push({ player_id, values });
  }

  // Marcador por periodos: los dos números o ninguno.
  const rule = periodRule(kind);
  const periods: Period[] = [];
  if (rule && d.status === "played") {
    for (let n = 1; n <= rule.max; n++) {
      const a = stat(formData, `pf_${n}`, 999);
      const b = stat(formData, `pa_${n}`, 999);
      if (a === null && b === null) continue;
      if (a === "bad" || b === "bad" || a === null || b === null) {
        fieldErrors[`pf_${n}`] = ["Escribe los dos números (0–999)."];
        continue;
      }
      periods.push({ period: n, score_for: a, score_against: b });
    }
  }
  if (Object.keys(fieldErrors).length) return fail("Revisa los números marcados.", fieldErrors);

  const fromPeriods = scoreFromPeriods(kind, periods);
  const scoreFor = fromPeriods?.for ?? d.scoreFor;
  const scoreAgainst = fromPeriods?.against ?? d.scoreAgainst;
  if (d.status === "played" && (scoreFor === null || scoreAgainst === null)) {
    return fail("Revisa los campos marcados.", { scoreFor: ["Escribe el resultado."], scoreAgainst: ["Escribe el resultado."] });
  }

  const { error } = await supabase
    .from("games")
    .update({
      status: d.status,
      score_for: d.status === "played" ? scoreFor : null,
      score_against: d.status === "played" ? scoreAgainst : null,
    })
    .eq("id", d.gameId)
    .eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  if (rule) {
    const { error: delError } = await supabase.from("game_periods").delete().eq("game_id", d.gameId).eq("club_id", ctx.clubId);
    if (delError) return fail(friendlyDbError(delError));
    if (periods.length) {
      const { error: insError } = await supabase.from("game_periods").insert(periods.map((p) => ({ ...p, club_id: ctx.clubId, game_id: d.gameId })));
      if (insError) return fail(friendlyDbError(insError));
    }
  }
  for (const u of updates) {
    // Only `minutes` may be empty; every other stat was set to a number above.
    const values = u.values as Partial<Record<StatColumn, number>> & { minutes?: number | null };
    const { error: e } = await supabase.from("game_players").update(values).eq("game_id", d.gameId).eq("player_id", u.player_id);
    if (e) return fail(friendlyDbError(e));
  }
  revalidatePath(base(ctx.slug), "layout");
  return ok(d.status === "played" ? "Resultado y estadísticas guardados." : "Partido guardado.");
}

// ------------------------------------------------------------------ competiciones y marcas

export async function saveMeet(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(meetSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, manage);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const row = { name: d.name, held_on: d.day, place: d.place, pool_length: ctx.sport === "natacion" ? d.pool : null, notes: d.notes };
  if (d.meetId) {
    const { error } = await supabase.from("meets").update(row).eq("id", d.meetId).eq("club_id", ctx.clubId);
    if (error) return fail(friendlyDbError(error));
    revalidatePath(base(ctx.slug), "layout");
    return ok("Competición guardada.");
  }
  const { data, error } = await supabase.from("meets").insert({ ...row, club_id: ctx.clubId }).select("id").single();
  if (error || !data) return fail(error ? friendlyDbError(error) : "No se ha podido crear la competición.");
  revalidatePath(base(ctx.slug), "layout");
  redirect(`${base(ctx.slug)}/prueba/${data.id}?creada=1`);
}

const meetRef = z.object({ slug: z.string(), meetId: z.uuid() });

export async function deleteMeet(formData: FormData): Promise<void> {
  const parsed = meetRef.safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, manage);
  if (!ctx) return;
  const supabase = await createClient();
  const { error } = await supabase.from("meets").delete().eq("id", parsed.data.meetId).eq("club_id", ctx.clubId);
  revalidatePath(base(ctx.slug), "layout");
  if (!error) redirect(base(ctx.slug));
}

export async function addMark(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(markSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, manage);
  if (!ctx) return fail(NOT_ALLOWED);
  const event = findEvent(ctx.sport, d.event);
  if (!event) return fail("Revisa los campos marcados.", { event: ["Elige la prueba."] });
  const hint = { time: "Escribe el tiempo así: 34.56 o 1:02.34", distance: "Escribe la marca en metros, así: 5.42", score: "Escribe la nota así: 13,450" };

  // Gimnasia artística: D + E − penalización, si se apuntan por separado.
  let dScore: number | null = null;
  let eScore: number | null = null;
  let penalty: number | null = null;
  let value: number | null = null;
  if (event.kind === "score" && usesDE(event.key) && (d.dScore || d.eScore)) {
    dScore = d.dScore ? parseScore(d.dScore) : null;
    eScore = d.eScore ? parseScore(d.eScore) : null;
    penalty = !d.penalty || /^0+([.,]0*)?$/.test(d.penalty) ? 0 : parseScore(d.penalty);
    const errors: Record<string, string[]> = {};
    if (dScore === null) errors.dScore = ["Escribe la nota D así: 5,200"];
    if (eScore === null || eScore > 10_000) errors.eScore = ["Escribe la nota E así: 8,350 (como mucho 10)."];
    if (penalty === null) errors.penalty = ["Escribe la penalización así: 0,300"];
    if (Object.keys(errors).length) return fail("Revisa los campos marcados.", errors);
    value = gymTotal(dScore!, eScore!, penalty!);
    if (value === null) return fail("Revisa los campos marcados.", { eScore: ["Con esa penalización la nota no sale."] });
  } else {
    value = d.mark ? parseMark(event.kind, d.mark) : null;
    if (value === null) return fail("Revisa los campos marcados.", { mark: [d.mark ? hint[event.kind] : "Escribe la marca."] });
  }
  let wind: number | null = null;
  if (d.wind && usesWind(event.key)) {
    wind = parseWind(d.wind);
    if (wind === null) return fail("Revisa los campos marcados.", { wind: ["Escribe el viento así: +1.8 o -0.4"] });
  }
  const supabase = await createClient();
  const { error } = await supabase.from("meet_results").insert({
    club_id: ctx.clubId,
    meet_id: d.meetId,
    player_id: d.playerId,
    event: event.key,
    time_ms: event.kind === "time" ? value : null,
    distance_cm: event.kind === "distance" ? value : null,
    score_milli: event.kind === "score" ? value : null,
    d_score_milli: dScore,
    e_score_milli: eScore,
    penalty_milli: dScore !== null ? penalty : null,
    wind_ms: wind,
    position: d.position,
  });
  if (error) {
    if (error.code === "23505") return fail("Ese deportista ya tiene marca en esta prueba. Bórrala antes si quieres cambiarla.");
    return fail(friendlyDbError(error));
  }
  revalidatePath(base(ctx.slug), "layout");
  return ok("Marca guardada.");
}

const markRef = z.object({ slug: z.string(), resultId: z.uuid() });

export async function deleteMark(formData: FormData): Promise<void> {
  const parsed = markRef.safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, manage);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("meet_results").delete().eq("id", parsed.data.resultId).eq("club_id", ctx.clubId);
  revalidatePath(base(ctx.slug), "layout");
}

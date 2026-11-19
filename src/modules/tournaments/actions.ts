"use server";

import { TOO_MANY, allowAction } from "@/core/security/rate-limit";

import { revalidatePath, updateTag } from "next/cache";
import { clubTag } from "@/modules/site/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { formToObject, parseForm } from "@/lib/forms";
import {
  americanoDraw,
  groupStageDone,
  groupsDraw,
  knockoutDraw,
  leagueDraw,
  parseScore,
  qualifiersOrder,
  seedOrder,
  standings,
  type DrawMatch,
  type PlayedMatch,
} from "./draw";
import { zonedToUtc } from "@/modules/bookings/slots";
import { entrySchema, resultSchema, tournamentSchema } from "./schemas";

const manage = { module: "tournaments", permission: "tournaments.manage" } as const;
const NOT_ALLOWED = "No tienes permiso para gestionar torneos en este club.";
/** Unbiased, unpredictable draws. */
const secureRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const page = (slug: string, id: string) => `/club/${slug}/torneos/${id}`;

/** Registrations close at the end of that day in the club's time zone. */
const closesAt = (day: string | null, timezone: string) => (day ? zonedToUtc(day, "23:59", timezone) : null);

export async function saveTournament(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(tournamentSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, manage);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const row = {
    name: d.name,
    description: d.description || null,
    category_id: d.categoryId ?? null,
    starts_on: d.startsOn,
    ends_on: d.endsOn,
    registration_closes_at: closesAt(d.closesOn, ctx.timezone),
    max_entries: d.maxEntries,
    entry_fee_cents: d.fee,
    families_can_enter: d.familiesCanEnter,
    groups_count: d.format === "groups_knockout" ? d.groupsCount : null,
    qualifiers_per_group: d.format === "groups_knockout" ? (d.qualifiers ?? 2) : null,
    points_win: d.pointsWin,
    points_loss: d.pointsLoss,
  };
  if (d.tournamentId) {
    const { error } = await supabase.from("tournaments").update(row).eq("id", d.tournamentId).eq("club_id", ctx.clubId);
    if (error) return fail(friendlyDbError(error));
    revalidatePath(`/club/${ctx.slug}/torneos`, "layout");
    updateTag(clubTag(ctx.clubId));
    return ok("Torneo guardado.");
  }
  const { data, error } = await supabase
    .from("tournaments")
    .insert({ ...row, club_id: ctx.clubId, format: d.format, play: d.play })
    .select("id")
    .single();
  if (error || !data) return fail(error ? friendlyDbError(error) : "No se ha podido crear el torneo.");
  revalidatePath(`/club/${ctx.slug}/torneos`, "layout");
  updateTag(clubTag(ctx.clubId));
  redirect(`${page(ctx.slug, data.id)}?creado=1`);
}

const statusSchema = z.object({
  slug: z.string(),
  tournamentId: z.uuid(),
  status: z.enum(["draft", "registration", "in_progress", "finished", "cancelled"]),
});

export async function setTournamentStatus(formData: FormData): Promise<void> {
  const parsed = statusSchema.safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, manage);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.rpc("set_tournament_status", { p_tournament: parsed.data.tournamentId, p_status: parsed.data.status });
  revalidatePath(`/club/${ctx.slug}/torneos`, "layout");
  updateTag(clubTag(ctx.clubId));
}

const refSchema = z.object({ slug: z.string(), tournamentId: z.uuid() });

export async function deleteTournament(formData: FormData): Promise<void> {
  const parsed = refSchema.safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, manage);
  if (!ctx) return;
  const supabase = await createClient();
  const { error } = await supabase.from("tournaments").delete().eq("id", parsed.data.tournamentId).eq("club_id", ctx.clubId);
  revalidatePath(`/club/${ctx.slug}/torneos`, "layout");
  updateTag(clubTag(ctx.clubId));
  if (!error) redirect(`/club/${ctx.slug}/torneos`);
}

// ------------------------------------------------------------------ entries

export async function addEntry(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(entrySchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "tournaments" });
  if (!ctx) return fail(NOT_ALLOWED);
  if (!(await allowAction("enterTournament"))) return fail(TOO_MANY);
  const supabase = await createClient();
  const { error } = await supabase.rpc("enter_tournament", {
    p_tournament: d.tournamentId,
    p_player: d.playerId,
    p_partner: d.partnerId ?? undefined,
    p_seed: d.seed ?? undefined,
    p_note: d.note ?? "",
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(page(ctx.slug, d.tournamentId));
  updateTag(clubTag(ctx.clubId));
  return ok("Inscripción hecha.");
}

const editEntrySchema = z.object({
  slug: z.string(),
  tournamentId: z.uuid(),
  entryId: z.uuid(),
  partnerId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  seed: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 64), { error: "Entre 1 y 64." }),
});

export async function updateEntry(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(editEntrySchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, manage);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_entry", {
    p_entry: d.entryId,
    p_partner: d.partnerId ?? (null as unknown as string),
    p_seed: d.seed ?? (null as unknown as number),
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(page(ctx.slug, d.tournamentId));
  updateTag(clubTag(ctx.clubId));
  return ok("Guardado.");
}

export async function withdrawEntry(formData: FormData): Promise<void> {
  const parsed = refSchema.extend({ entryId: z.uuid() }).safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "tournaments" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.rpc("withdraw_entry", { p_entry: parsed.data.entryId });
  revalidatePath(page(ctx.slug, parsed.data.tournamentId));
  updateTag(clubTag(ctx.clubId));
}

// ------------------------------------------------------------------ draw

type EntryRow = { id: string; player_id: string; seed: number | null; group_no: number | null; partner_id: string | null };

export async function makeDraw(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = refSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("No se ha podido sortear.");
  const ctx = await authorizeClubAction(parsed.data.slug, manage);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const [{ data: t }, { data: entries }, { data: existing }] = await Promise.all([
    supabase.from("tournaments").select("id, format, play, groups_count, qualifiers_per_group, points_win, points_loss").eq("id", parsed.data.tournamentId).maybeSingle(),
    supabase.from("tournament_entries").select("id, player_id, partner_id, seed, group_no").eq("tournament_id", parsed.data.tournamentId),
    supabase.from("tournament_matches").select("stage, status, group_no, entry_a, entry_b, sets, winner").eq("tournament_id", parsed.data.tournamentId),
  ]);
  if (!t) return fail("No encontramos el torneo.");
  const list = (entries ?? []) as EntryRow[];
  if (t.play === "doubles" && list.some((e) => !e.partner_id)) return fail("Falta la pareja de alguna inscripción. Complétala antes de sortear.");

  let matches: DrawMatch[];
  let groups: Record<string, number> | undefined;
  try {
    if ((existing ?? []).length > 0) {
      // Second step of "groups + knockout": the bracket with the best of each group.
      if (t.format !== "groups_knockout") return fail("El sorteo ya está hecho.");
      const played = (existing ?? []) as unknown as Array<PlayedMatch & { stage: string; group_no: number | null }>;
      if (!groupStageDone(played)) return fail("Faltan resultados de la fase de grupos.");
      const byGroup = new Map<number, string[]>();
      for (const e of list) if (e.group_no) byGroup.set(e.group_no, [...(byGroup.get(e.group_no) ?? []), e.id]);
      const ranked = [...byGroup.keys()]
        .sort((a, b) => a - b)
        .map((g) =>
          standings(
            byGroup.get(g)!,
            played.filter((m) => m.stage === "group" && m.group_no === g),
            { win: t.points_win, loss: t.points_loss },
          ).map((s) => s.id),
        );
      matches = knockoutDraw(qualifiersOrder(ranked, t.qualifiers_per_group ?? 2), "ko");
    } else if (t.format === "knockout") {
      matches = knockoutDraw(seedOrder(list, secureRandom));
    } else if (t.format === "league") {
      matches = leagueDraw(seedOrder(list, secureRandom));
    } else if (t.format === "groups_knockout") {
      const res = groupsDraw(seedOrder(list, secureRandom), t.groups_count ?? 2);
      matches = res.matches;
      groups = res.groupOf;
    } else {
      matches = americanoDraw(seedOrder(list, secureRandom).map((id) => list.find((e) => e.id === id)!.player_id));
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return fail(
      msg.includes("americano")
        ? "Un americano necesita 4, 8, 12… jugadores (hasta 32)."
        : msg.includes("group")
          ? "Cada grupo necesita al menos dos inscripciones. Pon menos grupos."
          : "Hacen falta al menos dos inscripciones para sortear.",
    );
  }

  const { error } = await supabase.rpc("save_draw", {
    p_tournament: t.id,
    p_matches: matches as unknown as never,
    p_groups: (groups ?? null) as unknown as never,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(page(ctx.slug, t.id));
  updateTag(clubTag(ctx.clubId));
  // The draw button goes away once play starts, so the message travels with the page.
  redirect(`${page(ctx.slug, t.id)}?sorteo=${(existing ?? []).length > 0 ? "final" : "1"}`);
}

// ------------------------------------------------------------------ results

export async function recordResult(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(resultSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "tournaments" });
  if (!ctx) return fail("No puedes apuntar resultados.");
  const sets = d.walkover ? null : parseScore(d.score ?? "");
  if (!d.walkover && !sets) return fail("Escribe el resultado como 6-4 6-3 (o 6-4 3-6 10-8).", { score: ["Formato: 6-4 6-3"] });
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_result", {
    p_match: d.matchId,
    p_sets: (sets ?? []) as unknown as never,
    p_walkover: d.walkover ?? undefined,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(page(ctx.slug, d.tournamentId));
  updateTag(clubTag(ctx.clubId));
  return ok("Resultado guardado.");
}

export async function clearResult(formData: FormData): Promise<void> {
  const parsed = refSchema.extend({ matchId: z.uuid() }).safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "tournaments" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.rpc("clear_result", { p_match: parsed.data.matchId });
  revalidatePath(page(ctx.slug, parsed.data.tournamentId));
  updateTag(clubTag(ctx.clubId));
}

/** Families: enter one of their own players (the database checks it is theirs and that registration is open). */
export async function enterMyPlayer(formData: FormData): Promise<void> {
  const parsed = refSchema.extend({ playerId: z.uuid() }).safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "tournaments" });
  if (!ctx) return;
  if (!(await allowAction("enterTournament"))) redirect(`${page(ctx.slug, parsed.data.tournamentId)}?error=${encodeURIComponent(TOO_MANY)}`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("enter_tournament", { p_tournament: parsed.data.tournamentId, p_player: parsed.data.playerId });
  revalidatePath(page(ctx.slug, parsed.data.tournamentId));
  updateTag(clubTag(ctx.clubId));
  redirect(`${page(ctx.slug, parsed.data.tournamentId)}?${error ? `error=${encodeURIComponent(friendlyDbError(error))}` : "apuntado=1"}`);
}

"use server";

import { revalidatePath, updateTag } from "next/cache";
import { clubTag } from "@/modules/site/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { pushSessionChange } from "@/core/push/notify";
import { allowAction } from "@/core/security/rate-limit";
import { getSessionUser } from "@/core/auth/session";
import { createAdminClient } from "@/core/db/admin";
import { createClient } from "@/core/db/server";
import { readRsvpLink } from "@/core/security/signed-link";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction, getTenantContext } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import {
  attendanceSchema,
  cancelSessionSchema,
  closureRefSchema,
  closureSchema,
  hoursEditSchema,
  hoursRefSchema,
  hoursSchema,
  rsvpDeadlineSchema,
  rsvpSchema,
  scheduleRefSchema,
  scheduleSchema,
  sessionRefSchema,
  sessionSchema,
  trialPlayerSchema,
} from "./schemas";

const NOT_ALLOWED = "No tienes permiso para gestionar los entrenamientos de este grupo.";
const training = { module: "training" } as const;

/** RLS decides group by group; these errors mean "not your group". */
const denied = (error: { code?: string } | null) => (error?.code === "42501" ? NOT_ALLOWED : null);

async function venueOf(courtId: string | undefined) {
  if (!courtId) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("courts").select("venue_id").eq("id", courtId).maybeSingle();
  return data?.venue_id ?? null;
}

// ------------------------------------------------------------------ schedules

export async function saveSchedule(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(scheduleSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);

  const row = {
    weekday: d.weekday,
    start_time: d.startTime,
    end_time: d.endTime,
    court_id: d.courtId ?? null,
    venue_id: await venueOf(d.courtId),
    valid_from: d.validFrom,
    valid_until: d.validUntil ?? null,
  };
  const supabase = await createClient();
  const { error } = d.scheduleId
    ? await supabase.from("training_schedules").update(row).eq("id", d.scheduleId).eq("club_id", ctx.clubId)
    : await supabase.from("training_schedules").insert({ club_id: ctx.clubId, group_id: d.groupId, ...row });
  if (error) return fail(denied(error) ?? friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(d.scheduleId ? "Horario guardado. Las próximas sesiones se han actualizado." : "Horario creado. Ya están las sesiones de las próximas 8 semanas.");
}

export async function deleteSchedule(formData: FormData): Promise<void> {
  const parsed = parseForm(scheduleRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, training);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("training_schedules").delete().eq("id", parsed.data.scheduleId).eq("club_id", ctx.clubId);
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
}

// ------------------------------------------------------------------ sessions

export async function saveSession(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(sessionSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);

  const supabase = await createClient();
  // To tell families when an existing session moves (day, time or place).
  const { data: before } = d.sessionId
    ? await supabase.from("training_sessions").select("starts_at, ends_at, court_id, status").eq("id", d.sessionId).eq("club_id", ctx.clubId).maybeSingle()
    : { data: null };
  const { data: id, error } = await supabase.rpc("save_session", {
    p_club: ctx.clubId,
    p_session: d.sessionId ?? (null as unknown as string),
    p_group: d.groupId,
    p_day: d.day,
    p_start: d.startTime,
    p_end: d.endTime,
    p_venue: (await venueOf(d.courtId)) ?? undefined,
    p_court: d.courtId,
    p_coach: d.coachId,
    p_notes: d.notes,
  });
  if (error || !id) return fail(denied(error) ?? friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  if (!d.sessionId) redirect(`/club/${ctx.slug}/entrenamientos/${id}?created=1`);
  if (before && before.status === "scheduled") {
    const { data: now } = await supabase.from("training_sessions").select("starts_at, ends_at, court_id").eq("id", d.sessionId).maybeSingle();
    if (now && (now.starts_at !== before.starts_at || now.ends_at !== before.ends_at || now.court_id !== before.court_id)) {
      const sessionId = d.sessionId;
      if (await allowAction("pushChange")) {
        after(() => pushSessionChange({ sessionId, slug: ctx.slug, clubName: ctx.branding.displayName, timezone: ctx.timezone, change: "changed" }));
      }
    }
  }
  return ok("Sesión guardada.");
}

export async function cancelSession(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(cancelSessionSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("training_sessions")
    .update({ status: "cancelled", cancelled_reason: parsed.data.reason, customized: true }, { count: "exact" })
    .eq("id", parsed.data.sessionId)
    .eq("club_id", ctx.clubId)
    .eq("status", "scheduled");
  if (error) return fail(denied(error) ?? friendlyDbError(error));
  if (!count) return fail(NOT_ALLOWED);
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  const sessionId = parsed.data.sessionId;
  if (await allowAction("pushChange")) {
    after(() => pushSessionChange({ sessionId, slug: ctx.slug, clubName: ctx.branding.displayName, timezone: ctx.timezone, change: "cancelled" }));
  }
  return ok("Sesión cancelada.");
}

export async function restoreSession(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(sessionRefSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("training_sessions")
    .update({ status: "scheduled", cancelled_reason: null, closure_id: null }, { count: "exact" })
    .eq("id", parsed.data.sessionId)
    .eq("club_id", ctx.clubId)
    .eq("status", "cancelled");
  if (error) return fail(denied(error) ?? friendlyDbError(error));
  if (!count) return fail(NOT_ALLOWED);
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Sesión recuperada.");
}

export async function deleteSession(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(sessionRefSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("training_sessions")
    .delete({ count: "exact" })
    .eq("id", parsed.data.sessionId)
    .eq("club_id", ctx.clubId)
    .is("schedule_id", null);
  if (error) return fail(denied(error) ?? friendlyDbError(error));
  if (!count) return fail("Solo se borran las sesiones extra. Las del horario se cancelan.");
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  redirect(`/club/${ctx.slug}/entrenamientos`);
}

// ------------------------------------------------------------------ attendance

/** Saves the whole list at once; RLS checks the caller may record in this session. */
export async function saveAttendance(input: unknown): Promise<ActionResult<{ kept: string[] }>> {
  const parsed = attendanceSchema.safeParse(input);
  if (!parsed.success) return fail("Revisa la lista.");
  const ctx = await authorizeClubAction(parsed.data.slug, training);
  const user = await getSessionUser();
  if (!ctx || !user) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  // A list taken without signal keeps the time it was taken (never in the future, at most a week ago).
  const now = Date.now();
  const at = parsed.data.markedAt ? Math.min(now, Math.max(now - 7 * 86_400_000, Date.parse(parsed.data.markedAt))) : now;
  const recordedAt = new Date(at).toISOString();
  let entries = parsed.data.entries;
  let kept: string[] = [];
  if (parsed.data.markedAt) {
    // The last change wins: whoever marked a player after this list was taken keeps their mark.
    const { data: existing } = await supabase
      .from("attendance")
      .select("player_id, status, recorded_at, recorded_by")
      .eq("session_id", parsed.data.sessionId)
      .in("player_id", entries.map((e) => e.playerId));
    const newerRows = (existing ?? []).filter((r) => r.recorded_by !== user.id && Date.parse(r.recorded_at) > at);
    const newer = new Set(newerRows.map((r) => r.player_id));
    // Only worth telling when the marks differ (the same mark twice loses nothing).
    const wanted = new Map(entries.map((e) => [e.playerId, e.status]));
    const differ = newerRows.filter((r) => wanted.get(r.player_id) !== r.status).map((r) => r.player_id);
    if (differ.length) {
      const { data: people } = await supabase.from("players").select("first_name, last_name").in("id", differ).order("first_name");
      kept = (people ?? []).map((p) => `${p.first_name} ${p.last_name}`);
    }
    entries = entries.filter((e) => !newer.has(e.playerId));
  }
  if (entries.length) {
    const { error } = await supabase.from("attendance").upsert(
      entries.map((e) => ({
        club_id: ctx.clubId,
        session_id: parsed.data.sessionId,
        player_id: e.playerId,
        status: e.status,
        recorded_by: user.id,
        recorded_at: recordedAt,
      })),
      { onConflict: "session_id,player_id" },
    );
    if (error) return fail(error.code === "42501" ? "No puedes pasar lista en esta sesión." : friendlyDbError(error));
  }
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(kept.length ? `Lista guardada. Otra persona cambió después a ${kept.join(", ")}: se queda su marca.` : "Lista guardada.", { kept });
}

/**
 * Someone comes to try: add them from the list, on trial, in the session's
 * group and marked present. The database checks the caller takes this
 * group's attendance and refuses a duplicate name.
 */
export async function addTrialPlayer(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(trialPlayerSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, training);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_trial_player", {
    p_session: parsed.data.sessionId,
    p_first: parsed.data.firstName,
    p_last: parsed.data.lastName,
    p_phone: parsed.data.phone || undefined,
  });
  if (error) {
    if (error.code === "23505") return fail("Ya hay un jugador con ese nombre y apellidos. Si es el mismo, añádelo al grupo desde su ficha.");
    if (error.code === "42501") return fail("No puedes añadir jugadores a esta sesión.");
    return fail(friendlyDbError(error));
  }
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(`${parsed.data.firstName} está en la lista, a prueba y presente.`);
}

// ------------------------------------------------------------------ families

/** "Attends unless they say no": a "no" row; changing their mind removes it. */
export async function answerSession(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(rsvpSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await getTenantContext(parsed.data.slug);
  const user = await getSessionUser();
  if (!ctx || !user || !ctx.modules.has("training")) return fail("No se ha podido guardar la respuesta.");
  const supabase = await createClient();
  const { error } = parsed.data.attending
    ? await supabase.from("session_rsvps").delete().eq("session_id", parsed.data.sessionId).eq("player_id", parsed.data.playerId)
    : await supabase.from("session_rsvps").upsert(
        {
          club_id: ctx.clubId,
          session_id: parsed.data.sessionId,
          player_id: parsed.data.playerId,
          response: "no",
          responded_by: user.id,
          responded_at: new Date().toISOString(),
        },
        { onConflict: "session_id,player_id" },
      );
  if (error) return fail(error.code === "42501" ? "El plazo para responder a esta sesión ya se ha cerrado." : friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok(parsed.data.attending ? "Apuntado: va." : "Avisado: no va.");
}

// ------------------------------------------------------------------ club calendar settings

export async function addClosure(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(closureSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "training", permission: "training.manage.all" });
  const user = await getSessionUser();
  if (!ctx || !user) return fail("Solo quien gestiona todos los entrenamientos marca días sin entrenamiento.");
  const supabase = await createClient();
  const { error } = await supabase.from("club_closures").insert({
    club_id: ctx.clubId,
    starts_on: parsed.data.startsOn,
    ends_on: parsed.data.endsOn ?? parsed.data.startsOn,
    reason: parsed.data.reason,
    created_by: user.id,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Guardado. Las sesiones de esos días se han cancelado.");
}

export async function removeClosure(formData: FormData): Promise<void> {
  const parsed = parseForm(closureRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "training", permission: "training.manage.all" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("club_closures").delete().eq("id", parsed.data.closureId).eq("club_id", ctx.clubId);
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
}

export async function setRsvpDeadline(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(rsvpDeadlineSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return fail("Solo los administradores cambian la convocatoria.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("clubs")
    .update({ rsvp_close_hours: parsed.data.hours, training_reminders: parsed.data.reminders === "on" })
    .eq("id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Convocatoria guardada.");
}

// ------------------------------------------------------------------ coach hours

export async function addHours(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(hoursSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "coaches" });
  const user = await getSessionUser();
  if (!ctx || !user) return fail("No puedes registrar horas en este club.");
  const supabase = await createClient();
  const { error } = await supabase.from("coach_hours").insert({
    club_id: ctx.clubId,
    member_id: parsed.data.memberId,
    worked_on: parsed.data.workedOn,
    minutes: parsed.data.minutes,
    notes: parsed.data.notes ?? null,
    created_by: user.id,
  });
  if (error) return fail(error.code === "42501" ? "Solo puedes registrar tus propias horas." : friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Horas registradas.");
}

export async function editHours(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(hoursEditSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "coaches", permission: "coaches.manage" });
  if (!ctx) return fail("Solo quien gestiona al equipo técnico corrige horas.");
  const supabase = await createClient();
  const { error } = await supabase.from("coach_hours").update({ minutes: parsed.data.minutes }).eq("id", parsed.data.hoursId).eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Corregido.");
}

export async function deleteHours(formData: FormData): Promise<void> {
  const parsed = parseForm(hoursRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "coaches", permission: "coaches.manage" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("coach_hours").delete().eq("id", parsed.data.hoursId).eq("club_id", ctx.clubId);
  revalidatePath(`/club/${ctx.slug}`, "layout");
  updateTag(clubTag(ctx.clubId));
}

/**
 * Answers a "¿Vienes?" e-mail without signing in. The token is the only
 * credential: signed by us, bound to one person, player and session, and
 * valid until the session starts. The database re-checks everything.
 */
export async function answerByLink(_prev: ActionResult<"yes" | "no"> | null, formData: FormData): Promise<ActionResult<"yes" | "no">> {
  const link = readRsvpLink(formData.get("token"));
  const answer = formData.get("answer");
  if (!link) return fail("Este enlace ya no sirve: la convocatoria ha pasado o el enlace está incompleto.");
  if (answer !== "yes" && answer !== "no") return fail("Elige «Va» o «No va».");
  const { error } = await createAdminClient().rpc("rsvp_by_link", {
    p_session: link.s,
    p_player: link.p,
    p_user: link.u,
    p_response: answer,
  });
  if (error) {
    if (error.code === "22023") return fail("La convocatoria de este entrenamiento ya está cerrada. Si hay un cambio, avisa al entrenador.");
    if (error.code === "42501") return fail("Este enlace ya no es válido para ti. Entra en la app del club para responder.");
    return fail("No hemos podido guardar la respuesta. Vuelve a intentarlo en un momento.");
  }
  return ok(answer === "yes" ? "¡Apuntado! El entrenador ya sabe que va." : "Anotado. El entrenador ya sabe que no va.", answer);
}

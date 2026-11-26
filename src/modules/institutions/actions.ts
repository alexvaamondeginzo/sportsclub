"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { institutionInvitationUrl, isInvitationToken } from "@/core/auth/invitations";
import { isPlatformAdmin, requireUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { emailInstitutionInvitation } from "@/core/email/notify";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { getInstitutionContext, getSchoolContext, type InstitutionContext } from "./access";
import { zonedInstant } from "./time";
import {
  competitionIdSchema,
  competitionSchema,
  createInstitutionSchema,
  editionSchema,
  editionStatusSchema,
  enterTeamSchema,
  facilityIdSchema,
  facilitySchema,
  invitationIdSchema,
  inviteSchema,
  linkSchema,
  matchIdSchema,
  matchSchema,
  memberIdSchema,
  resultSchema,
  schoolIdSchema,
  schoolInviteSchema,
  schoolMemberIdSchema,
  schoolSchema,
  slotIdSchema,
  slotSchema,
  spaceIdSchema,
  spaceSchema,
  teamStatusSchema,
  withdrawTeamSchema,
} from "./schemas";

const NOT_ALLOWED = "No tienes permiso para hacer esto.";
const base = (slug: string) => `/institucion/${slug}`;

type PgError = { code?: string; message?: string } | null;

/** The database's reasons, in plain Spanish. */
function reason(error: PgError, fallback?: string): string {
  const m = error?.message ?? "";
  if (error?.code === "23P01" || m.includes("overlapping slot")) return "Ese espacio ya está asignado en ese horario. Elige otra franja o otro espacio.";
  if (m.includes("outside opening hours")) return "La franja queda fuera del horario de apertura de la instalación.";
  if (m.includes("club is not linked")) return "Ese club no está vinculado a la institución.";
  if (m.includes("registration is closed")) return "La inscripción de esta edición está cerrada.";
  if (m.includes("only the institution accepts")) return "Solo la institución acepta o rechaza equipos.";
  if (m.includes("team was withdrawn")) return "El equipo está retirado.";
  if (m.includes("both teams must be accepted")) return "Los dos equipos tienen que estar aceptados en esta competición.";
  if (m.includes("at least one admin")) return "La institución necesita al menos una persona administradora.";
  if (m.includes("different email")) return "Esta invitación es para otro correo. Entra con la cuenta a la que se envió.";
  if (m.includes("confirm your email")) return "Confirma tu correo antes de aceptar la invitación.";
  if (m.includes("invalid or expired")) return "La invitación ya no es válida. Pide una nueva.";
  if (error?.code === "23505") return "Ya existe uno con ese nombre.";
  return friendlyDbError(error as Parameters<typeof friendlyDbError>[0], fallback);
}

async function institution(slug: string, admin = false): Promise<InstitutionContext | null> {
  const ctx = await getInstitutionContext(slug);
  if (!ctx || (admin && ctx.role !== "admin")) return null;
  return ctx;
}

// ------------------------------------------------------------------ platform

export async function createInstitution(
  _prev: ActionResult<{ inviteUrl: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string }>> {
  if (!(await isPlatformAdmin())) return fail(NOT_ALLOWED);
  const parsed = parseForm(createInstitutionSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_institution", {
    p_name: d.name,
    p_slug: d.slug,
    p_kind: d.kind,
    p_admin_email: d.adminEmail,
    p_subsidy_keyword: d.subsidyKeyword ?? undefined,
  });
  if (error || typeof data !== "string") return fail(error?.code === "23505" ? "Esa dirección ya la usa otra institución." : reason(error));
  revalidatePath("/platform");
  const url = institutionInvitationUrl(data);
  const mailed = await emailInstitutionInvitation({ email: d.adminEmail, placeName: d.name, roleLabel: "Administrador", url });
  return ok(mailed ? `Institución «${d.name}» creada. Invitación enviada a ${d.adminEmail}.` : `Institución «${d.name}» creada.`, { inviteUrl: url });
}

// ------------------------------------------------------------------ invitations

export async function acceptInstitutionInvitation(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireUser();
  const token = formData.get("token");
  if (!isInvitationToken(token)) return fail("La invitación no es válida.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_institution_invitation", { p_token: token });
  const res = data as { kind?: string; slug?: string; school_id?: string | null } | null;
  if (error || !res?.slug) return fail(reason(error, "No se ha podido aceptar la invitación."));
  redirect(res.kind === "school" && res.school_id ? `/centro/${res.school_id}` : `/institucion/${res.slug}`);
}

export async function inviteToInstitution(
  _prev: ActionResult<{ inviteUrl: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string }>> {
  const parsed = parseForm(inviteSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug, true);
  if (!ctx) return fail("Solo quien administra la institución invita a su equipo.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("institution_invite", { p_institution: ctx.id, p_email: parsed.data.email, p_role: parsed.data.role });
  if (error || typeof data !== "string") return fail(reason(error));
  const url = institutionInvitationUrl(data);
  const mailed = await emailInstitutionInvitation({
    email: parsed.data.email,
    placeName: ctx.name,
    roleLabel: parsed.data.role === "admin" ? "Administrador" : "Personal técnico",
    url,
  });
  revalidatePath(`${base(ctx.slug)}/equipo`);
  return ok(mailed ? `Invitación enviada a ${parsed.data.email}.` : "Invitación creada. Copia el enlace y envíaselo.", { inviteUrl: url });
}

export async function revokeInstitutionInvitation(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(invitationIdSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("institution_invitations")
    .update({ revoked_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", parsed.data.invitationId)
    .eq("institution_id", ctx.id)
    .is("accepted_at", null);
  if (error || !count) return fail(reason(error, "No se ha podido anular."));
  revalidatePath(base(ctx.slug), "layout");
  return ok("Invitación anulada.");
}

export async function removeInstitutionMember(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(memberIdSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug, true);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("institution_members")
    .delete({ count: "exact" })
    .eq("id", parsed.data.memberId)
    .eq("institution_id", ctx.id);
  if (error || !count) return fail(error ? reason(error) : "No puedes quitarte a ti misma o a ti mismo.");
  revalidatePath(`${base(ctx.slug)}/equipo`);
  return ok("Persona quitada del equipo.");
}

// ------------------------------------------------------------------ schools

export async function saveSchool(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(schoolSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await institution(d.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const row = { name: d.name, municipality: d.municipality ?? null, kind: d.kind, code: d.code ?? null };
  const { error } = d.schoolId
    ? await supabase.from("schools").update(row).eq("id", d.schoolId).eq("institution_id", ctx.id)
    : await supabase.from("schools").insert({ ...row, institution_id: ctx.id });
  if (error) return fail(reason(error));
  revalidatePath(`${base(ctx.slug)}/centros`);
  return ok(d.schoolId ? "Centro guardado." : "Centro añadido.");
}

export async function deleteSchool(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(schoolIdSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("schools").delete().eq("id", parsed.data.schoolId).eq("institution_id", ctx.id);
  if (error) return fail(reason(error));
  revalidatePath(`${base(ctx.slug)}/centros`);
  return ok("Centro eliminado.");
}

export async function inviteSchoolContact(
  _prev: ActionResult<{ inviteUrl: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string }>> {
  const parsed = parseForm(schoolInviteSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { data: school } = await supabase.from("schools").select("name").eq("id", parsed.data.schoolId).eq("institution_id", ctx.id).maybeSingle();
  if (!school) return fail("No encontramos ese centro.");
  const { data, error } = await supabase.rpc("institution_invite", {
    p_institution: ctx.id,
    p_email: parsed.data.email,
    p_role: "school",
    p_school: parsed.data.schoolId,
  });
  if (error || typeof data !== "string") return fail(reason(error));
  const url = institutionInvitationUrl(data);
  const mailed = await emailInstitutionInvitation({
    email: parsed.data.email,
    placeName: `${school.name} · ${ctx.name}`,
    roleLabel: "Cuenta del centro para los Juegos Escolares",
    url,
  });
  revalidatePath(`${base(ctx.slug)}/centros`);
  return ok(mailed ? `Invitación enviada a ${parsed.data.email}.` : "Invitación creada. Copia el enlace y envíaselo.", { inviteUrl: url });
}

export async function removeSchoolMember(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(schoolMemberIdSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error, count } = await supabase.from("school_members").delete({ count: "exact" }).eq("id", parsed.data.memberId).eq("institution_id", ctx.id);
  if (error || !count) return fail(reason(error, "No se ha podido quitar."));
  revalidatePath(`${base(ctx.slug)}/centros`);
  return ok("Acceso del centro quitado.");
}

// ------------------------------------------------------------------ facilities

export async function saveFacility(_prev: ActionResult<{ id: string }> | null, formData: FormData): Promise<ActionResult<{ id: string }>> {
  const parsed = parseForm(facilitySchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await institution(d.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const row = { name: d.name, address: d.address ?? null, municipality: d.municipality ?? null, opens_at: d.opensAt, closes_at: d.closesAt };
  const res = d.facilityId
    ? await supabase.from("facilities").update(row).eq("id", d.facilityId).eq("institution_id", ctx.id).select("id").single()
    : await supabase.from("facilities").insert({ ...row, institution_id: ctx.id }).select("id").single();
  if (res.error || !res.data) return fail(reason(res.error));
  revalidatePath(`${base(ctx.slug)}/instalaciones`, "layout");
  return ok(d.facilityId ? "Instalación guardada." : "Instalación añadida.", { id: res.data.id });
}

export async function deleteFacility(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(facilityIdSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("facilities").delete().eq("id", parsed.data.facilityId).eq("institution_id", ctx.id);
  if (error) return fail(reason(error));
  revalidatePath(`${base(ctx.slug)}/instalaciones`, "layout");
  redirect(`${base(ctx.slug)}/instalaciones`);
}

export async function addSpace(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(spaceSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { count } = await supabase.from("facility_spaces").select("id", { count: "exact", head: true }).eq("facility_id", parsed.data.facilityId);
  const { error } = await supabase
    .from("facility_spaces")
    .insert({ facility_id: parsed.data.facilityId, institution_id: ctx.id, name: parsed.data.name, sort: (count ?? 0) + 1 });
  if (error) return fail(reason(error));
  revalidatePath(`${base(ctx.slug)}/instalaciones/${parsed.data.facilityId}`);
  return ok("Espacio añadido.");
}

export async function deleteSpace(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(spaceIdSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("facility_spaces").delete().eq("id", parsed.data.spaceId).eq("institution_id", ctx.id);
  if (error) return fail(reason(error));
  revalidatePath(`${base(ctx.slug)}/instalaciones/${parsed.data.facilityId}`);
  return ok("Espacio eliminado, con sus franjas.");
}

export async function addSlot(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(slotSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await institution(d.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const club = d.assignee === "otro" ? null : d.assignee;
  if (club && !/^[0-9a-f-]{36}$/.test(club)) return fail("Elige un club.", { assignee: ["Elige un club."] });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("facility_slots").insert({
    institution_id: ctx.id,
    space_id: d.spaceId,
    assigned_club: club,
    label: club ? null : (d.label ?? null),
    weekday: d.weekday,
    starts_at: d.startsAt,
    ends_at: d.endsAt,
    valid_from: d.validFrom,
    valid_to: d.validTo ?? null,
    notes: d.notes ?? null,
    created_by: user?.id ?? null,
  });
  if (error) return fail(reason(error));
  revalidatePath(`${base(ctx.slug)}/instalaciones/${d.facilityId}`);
  revalidatePath("/club", "layout");
  return ok("Franja asignada.");
}

export async function deleteSlot(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(slotIdSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("facility_slots").delete().eq("id", parsed.data.slotId).eq("institution_id", ctx.id);
  if (error) return fail(reason(error));
  revalidatePath(`${base(ctx.slug)}/instalaciones/${parsed.data.facilityId}`);
  revalidatePath("/club", "layout");
  return ok("Franja quitada.");
}

// ------------------------------------------------------------------ school games (institution)

const editionPath = (slug: string, editionId: string) => `${base(slug)}/escolares/${editionId}`;

export async function saveEdition(_prev: ActionResult<{ id: string }> | null, formData: FormData): Promise<ActionResult<{ id: string }>> {
  const parsed = parseForm(editionSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await institution(d.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const row = { name: d.name, starts_on: d.startsOn, ends_on: d.endsOn, registration_closes_on: d.registrationClosesOn, notes: d.notes ?? null };
  const res = d.editionId
    ? await supabase.from("school_editions").update(row).eq("id", d.editionId).eq("institution_id", ctx.id).select("id").single()
    : await supabase.from("school_editions").insert({ ...row, institution_id: ctx.id }).select("id").single();
  if (res.error || !res.data) return fail(reason(res.error));
  revalidatePath(`${base(ctx.slug)}/escolares`, "layout");
  return ok(d.editionId ? "Edición guardada." : "Edición creada. Añade sus competiciones y ábrela a inscripción.", { id: res.data.id });
}

export async function setEditionStatus(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(editionStatusSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("school_editions").update({ status: parsed.data.status }).eq("id", parsed.data.editionId).eq("institution_id", ctx.id);
  if (error) return fail(reason(error));
  revalidatePath(`${base(ctx.slug)}/escolares`, "layout");
  revalidatePath("/centro", "layout");
  revalidatePath("/club", "layout");
  return ok("Estado cambiado.");
}

export async function addCompetition(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(competitionSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await institution(d.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase
    .from("school_competitions")
    .insert({ edition_id: d.editionId, institution_id: ctx.id, sport: d.sport, category: d.category, gender: d.gender });
  if (error) return fail(error.code === "23505" ? "Esa competición ya existe en la edición." : reason(error));
  revalidatePath(editionPath(ctx.slug, d.editionId));
  return ok("Competición añadida.");
}

export async function deleteCompetition(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(competitionIdSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("school_competitions").delete().eq("id", parsed.data.competitionId).eq("institution_id", ctx.id);
  if (error) return fail(reason(error));
  revalidatePath(editionPath(ctx.slug, parsed.data.editionId));
  redirect(editionPath(ctx.slug, parsed.data.editionId));
}

export async function setTeamStatus(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(teamStatusSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await institution(d.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("school_teams").update({ status: d.status }).eq("id", d.teamId).eq("institution_id", ctx.id);
  if (error) return fail(reason(error));
  revalidatePath(`${editionPath(ctx.slug, d.editionId)}/${d.competitionId}`);
  return ok("Equipo actualizado.");
}

export async function addMatch(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(matchSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await institution(d.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("school_matches").insert({
    competition_id: d.competitionId,
    institution_id: ctx.id,
    round: d.round,
    home_team: d.homeTeam,
    away_team: d.awayTeam,
    starts_at: d.date ? zonedInstant(d.date, d.time) : null,
    space_id: d.spaceId ?? null,
    place: d.spaceId ? null : (d.place ?? null),
  });
  if (error) return fail(reason(error));
  revalidatePath(`${editionPath(ctx.slug, d.editionId)}/${d.competitionId}`);
  return ok("Partido añadido al calendario.");
}

export async function saveResult(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(resultSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await institution(d.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase
    .from("school_matches")
    .update({ home_score: d.homeScore, away_score: d.awayScore, status: "played" })
    .eq("id", d.matchId)
    .eq("institution_id", ctx.id);
  if (error) return fail(reason(error));
  revalidatePath(`${editionPath(ctx.slug, d.editionId)}/${d.competitionId}`);
  return ok("Resultado guardado.");
}

export async function deleteMatch(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(matchIdSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await institution(parsed.data.slug);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase.from("school_matches").delete().eq("id", parsed.data.matchId).eq("institution_id", ctx.id);
  if (error) return fail(reason(error));
  revalidatePath(`${editionPath(ctx.slug, parsed.data.editionId)}/${parsed.data.competitionId}`);
  return ok("Partido quitado.");
}

// ------------------------------------------------------------------ school games (schools and clubs)

type Entrant = { schoolId: string | null; clubId: string | null; path: string };

async function resolveEntrant(entrant: string): Promise<Entrant | null> {
  if (entrant.startsWith("school:")) {
    const ctx = await getSchoolContext(entrant.slice(7));
    return ctx ? { schoolId: ctx.schoolId, clubId: null, path: `/centro/${ctx.schoolId}` } : null;
  }
  const ctx = await authorizeClubAction(entrant.slice(5), { permission: "club.manage" });
  return ctx ? { schoolId: null, clubId: ctx.clubId, path: `/club/${ctx.slug}/escolares` } : null;
}

export async function enterTeam(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(enterTeamSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const who = await resolveEntrant(d.entrant);
  if (!who) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { data: comp } = await supabase.from("school_competitions").select("institution_id").eq("id", d.competitionId).maybeSingle();
  if (!comp) return fail("Esa competición no está disponible.");
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("school_teams").insert({
    competition_id: d.competitionId,
    institution_id: comp.institution_id,
    school_id: who.schoolId,
    entrant_club: who.clubId,
    name: d.name,
    female_count: d.femaleCount,
    male_count: d.maleCount,
    created_by: user?.id ?? null,
  });
  if (error) return fail(error.code === "23505" ? "Ya hay un equipo con ese nombre en esta competición." : reason(error));
  revalidatePath(who.path, "layout");
  return ok("Equipo inscrito. La institución lo revisará y lo aceptará.");
}

export async function withdrawTeam(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(withdrawTeamSchema, formData);
  if (parsed.error) return parsed.error;
  const who = await resolveEntrant(parsed.data.entrant);
  if (!who) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  let q = supabase.from("school_teams").update({ status: "withdrawn" }, { count: "exact" }).eq("id", parsed.data.teamId);
  q = who.schoolId ? q.eq("school_id", who.schoolId) : q.eq("entrant_club", who.clubId as string);
  const { error, count } = await q;
  if (error || !count) return fail(reason(error, "No se ha podido retirar."));
  revalidatePath(who.path, "layout");
  return ok("Equipo retirado.");
}

// ------------------------------------------------------------------ club ↔ institution

export async function linkInstitution(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(linkSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return fail("Solo la directiva vincula el club.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("club_institution_links")
    .insert({ club_id: ctx.clubId, institution_id: parsed.data.institutionId, linked_by: user?.id ?? null });
  if (error) return fail(error.code === "23505" ? "El club ya está vinculado a esa institución." : reason(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  return ok("Club vinculado. La institución ya ve vuestras cifras (sin nombres) y puede asignaros horarios.");
}

export async function unlinkInstitution(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(linkSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "club.manage" });
  if (!ctx) return fail("Solo la directiva desvincula el club.");
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("club_institution_links")
    .delete({ count: "exact" })
    .eq("club_id", ctx.clubId)
    .eq("institution_id", parsed.data.institutionId);
  if (error || !count) return fail(reason(error, "No se ha podido desvincular."));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  return ok("Club desvinculado. La institución deja de ver vuestras cifras y se liberan vuestros horarios en sus instalaciones.");
}

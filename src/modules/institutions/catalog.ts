import { SPORT_TERMS, isSport } from "@/core/sports";

export const INSTITUTION_KINDS = ["island_council", "municipality", "sports_body", "other"] as const;
export type InstitutionKind = (typeof INSTITUTION_KINDS)[number];
export const INSTITUTION_KIND_LABELS: Record<InstitutionKind, string> = {
  island_council: "Cabildo",
  municipality: "Ayuntamiento",
  sports_body: "Federación u organismo deportivo",
  other: "Otra institución",
};

export const SCHOOL_KINDS = ["public", "charter", "private"] as const;
export type SchoolKind = (typeof SCHOOL_KINDS)[number];
export const SCHOOL_KIND_LABELS: Record<SchoolKind, string> = { public: "Público", charter: "Concertado", private: "Privado" };

/** School games age groups (birth years change every season; the edition says which). */
export const SCHOOL_CATEGORIES = ["prebenjamin", "benjamin", "alevin", "infantil", "cadete", "juvenil"] as const;
export type SchoolCategory = (typeof SCHOOL_CATEGORIES)[number];
export const SCHOOL_CATEGORY_LABELS: Record<SchoolCategory, string> = {
  prebenjamin: "Prebenjamín",
  benjamin: "Benjamín",
  alevin: "Alevín",
  infantil: "Infantil",
  cadete: "Cadete",
  juvenil: "Juvenil",
};

export const GENDERS = ["mixed", "female", "male"] as const;
export type Gender = (typeof GENDERS)[number];
export const GENDER_LABELS: Record<Gender, string> = { mixed: "Mixto", female: "Femenino", male: "Masculino" };

export const EDITION_STATUSES = ["draft", "open", "running", "finished"] as const;
export type EditionStatus = (typeof EDITION_STATUSES)[number];
export const EDITION_STATUS_LABELS: Record<EditionStatus, string> = {
  draft: "En preparación",
  open: "Inscripción abierta",
  running: "En juego",
  finished: "Terminada",
};
export const EDITION_STATUS_HINTS: Record<EditionStatus, string> = {
  draft: "Solo la ve vuestro equipo.",
  open: "Los centros y clubes vinculados la ven e inscriben equipos hasta la fecha límite.",
  running: "Inscripción cerrada: calendario y resultados.",
  finished: "Queda como histórico.",
};

export const TEAM_STATUSES = ["pending", "accepted", "rejected", "withdrawn"] as const;
export type TeamStatus = (typeof TEAM_STATUSES)[number];
export const TEAM_STATUS_LABELS: Record<TeamStatus, string> = {
  pending: "Pendiente de aceptar",
  accepted: "Aceptado",
  rejected: "No aceptado",
  withdrawn: "Retirado",
};

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export const WEEKDAY_LABELS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;
export const WEEKDAY_SHORT = ["", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const;

export const LANZAROTE_MUNICIPALITIES = ["Arrecife", "Haría", "San Bartolomé", "Teguise", "Tías", "Tinajo", "Yaiza"] as const;

export function sportLabel(sport: string | null | undefined): string {
  return sport && isSport(sport) ? SPORT_TERMS[sport].label : "Otro deporte";
}

export function competitionName(c: { sport: string; category: string; gender: string }): string {
  const cat = (SCHOOL_CATEGORY_LABELS as Record<string, string>)[c.category] ?? c.category;
  const gen = (GENDER_LABELS as Record<string, string>)[c.gender] ?? c.gender;
  return `${sportLabel(c.sport)} · ${cat} ${gen.toLowerCase()}`;
}

/** «17:00» from a Postgres time («17:00:00»). */
export const hhmm = (t: string) => t.slice(0, 5);

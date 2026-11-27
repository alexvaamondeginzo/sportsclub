/** Labels and the texts families accept. Mirrors the enums in migration 0500/1300. */

export const PLAYER_STATUSES = ["active", "trial", "inactive", "left"] as const;
export type PlayerStatus = (typeof PLAYER_STATUSES)[number];
export const PLAYER_STATUS_LABELS: Record<PlayerStatus, string> = {
  active: "Activo",
  trial: "A prueba",
  inactive: "Inactivo",
  left: "Baja",
};

export const RELATIONSHIPS = ["mother", "father", "legal_guardian", "other"] as const;
export type Relationship = (typeof RELATIONSHIPS)[number];
export const RELATIONSHIP_LABELS: Record<Relationship, string> = {
  mother: "Madre",
  father: "Padre",
  legal_guardian: "Tutor legal",
  other: "Otro",
};

export const SEXES = ["female", "male", "other"] as const;
export type Sex = (typeof SEXES)[number];
export const SEX_LABELS: Record<Sex, string> = { female: "Femenino", male: "Masculino", other: "Otro" };

/** Suggested in the municipality field (any other can be typed). */
export const LANZAROTE_MUNICIPALITIES = ["Arrecife", "Haría", "San Bartolomé", "Teguise", "Tías", "Tinajo", "Yaiza"] as const;

export const CONSENT_KINDS = ["data_processing", "image_rights", "communications", "travel", "health", "stickers"] as const;
export type ConsentKind = (typeof CONSENT_KINDS)[number];

/**
 * Version stored with every consent. Change it whenever a text changes:
 * existing consents keep the version that was accepted.
 * These are working texts for the MVP and must be reviewed by the
 * club's legal adviser before a real club uses them (see docs/SECURITY.md).
 */
export const CONSENT_VERSION = "2026-11-v1";

export const CONSENTS: Record<ConsentKind, { title: string; summary: string; text: string; required: boolean }> = {
  data_processing: {
    title: "Tratamiento de datos",
    summary: "Necesario para gestionar la ficha deportiva, los entrenamientos y las cuotas.",
    text:
      "Autorizo al club a tratar los datos de la ficha del jugador (nombre, fecha de nacimiento, contacto, categoría, grupos, asistencia y cuotas) " +
      "con la única finalidad de gestionar su actividad deportiva. Los datos no se ceden a terceros salvo obligación legal y se conservan " +
      "mientras el jugador pertenezca al club y durante los plazos legales posteriores. Puedo ejercer los derechos de acceso, rectificación, " +
      "supresión, oposición, limitación y portabilidad dirigiéndome al club.",
    required: true,
  },
  image_rights: {
    title: "Derechos de imagen",
    summary: "Fotos y vídeos del jugador en la web y las redes sociales del club.",
    text:
      "Autorizo al club a captar y publicar imágenes y vídeos del jugador tomados durante entrenamientos, partidos y eventos del club, " +
      "en su web, redes sociales y materiales informativos, sin fines comerciales. Puedo retirar esta autorización en cualquier momento.",
    required: false,
  },
  communications: {
    title: "Comunicaciones",
    summary: "Avisos del club por correo electrónico y notificaciones.",
    text:
      "Acepto recibir avisos del club sobre entrenamientos, convocatorias, cuotas y actividades por correo electrónico y notificaciones de la aplicación. " +
      "Puedo darme de baja en cualquier momento.",
    required: false,
  },
  travel: {
    title: "Viajes y desplazamientos",
    summary: "Ir con el club a partidos, competiciones y concentraciones fuera de su instalación.",
    text:
      "Autorizo al jugador a desplazarse con el club, acompañado por sus entrenadores o responsables, a partidos, competiciones, " +
      "concentraciones y actividades fuera de la instalación habitual durante la temporada, en el medio de transporte que el club organice. " +
      "El club avisará con antelación de cada salida. Puedo retirar esta autorización en cualquier momento.",
    required: false,
  },
  health: {
    title: "Datos de salud",
    summary: "Alergias, enfermedades y medicación, para atenderle bien en el club.",
    text:
      "Autorizo al club a guardar los datos de salud que facilite (alergias, enfermedades, medicación y observaciones) con la única " +
      "finalidad de atender al jugador durante la actividad deportiva. Solo los ven la directiva, sus entrenadores y su familia. " +
      "Si retiro esta autorización, esos datos se borran; el contacto de emergencia se mantiene.",
    required: false,
  },
  stickers: {
    title: "Cromos de MAGMA",
    summary: "Salir con foto y nombre en el álbum de cromos que ven los jugadores de otros clubes.",
    text:
      "Autorizo a que el jugador aparezca con su foto y su nombre (nombre e inicial del apellido) en los cromos digitales de MAGMA, " +
      "que pueden ver los jugadores del Fantasy de otros clubes dentro de la aplicación. Sin esta autorización, su cromo solo muestra su alias " +
      "del Fantasy y ninguna foto. Puedo retirar esta autorización en cualquier momento.",
    required: false,
  },
};

/** Age in whole years on a given day (birth dates are calendar dates). */
export function ageOn(birthDate: string, on: Date = new Date()): number {
  const [y, m, d] = birthDate.split("-").map(Number);
  let age = on.getFullYear() - y;
  const before = on.getMonth() + 1 < m || (on.getMonth() + 1 === m && on.getDate() < d);
  if (before) age -= 1;
  return age;
}

export type CategoryLike = { id: string; name: string; min_age: number | null; max_age: number | null; active: boolean };

/** Categories whose age range includes the player's age. */
export function suggestedCategories(birthDate: string | null, categories: ReadonlyArray<CategoryLike>, on?: Date): CategoryLike[] {
  if (!birthDate) return [];
  const age = ageOn(birthDate, on);
  return categories.filter(
    (c) => c.active && (c.min_age !== null || c.max_age !== null) && (c.min_age ?? 0) <= age && age <= (c.max_age ?? 120),
  );
}

/** Under 14, consents must come from a guardian (LOPDGDD art. 7). */
export const CONSENT_AGE = 14;

import type { Permission } from "@/core/auth/roles";

/**
 * How permissions are presented to club admins: grouped by area, in
 * plain words. Mirrors public.permissions; a unit test checks that every
 * permission appears exactly once.
 */
export const PERMISSION_GROUPS: ReadonlyArray<{
  id: string;
  label: string;
  items: ReadonlyArray<{ key: Permission; label: string }>;
}> = [
  {
    id: "players",
    label: "Jugadores",
    items: [
      { key: "players.read.all", label: "Ver todos los jugadores del club" },
      { key: "players.read.assigned", label: "Ver los jugadores de sus grupos" },
      { key: "players.write", label: "Dar de alta, editar y dar de baja jugadores y tutores" },
    ],
  },
  {
    id: "groups",
    label: "Equipo técnico y grupos",
    items: [
      { key: "coaches.manage", label: "Gestionar entrenadores y sus horas" },
      { key: "groups.manage", label: "Crear grupos y asignar jugadores y entrenadores" },
      { key: "groups.roster.assigned", label: "Cambiar la lista de jugadores de sus grupos" },
    ],
  },
  {
    id: "training",
    label: "Entrenamientos y asistencia",
    items: [
      { key: "training.manage.all", label: "Gestionar horarios y sesiones de todos los grupos" },
      { key: "training.manage.assigned", label: "Gestionar horarios y sesiones de sus grupos" },
      { key: "attendance.record.all", label: "Pasar lista en cualquier sesión" },
      { key: "attendance.record.assigned", label: "Pasar lista en las sesiones de sus grupos" },
    ],
  },
  {
    id: "treasury",
    label: "Pagos",
    items: [
      { key: "treasury.read.all", label: "Ver recibos y pagos de todos" },
      { key: "treasury.write", label: "Gestionar cuotas, recibos y pagos" },
    ],
  },
  {
    id: "comms",
    label: "Avisos",
    items: [
      { key: "comms.send.all", label: "Enviar avisos a todo el club" },
      { key: "comms.send.assigned", label: "Enviar avisos a sus grupos" },
    ],
  },
  {
    id: "bookings",
    label: "Reservas de pistas",
    items: [{ key: "bookings.manage", label: "Gestionar reservas: normas, bloqueos y reservas de otros" }],
  },
  {
    id: "tournaments",
    label: "Torneos",
    items: [
      { key: "tournaments.manage", label: "Crear torneos, inscribir, sortear y cerrar" },
      { key: "tournaments.results", label: "Apuntar resultados de los partidos" },
    ],
  },
  {
    id: "competitions",
    label: "Competición",
    items: [{ key: "competitions.manage", label: "Crear partidos y competiciones, convocar y apuntar resultados y marcas" }],
  },
  {
    id: "photos",
    label: "Fotos y vídeos",
    items: [{ key: "photos.manage", label: "Crear álbumes, subir fotos y vídeos y etiquetar jugadores (los entrenadores, de sus grupos)" }],
  },
  {
    id: "admin",
    label: "Administración (solo administradores)",
    items: [
      { key: "club.manage", label: "Cambiar los ajustes y la marca del club" },
      { key: "members.manage", label: "Invitar, cambiar roles, suspender y quitar miembros" },
      { key: "audit.read", label: "Ver el registro de actividad" },
    ],
  },
];

export const PERMISSION_LABELS = Object.fromEntries(
  PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => [i.key, i.label])),
) as Record<Permission, string>;

/** Still in the database but no longer used by any screen (the clubs' public website was removed). */
export const RETIRED_PERMISSIONS = ["site.manage"] as const satisfies readonly Permission[];

/** Permissions only admins hold (mirrors permissions.assignable = false). */
export const ADMIN_ONLY_PERMISSIONS = ["club.manage", "members.manage", "audit.read"] as const satisfies readonly Permission[];

export const FORMATS = ["knockout", "league", "groups_knockout", "americano"] as const;
export type Format = (typeof FORMATS)[number];
export const FORMAT_LABELS: Record<Format, string> = {
  knockout: "Eliminatoria (cuadro)",
  league: "Liguilla (todos contra todos)",
  groups_knockout: "Grupos + eliminatoria",
  americano: "Americano (pádel)",
};
export const FORMAT_HINTS: Record<Format, string> = {
  knockout: "Cuadro con cabezas de serie; el ganador de cada partido pasa de ronda.",
  league: "Todos juegan contra todos; gana quien más puntos suma.",
  groups_knockout: "Primero grupos todos contra todos; los mejores de cada grupo pasan a un cuadro.",
  americano: "Jugadores sueltos que cambian de pareja cada ronda; cuenta los juegos de cada uno. Múltiplo de 4 jugadores.",
};

export const PLAY_LABELS = { singles: "Individual", doubles: "Parejas" } as const;

export const STATUSES = ["draft", "registration", "in_progress", "finished", "cancelled"] as const;
export type TournamentStatus = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<TournamentStatus, string> = {
  draft: "Borrador",
  registration: "Inscripciones abiertas",
  in_progress: "En juego",
  finished: "Terminado",
  cancelled: "Cancelado",
};

/** Who an announcement can go to; shared by the compose form (client) and the actions. */
export const AUDIENCE_ROLES = ["guardian", "player", "coach", "assistant", "admin"] as const;
export const AUDIENCE_ROLE_LABELS: Record<(typeof AUDIENCE_ROLES)[number], string> = {
  guardian: "Familias",
  player: "Jugadores con cuenta",
  coach: "Entrenadores",
  assistant: "Ayudantes",
  admin: "Administración",
};

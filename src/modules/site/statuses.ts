/** Trial request states, shared by the panel (client) and the actions; no validation library here. */
export const TRIAL_STATUSES = ["new", "contacted", "trial_scheduled", "joined", "waitlist", "declined"] as const;
export const TRIAL_STATUS_LABELS: Record<(typeof TRIAL_STATUSES)[number], string> = {
  new: "Nueva",
  contacted: "Contactada",
  trial_scheduled: "Prueba fijada",
  joined: "Se ha apuntado",
  waitlist: "Lista de espera",
  declined: "Descartada",
};

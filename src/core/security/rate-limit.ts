import "server-only";
import { createClient } from "@/core/db/server";

/** Limits per person (window in seconds). Generous for real use, tight for scripts. */
export const LIMITS = {
  invite: { max: 40, window: 3600 },
  announce: { max: 30, window: 3600 },
  book: { max: 30, window: 3600 },
  enterTournament: { max: 30, window: 3600 },
  importPlayers: { max: 10, window: 3600 },
  export: { max: 30, window: 3600 },
  exportMyData: { max: 5, window: 3600 },
  deleteAccount: { max: 5, window: 3600 },
  passwordCheck: { max: 10, window: 900 },
  // Session changes and call-ups that notify phones (the change itself is never blocked).
  pushChange: { max: 20, window: 3600 },
  // Photos for the team albums (one call per photo).
  uploadPhoto: { max: 600, window: 3600 },
} as const;

export type LimitedAction = keyof typeof LIMITS;

export const TOO_MANY = "Has hecho esto demasiadas veces seguidas. Espera un rato y vuelve a intentarlo.";

/**
 * Counts one attempt and says whether it is allowed. Counters live in the
 * database (private schema), per person and action. If the check itself
 * fails, the action is allowed: an outage of the limiter must not lock
 * clubs out; the error is logged.
 */
export async function allowAction(action: LimitedAction): Promise<boolean> {
  const { max, window } = LIMITS[action];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rate_limit", { p_action: action.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), p_max: max, p_window: window });
  if (error) {
    console.error("[rate-limit]", action, error.code);
    return true;
  }
  return data === true;
}

import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { checkBotId } from "botid/server";
import { createAdminClient } from "@/core/db/admin";
import { serverEnv } from "@/core/env.server";

/**
 * Protection for the public forms (no account yet): an invisible bot check
 * (Vercel BotID) and a limit of attempts per visitor. The visitor is a keyed
 * hash of the IP address: enough to count, never the address itself.
 */

const LIMITS = {
  login: { max: 10, window: 900 }, // failed passwords only
  signup: { max: 5, window: 3600 },
  password_reset: { max: 5, window: 3600 },
  registration: { max: 10, window: 3600 },
  vip: { max: 5, window: 3600 },
} as const;
export type PublicAction = keyof typeof LIMITS;

export const TOO_MANY_ATTEMPTS = "Demasiados intentos seguidos. Espera unos minutos y vuelve a probar.";
export const LOOKS_LIKE_A_BOT = "No hemos podido comprobar que no eres un robot. Recarga la página y vuelve a intentarlo.";

async function visitor(action: PublicAction): Promise<string> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
  return `${action}:${createHmac("sha256", serverEnv().SUPABASE_SECRET_KEY).update(`anon:${action}:${ip}`).digest("hex")}`;
}

/**
 * False when the visitor has gone over the limit. Counts this attempt unless
 * `count` is false (only looking: sign-in counts only failed passwords).
 * If the check itself fails, it lets the attempt through.
 */
export async function withinPublicLimit(action: PublicAction, count = true): Promise<boolean> {
  const { max, window } = LIMITS[action];
  const { data, error } = await createAdminClient().rpc("anon_rate_limit", { p_bucket: await visitor(action), p_max: max, p_window: window, p_count: count });
  if (error) {
    console.error("[anon-limit]", action, error.code);
    return true;
  }
  return data === true;
}

/**
 * True when Vercel BotID says the request comes from a bot. BotID only works
 * on Vercel; anywhere else (local, tests) it does not block anyone.
 */
export async function isBot(): Promise<boolean> {
  if (!process.env.VERCEL) return false;
  try {
    const verdict = await checkBotId();
    return verdict.isBot && !verdict.isVerifiedBot;
  } catch (e) {
    console.error("[botid]", e instanceof Error ? e.message : "error");
    return false;
  }
}

/** Both checks, in order. Null when the attempt can go ahead, or the message to show. */
export async function guardPublicForm(action: PublicAction, count = true): Promise<string | null> {
  if (await isBot()) return LOOKS_LIKE_A_BOT;
  if (!(await withinPublicLimit(action, count))) return TOO_MANY_ATTEMPTS;
  return null;
}

import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/core/db/server";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  /** The app's tutorial opens by itself only until this is true. */
  tutorialSeen: boolean;
};

/**
 * The signed-in user for this request, verified with Supabase Auth
 * (getUser contacts the Auth server, so a forged cookie is rejected).
 * Cached per request: layout and page share one lookup.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const meta = (data.user.user_metadata ?? {}) as { full_name?: unknown; tutorial_seen?: unknown };
  return {
    id: data.user.id,
    email: data.user.email ?? "",
    fullName: typeof meta.full_name === "string" ? meta.full_name : "",
    tutorialSeen: meta.tutorial_seen === true,
  };
});

export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

export const isPlatformAdmin = cache(async (): Promise<boolean> => {
  const user = await getSessionUser();
  if (!user) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("am_platform_admin");
  return !error && data === true;
});

export type PlatformStatus = "none" | "needs_mfa" | "ok";

/**
 * Is this person on the platform team? 'needs_mfa' only comes from a database
 * without migration 20261212000100 (it still asked platform admins for the
 * 6-digit code); once applied the answer is 'none' or 'ok'.
 */
export const platformStatus = cache(async (): Promise<PlatformStatus> => {
  const user = await getSessionUser();
  if (!user) return "none";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("platform_admin_status");
  if (error || (data !== "ok" && data !== "needs_mfa")) return "none";
  return data;
});

/**
 * Platform console guard. Answers 404 to everyone else (does not reveal the
 * console exists).
 */
export async function requirePlatformAdmin(): Promise<SessionUser> {
  const user = await requireUser("/platform");
  const status = await platformStatus();
  if (status === "none") notFound();
  // Until migration 20261212000100 is applied the database still wants the code.
  if (status === "needs_mfa") redirect("/login/codigo?next=/platform");
  return user;
}

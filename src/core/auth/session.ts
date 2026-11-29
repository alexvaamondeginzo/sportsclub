import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/core/db/server";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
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
  const meta = (data.user.user_metadata ?? {}) as { full_name?: unknown };
  return {
    id: data.user.id,
    email: data.user.email ?? "",
    fullName: typeof meta.full_name === "string" ? meta.full_name : "",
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
 * Is this person on the platform team, and has this session passed the
 * second step? The database only grants platform powers to an aal2 session.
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
 * console exists); a platform admin without the second step is sent to set
 * it up or to type the code.
 */
export async function requirePlatformAdmin(): Promise<SessionUser> {
  const user = await requireUser("/platform");
  const status = await platformStatus();
  if (status === "none") notFound();
  if (status === "needs_mfa") redirect("/account/seguridad?next=/platform");
  return user;
}

import { createClient } from "@supabase/supabase-js";
import { PASSWORD, USERS } from "./fixtures";

/**
 * Creates the e2e accounts (already confirmed, as an admin would from
 * the Supabase dashboard) and makes one of them platform admin.
 * Runs only against the local stack started by `supabase start`.
 */
export default async function globalSetup() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("e2e: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required");
  if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
    throw new Error(`e2e: refusing to seed a non-local Supabase (${url})`);
  }

  const admin = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });

  for (const u of Object.values(USERS)) {
    const { error } = await admin.auth.admin.createUser({
      email: u.email,
      password: PASSWORD,
      email_confirm: true,
      // The tutorial would open over every story; its own test (phasetutorial) clears this mark.
      user_metadata: { full_name: u.name, tutorial_seen: true },
    });
    if (error && !/already/i.test(error.message)) throw error;
  }

  const { data: list, error: listError } = await admin.auth.admin.listUsers();
  if (listError) throw listError;
  const platform = list.users.find((u) => u.email === USERS.platform.email);
  if (!platform) throw new Error("e2e: platform user not found");

  const { error } = await admin.from("platform_admins").upsert({ user_id: platform.id });
  if (error) throw error;

  // No second step any more: clear any authenticator left by older runs.
  const { data: old } = await admin.auth.admin.mfa.listFactors({ userId: platform.id });
  for (const f of old?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ userId: platform.id, id: f.id });
}

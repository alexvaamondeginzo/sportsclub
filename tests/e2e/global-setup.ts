import { createClient } from "@supabase/supabase-js";
import { PASSWORD, USERS } from "./fixtures";
import { saveTotpSecret, totp } from "./totp";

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
      user_metadata: { full_name: u.name },
    });
    if (error && !/already/i.test(error.message)) throw error;
  }

  const { data: list, error: listError } = await admin.auth.admin.listUsers();
  if (listError) throw listError;
  const platform = list.users.find((u) => u.email === USERS.platform.email);
  if (!platform) throw new Error("e2e: platform user not found");

  const { error } = await admin.from("platform_admins").upsert({ user_id: platform.id });
  if (error) throw error;

  // The platform console requires the second step: give the account a fresh
  // authenticator secret, saved for the login helper to compute codes.
  const { data: old } = await admin.auth.admin.mfa.listFactors({ userId: platform.id });
  for (const f of old?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ userId: platform.id, id: f.id });
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!publishable) throw new Error("e2e: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required");
  const user = createClient(url, publishable, { auth: { autoRefreshToken: false, persistSession: false } });
  const { error: signInError } = await user.auth.signInWithPassword({ email: USERS.platform.email, password: PASSWORD });
  if (signInError) throw signInError;
  const { data: enrolled, error: enrollError } = await user.auth.mfa.enroll({ factorType: "totp", friendlyName: "e2e" });
  if (enrollError) throw enrollError;
  const { error: verifyError } = await user.auth.mfa.challengeAndVerify({ factorId: enrolled.id, code: totp(enrolled.totp.secret) });
  if (verifyError) throw verifyError;
  saveTotpSecret(enrolled.totp.secret);
}

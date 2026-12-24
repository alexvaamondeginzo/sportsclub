"use server";

import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";

/** Remembers, in the person's own account, that they have seen the tutorial: it does not open by itself again, on any device. */
export async function markTutorialSeen(): Promise<void> {
  const user = await getSessionUser();
  if (!user || user.tutorialSeen) return;
  const supabase = await createClient();
  await supabase.auth.updateUser({ data: { tutorial_seen: true } });
}

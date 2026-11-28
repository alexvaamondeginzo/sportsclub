"use server";

import { z } from "zod";
import { requireUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { isPushEndpoint } from "@/core/push/endpoint";

const subscriptionSchema = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});

/** Saves this device's push subscription for the signed-in person. */
export async function savePushSubscription(input: unknown, userAgent: string): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success || !isPushEndpoint(parsed.data.endpoint)) return fail("Este navegador no ha dado una suscripción válida.");
  const supabase = await createClient();
  // The same device may have been saved by another account before: replace it.
  await supabase.from("push_subscriptions").delete().eq("endpoint", parsed.data.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    user_id: user.id,
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
    user_agent: userAgent.slice(0, 300) || null,
  });
  if (error) return fail(error.code === "23505" ? "Este dispositivo ya recibe avisos de otra cuenta. Desactívalos allí primero." : "No se han podido activar los avisos.");
  return ok("Avisos activados en este dispositivo.");
}

export async function removePushSubscription(endpoint: string): Promise<ActionResult> {
  await requireUser();
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://")) return fail("Suscripción no válida.");
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return ok("Avisos desactivados en este dispositivo.");
}

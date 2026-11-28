import "server-only";
import webpush from "web-push";
import { createAdminClient } from "@/core/db/admin";
import { publicEnv } from "@/core/env";
import { serverEnv } from "@/core/env.server";
import { isPushEndpoint } from "./endpoint";
import type { PushMessage } from "./messages";

/** Whether this deployment can send notifications (both VAPID keys set). */
export function pushConfigured(): boolean {
  try {
    return Boolean(publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY && serverEnv().VAPID_PRIVATE_KEY);
  } catch {
    return false;
  }
}

/**
 * Sends one notification per person to each of their devices. Devices the
 * push service says are gone (404/410) are forgotten. Never throws.
 * Returns how many devices accepted it.
 */
export async function sendPush(userIds: readonly string[], message: PushMessage): Promise<number>;
export async function sendPush(items: readonly { userId: string; message: PushMessage }[]): Promise<number>;
export async function sendPush(
  a: readonly string[] | readonly { userId: string; message: PushMessage }[],
  b?: PushMessage,
): Promise<number> {
  try {
    if (!pushConfigured()) return 0;
    const items = (typeof a[0] === "string" ? (a as string[]).map((userId) => ({ userId, message: b as PushMessage })) : a) as {
      userId: string;
      message: PushMessage;
    }[];
    const ids = [...new Set(items.map((i) => i.userId))];
    if (ids.length === 0) return 0;
    const admin = createAdminClient();
    const { data: subs, error } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", ids);
    if (error || !subs?.length) return 0;

    const site = publicEnv().NEXT_PUBLIC_SITE_URL;
    const options = {
      vapidDetails: {
        subject: serverEnv().VAPID_SUBJECT ?? `mailto:${serverEnv().LEADS_EMAIL}`,
        publicKey: publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY as string,
        privateKey: serverEnv().VAPID_PRIVATE_KEY as string,
      },
      TTL: 60 * 60 * 24,
      urgency: "normal" as const,
      // A push service answers in milliseconds; never let one hang the rest.
      timeout: 10_000,
    };
    const byUser = new Map<string, PushMessage[]>();
    for (const i of items) byUser.set(i.userId, [...(byUser.get(i.userId) ?? []), i.message]);

    const gone: string[] = [];
    const used: string[] = [];
    let sent = 0;
    const jobs = subs.filter((s) => isPushEndpoint(s.endpoint)).flatMap((s) =>
      (byUser.get(s.user_id) ?? []).map((m) => async () => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ title: m.title, body: m.body, url: new URL(m.url, site).pathname, tag: m.tag }),
            options,
          );
          sent++;
          used.push(s.id);
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) gone.push(s.id);
          else console.error("push failed", { status: status ?? "unknown" });
        }
      }),
    );
    const capped = (job: () => Promise<void>) => Promise.race([job(), new Promise<void>((r) => setTimeout(r, 12_000))]);
    for (let i = 0; i < jobs.length; i += 20) await Promise.all(jobs.slice(i, i + 20).map(capped));
    if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
    if (used.length) await admin.from("push_subscriptions").update({ last_used_at: new Date().toISOString() }).in("id", [...new Set(used)]);
    return sent;
  } catch (err) {
    console.error("push send failed", { error: err instanceof Error ? err.name : "unknown" });
    return 0;
  }
}

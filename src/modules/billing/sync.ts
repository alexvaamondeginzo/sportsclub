import "server-only";
import type Stripe from "stripe";
import { createAdminClient } from "@/core/db/admin";
import { mapStripeStatus } from "./rules";

const iso = (unix: number | null | undefined) => (unix ? new Date(unix * 1000).toISOString() : null);
const id = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : (v?.id ?? null));

/**
 * Copies a Stripe subscription onto its club. The club comes from the
 * subscription's metadata (set at checkout) or from the stored id; anything
 * else is ignored. Paying turns a trial club into an active one.
 * Returns false only for a database error (so Stripe retries).
 */
export async function applySubscription(sub: Stripe.Subscription): Promise<boolean> {
  const admin = createAdminClient();
  let clubId = typeof sub.metadata?.club_id === "string" ? sub.metadata.club_id : null;
  if (!clubId) {
    const { data } = await admin.from("club_subscriptions").select("club_id").eq("stripe_subscription_id", sub.id).maybeSingle();
    clubId = data?.club_id ?? null;
  }
  if (!clubId || !/^[0-9a-f-]{36}$/i.test(clubId)) return true;

  const status = mapStripeStatus(sub.status);
  const item = sub.items?.data?.[0] as (Stripe.SubscriptionItem & { current_period_start?: number; current_period_end?: number }) | undefined;
  const legacy = sub as unknown as { current_period_start?: number; current_period_end?: number };
  const { error } = await admin
    .from("club_subscriptions")
    .update({
      stripe_customer_id: id(sub.customer as string | { id: string }),
      stripe_subscription_id: status === "canceled" ? null : sub.id,
      status,
      trial_ends_at: sub.trial_end ? iso(sub.trial_end) : undefined,
      current_period_start: iso(item?.current_period_start ?? legacy.current_period_start),
      current_period_end: iso(item?.current_period_end ?? legacy.current_period_end),
      cancel_at: iso(sub.cancel_at),
      canceled_at: iso(sub.canceled_at),
    })
    .eq("club_id", clubId)
    // Only clubs that pay MAGMA themselves: an institution's or invoiced club is never touched by Stripe.
    .eq("billing", "self");
  if (error) return false;
  if (status === "active") await admin.from("clubs").update({ status: "active" }).eq("id", clubId).eq("status", "trial");
  return true;
}

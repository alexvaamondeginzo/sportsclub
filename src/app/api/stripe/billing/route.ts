import type Stripe from "stripe";
import { serverEnv } from "@/core/env.server";
import { stripeClient } from "@/core/payments/stripe";
import { applySubscription } from "@/modules/billing/sync";

/**
 * Stripe → MAGMA, on MAGMA's own account: the subscriptions of the clubs
 * that signed up by themselves. Signature first; each event just copies
 * the subscription's current state, so repeats and disorder are harmless.
 */
export async function POST(request: Request) {
  const stripe = stripeClient();
  const secret = serverEnv().STRIPE_BILLING_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!stripe || !secret || !signature) return new Response("Not configured", { status: 400 });

  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  let sub: Stripe.Subscription | null = null;
  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      if (session.mode === "subscription" && session.subscription && session.metadata?.kind === "magma_subscription") {
        sub = await stripe.subscriptions.retrieve(typeof session.subscription === "string" ? session.subscription : session.subscription.id);
      }
    } else if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      // The current state, not the event's copy (events can arrive out of order).
      const s = event.data.object;
      sub = event.type === "customer.subscription.deleted" ? s : await stripe.subscriptions.retrieve(s.id);
    }
  } catch {
    return new Response("Retry later", { status: 500 });
  }
  if (sub && sub.metadata?.kind === "magma_subscription" && !(await applySubscription(sub))) return new Response("Retry later", { status: 500 });
  return Response.json({ received: true });
}

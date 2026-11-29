import { createAdminClient } from "@/core/db/admin";
import { serverEnv } from "@/core/env.server";
import { stripeClient } from "@/core/payments/stripe";
import { webhookAction, type CheckoutEvent } from "@/modules/payments/rules";

/**
 * Stripe → MAGMA: payments on the clubs' connected accounts. The signature
 * is checked before anything else; each paid session becomes one payment
 * of its charge, once, however many times Stripe repeats the event.
 */
export async function POST(request: Request) {
  const stripe = stripeClient();
  const secret = serverEnv().STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!stripe || !secret || !signature) return new Response("Not configured", { status: 400 });

  const body = await request.text();
  let event: CheckoutEvent;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret) as unknown as CheckoutEvent;
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  const action = webhookAction(event);
  const admin = createAdminClient();
  if (action.kind === "record") {
    const { data, error } = await admin.rpc("record_online_payment", {
      p_session: action.session,
      p_account: action.account,
      p_amount: action.amount,
      p_payment_intent: action.paymentIntent ?? "",
    });
    // A database error: Stripe will retry. Anything else is final.
    if (error) return new Response("Retry later", { status: 500 });
    return Response.json({ received: true, result: data });
  }
  if (action.kind === "close") {
    await admin.from("online_payments").update({ status: action.status }).eq("stripe_session_id", action.session).eq("status", "open");
  }
  return Response.json({ received: true });
}

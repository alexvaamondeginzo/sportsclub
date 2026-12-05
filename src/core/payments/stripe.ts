import "server-only";
import Stripe from "stripe";
import { serverEnv } from "@/core/env.server";

let client: Stripe | null | undefined;

/** The Stripe client of the MAGMA platform, or null while online payments are not set up. */
export function stripeClient(): Stripe | null {
  if (client !== undefined) return client;
  const key = serverEnv().STRIPE_SECRET_KEY;
  client = key ? new Stripe(key, { maxNetworkRetries: 2, timeout: 15_000, appInfo: { name: "MAGMA" } }) : null;
  return client;
}

export const onlinePaymentsConfigured = () => Boolean(serverEnv().STRIPE_SECRET_KEY && serverEnv().STRIPE_WEBHOOK_SECRET);

/** The clubs' own subscriptions to MAGMA (Stripe Billing on MAGMA's account): the key plus the second webhook. */
export const billingConfigured = () => Boolean(serverEnv().STRIPE_SECRET_KEY && serverEnv().STRIPE_BILLING_WEBHOOK_SECRET);

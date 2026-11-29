import "server-only";
import { createAdminClient } from "@/core/db/admin";
import { stripeClient } from "@/core/payments/stripe";
import { accountState, type AccountState } from "./rules";

/**
 * Asks Stripe whether the club's account can take card payments now and
 * saves the answer. Without Stripe set up, it keeps the last known state.
 */
export async function refreshAccountStatus(clubId: string): Promise<AccountState> {
  const admin = createAdminClient();
  const { data: row } = await admin.from("club_payment_accounts").select("stripe_account_id, card_payments").eq("club_id", clubId).maybeSingle();
  if (!row) return "not_connected";
  const stripe = stripeClient();
  if (!stripe) return accountState(row);
  try {
    const account = await stripe.v2.core.accounts.retrieve(row.stripe_account_id, { include: ["configuration.merchant"] });
    const status = account.configuration?.merchant?.capabilities?.card_payments?.status ?? "pending";
    await admin.from("club_payment_accounts").update({ card_payments: status, checked_at: new Date().toISOString() }).eq("club_id", clubId);
    return accountState({ card_payments: status });
  } catch {
    return accountState(row);
  }
}

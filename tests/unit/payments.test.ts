import { describe, expect, it } from "vitest";
import { accountState, canPayOnline, outstandingCents, webhookAction } from "@/modules/payments/rules";

describe("online payments", () => {
  it("pays what is still owed", () => {
    expect(outstandingCents(3500, [{ amount_cents: 1000 }])).toBe(2500);
    expect(outstandingCents(3500, [{ amount_cents: 4000 }])).toBe(0);
  });
  it("offers the button only for open charges above Stripe's minimum", () => {
    expect(canPayOnline({ status: "pending", amount_cents: 3500, paid_cents: 0 }, true)).toBe(true);
    expect(canPayOnline({ status: "partially_paid", amount_cents: 3500, paid_cents: 3470 }, true)).toBe(false);
    expect(canPayOnline({ status: "paid", amount_cents: 3500, paid_cents: 3500 }, true)).toBe(false);
    expect(canPayOnline({ status: "pending", amount_cents: 3500, paid_cents: 0 }, false)).toBe(false);
  });
  it("reads the account state", () => {
    expect(accountState(null)).toBe("not_connected");
    expect(accountState({ card_payments: "active" })).toBe("active");
    expect(accountState({ card_payments: "restricted" })).toBe("restricted");
    expect(accountState({ card_payments: "pending" })).toBe("pending");
  });
  it("records only paid sessions of a connected account", () => {
    const base = { id: "cs_test_1", payment_status: "paid", amount_total: 3500, payment_intent: "pi_1" };
    expect(webhookAction({ type: "checkout.session.completed", account: "acct_1", data: { object: base } })).toEqual({
      kind: "record",
      session: "cs_test_1",
      account: "acct_1",
      amount: 3500,
      paymentIntent: "pi_1",
    });
    // SEPA and other delayed methods: completed but not paid yet.
    expect(webhookAction({ type: "checkout.session.completed", account: "acct_1", data: { object: { ...base, payment_status: "unpaid" } } })).toEqual({ kind: "ignore" });
    expect(webhookAction({ type: "checkout.session.async_payment_succeeded", account: "acct_1", data: { object: base } }).kind).toBe("record");
    expect(webhookAction({ type: "checkout.session.async_payment_failed", account: "acct_1", data: { object: base } })).toEqual({ kind: "close", session: "cs_test_1", status: "failed" });
    expect(webhookAction({ type: "checkout.session.expired", account: "acct_1", data: { object: base } })).toEqual({ kind: "close", session: "cs_test_1", status: "expired" });
    // Events of the platform's own account are not club payments.
    expect(webhookAction({ type: "checkout.session.completed", account: null, data: { object: base } })).toEqual({ kind: "ignore" });
  });
});

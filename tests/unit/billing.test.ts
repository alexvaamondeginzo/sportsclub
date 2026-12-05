import { describe, expect, it } from "vitest";
import { billingNotice, checkoutTrialEnd, daysLeft, mapStripeStatus, slugify, type BillingState } from "@/modules/billing/rules";

const now = Date.parse("2026-12-05T12:00:00Z");
const state = (b: Partial<BillingState>): BillingState => ({ mode: "self", status: "trialing", trialEndsAt: null, periodEnd: null, hasCard: false, readOnly: false, ...b });

describe("club subscriptions", () => {
  it("folds Stripe's states into MAGMA's four", () => {
    expect(mapStripeStatus("trialing")).toBe("trialing");
    expect(mapStripeStatus("active")).toBe("active");
    expect(mapStripeStatus("unpaid")).toBe("past_due");
    expect(mapStripeStatus("incomplete")).toBe("past_due");
    expect(mapStripeStatus("incomplete_expired")).toBe("canceled");
    expect(mapStripeStatus("canceled")).toBe("canceled");
  });

  it("keeps the rest of the trial at checkout only when Stripe accepts it (over 48 h)", () => {
    expect(checkoutTrialEnd("2026-12-20T12:00:00Z", now)).toBe(Date.parse("2026-12-20T12:00:00Z") / 1000);
    expect(checkoutTrialEnd("2026-12-06T12:00:00Z", now)).toBeUndefined();
    expect(checkoutTrialEnd(null, now)).toBeUndefined();
  });

  it("counts the days left", () => {
    expect(daysLeft("2026-12-08T12:00:00Z", now)).toBe(3);
    expect(daysLeft("2026-12-01T12:00:00Z", now)).toBe(0);
  });

  it("tells the admin only what matters", () => {
    expect(billingNotice(state({ trialEndsAt: "2026-12-30T12:00:00Z" }), now)).toBeNull();
    expect(billingNotice(state({ trialEndsAt: "2026-12-08T12:00:00Z" }), now)?.text).toContain("quedan 3 días");
    expect(billingNotice(state({ trialEndsAt: "2026-12-08T12:00:00Z", hasCard: true }), now)).toBeNull();
    expect(billingNotice(state({ trialEndsAt: "2026-12-03T12:00:00Z" }), now)?.tone).toBe("warning");
    expect(billingNotice(state({ readOnly: true }), now)?.tone).toBe("blocked");
    expect(billingNotice(state({ status: "past_due" }), now)?.tone).toBe("warning");
    expect(billingNotice(state({ mode: "institution", readOnly: true }), now)).toBeNull();
    expect(billingNotice(null, now)).toBeNull();
  });

  it("suggests the club's address from its name", () => {
    expect(slugify("Club Deportivo Tías")).toBe("club-deportivo-tias");
    expect(slugify("  CD Año Nuevo!! ")).toBe("cd-ano-nuevo");
    expect(slugify("A")).toBe("");
  });
});

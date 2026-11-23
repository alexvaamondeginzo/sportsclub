import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/core/env.server", () => ({ serverEnv: () => ({ SUPABASE_SECRET_KEY: "test-secret-key-0123456789" }) }));

const { readRsvpLink, signRsvpLink } = await import("@/core/security/signed-link");

const data = { s: "11111111-1111-4111-8111-111111111111", p: "22222222-2222-4222-8222-222222222222", u: "33333333-3333-4333-8333-333333333333", exp: 2_000_000_000 };

describe("signed RSVP links", () => {
  it("reads back what it signed", () => {
    expect(readRsvpLink(signRsvpLink(data), 1_000)).toEqual(data);
  });
  it("refuses a changed token, another key, or an expired one", () => {
    const t = signRsvpLink(data);
    const [body, sig] = t.split(".");
    const other = Buffer.from(JSON.stringify({ ...data, p: data.u })).toString("base64url");
    expect(readRsvpLink(`${other}.${sig}`, 1_000)).toBeNull();
    expect(readRsvpLink(`${body}.${sig}x`, 1_000)).toBeNull();
    expect(readRsvpLink(signRsvpLink(data, Buffer.from("another")), 1_000)).toBeNull();
    expect(readRsvpLink(t, (data.exp + 1) * 1000)).toBeNull();
    expect(readRsvpLink("garbage", 1_000)).toBeNull();
    expect(readRsvpLink(`${t}.more`, 1_000)).toBeNull();
  });
});

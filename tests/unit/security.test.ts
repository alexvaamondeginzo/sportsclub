import { beforeAll, describe, expect, it } from "vitest";
import { deviceLabel } from "@/core/security/device-label";
import { sniffFileType } from "@/core/security/file-signature";
import { totp } from "../e2e/totp";

describe("deviceLabel", () => {
  it("names browser and system in plain words", () => {
    expect(deviceLabel("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36")).toBe("Chrome en Windows");
    expect(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1")).toBe("Safari en iPhone");
    expect(deviceLabel("Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/130.0 Safari/537.36 Edg/130.0")).toBe("Edge en Windows");
    expect(deviceLabel("Mozilla/5.0 (X11; Linux x86_64; rv:131.0) Gecko/20100101 Firefox/131.0")).toBe("Firefox en Linux");
    expect(deviceLabel("")).toBe("un navegador en otro sistema");
  });
});

describe("sniffFileType", () => {
  const bytes = (...parts: Array<string | number[]>) =>
    new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? Array.from(p, (c) => c.charCodeAt(0)) : p)));
  it("recognises the accepted formats by their first bytes", () => {
    expect(sniffFileType(bytes("RIFF", [1, 2, 3, 4], "WEBPVP8 "))).toBe("image/webp");
    expect(sniffFileType(bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffFileType(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffFileType(bytes("%PDF-1.7"))).toBe("application/pdf");
  });
  it("rejects anything else, whatever its name says", () => {
    expect(sniffFileType(bytes("<html><script>"))).toBeNull();
    expect(sniffFileType(bytes("MZ", [0x90, 0]))).toBeNull();
    expect(sniffFileType(new Uint8Array())).toBeNull();
  });
});

describe("totp (test helper for the second step)", () => {
  it("matches the RFC 6238 reference values", () => {
    // Secret "12345678901234567890" in base32.
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect(totp(secret, 59_000)).toBe("287082");
    expect(totp(secret, 1_111_111_109_000)).toBe("081804");
    expect(totp(secret, 1_234_567_890_000)).toBe("005924");
  });
});

describe("activity cookie", () => {
  let mod: typeof import("@/core/db/proxy-session");
  beforeAll(async () => {
    process.env.SUPABASE_SECRET_KEY = "sb_secret_unit_test_only";
    mod = await import("@/core/db/proxy-session");
  });
  const session = "6f1c1c55-0000-4000-8000-000000000001";

  it("is valid for the same session within five minutes", async () => {
    const now = 1_800_000_000_000;
    const value = await mod.touchValue(session, now);
    expect(value).toMatch(/^\d+\.[a-f0-9]{64}$/);
    expect(await mod.recentlyTouched(value!, session, now + 4 * 60_000)).toBe(true);
  });
  it("expires, and cannot be moved to another session or forged", async () => {
    const now = 1_800_000_000_000;
    const value = (await mod.touchValue(session, now))!;
    expect(await mod.recentlyTouched(value, session, now + 6 * 60_000)).toBe(false);
    expect(await mod.recentlyTouched(value, "6f1c1c55-0000-4000-8000-000000000002", now)).toBe(false);
    const [, sig] = value.split(".");
    expect(await mod.recentlyTouched(`${now + 60_000}.${sig}`, session, now + 60_000)).toBe(false);
    expect(await mod.recentlyTouched("garbage", session, now)).toBe(false);
    expect(await mod.recentlyTouched(undefined, session, now)).toBe(false);
  });
});

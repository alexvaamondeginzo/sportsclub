import { describe, expect, it } from "vitest";
import { parsePublicEnv } from "@/core/env";
import { parseServerEnv } from "@/core/env.server";

const KEY = "sb_publishable_0123456789abcdefghij";

describe("public env", () => {
  it("accepts a complete configuration and defaults the site URL", () => {
    const env = parsePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: KEY,
    });
    expect(env.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
    expect(env.NEXT_PUBLIC_GOOGLE_SIGNIN).toBe(false);
  });

  it("shows Google only when it is turned on", () => {
    const on = parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: KEY, NEXT_PUBLIC_GOOGLE_SIGNIN: "on" });
    expect(on.NEXT_PUBLIC_GOOGLE_SIGNIN).toBe(true);
  });

  it("names the missing variables without echoing values", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: "not a url" })).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/,
    );
  });

  it("rejects non-http URLs", () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: "ftp://abcd.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: KEY }),
    ).toThrow();
  });
});

describe("server env", () => {
  it("requires the secret key", () => {
    expect(() => parseServerEnv({})).toThrow(/SUPABASE_SECRET_KEY/);
  });

  it("never includes the secret in the error message", () => {
    const secret = "short";
    try {
      parseServerEnv({ SUPABASE_SECRET_KEY: secret });
    } catch (e) {
      expect(String(e)).not.toContain(secret);
    }
  });

  it("rejects a weak cron secret", () => {
    expect(() =>
      parseServerEnv({ SUPABASE_SECRET_KEY: "sb_secret_0123456789abcdefghij", CRON_SECRET: "1234" }),
    ).toThrow(/CRON_SECRET/);
  });
});

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { safeNext } from "@/core/auth/redirect";
import { hashInvitationToken, isInvitationToken } from "@/core/auth/invitations";
import { friendlyAuthError, friendlyDbError } from "@/core/errors/db";
import { newPasswordSchema, signUpSchema } from "@/modules/auth/schemas";

describe("safeNext (no open redirects)", () => {
  it.each([
    ["/club/tenis-norte/mi-zona", "/club/tenis-norte/mi-zona"],
    ["/invite/abc?x=1#y", "/invite/abc?x=1#y"],
  ])("keeps same-site path %s", (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });

  it.each([
    "https://evil.example.com",
    "//evil.example.com",
    "/\\evil.example.com",
    "\\\\evil.example.com",
    "javascript:alert(1)",
    "/ok\u0000",
    "/.//evil.example.com",
    "/x/..//evil.example.com",
    "/%2e//evil.example.com",
    "",
    undefined,
    42,
  ])("rejects %s", (input) => {
    expect(safeNext(input)).toBe("/clubs");
  });
});

describe("invitation tokens", () => {
  const token = "a".repeat(64);
  it("accepts only 64 lowercase hex characters", () => {
    expect(isInvitationToken(token)).toBe(true);
    expect(isInvitationToken("A".repeat(64))).toBe(false);
    expect(isInvitationToken("a".repeat(63))).toBe(false);
    expect(isInvitationToken("../etc/passwd")).toBe(false);
  });
  it("hashes like the database (sha256 hex)", () => {
    expect(hashInvitationToken(token)).toBe(createHash("sha256").update(token).digest("hex"));
  });
});

describe("password policy", () => {
  it("matches the Supabase project rules", () => {
    expect(newPasswordSchema.safeParse("Abcdefghi1").success).toBe(true);
    expect(newPasswordSchema.safeParse("abcdefghi1").success).toBe(false); // no upper
    expect(newPasswordSchema.safeParse("ABCDEFGHI1").success).toBe(false); // no lower
    expect(newPasswordSchema.safeParse("Abcdefghij").success).toBe(false); // no digit
    expect(newPasswordSchema.safeParse("Abcdefg1").success).toBe(false); // too short
  });
  it("normalises the email to lower case", () => {
    const r = signUpSchema.parse({ fullName: "Ana Pérez", email: "Ana@Example.COM", password: "Abcdefghi1" });
    expect(r.email).toBe("ana@example.com");
  });
});

describe("friendly errors", () => {
  it("never leaks database internals", () => {
    expect(friendlyDbError({ code: "42501", message: 'new row violates row-level security policy for table "players"' })).toBe(
      "No tienes permiso para hacer esto.",
    );
    expect(friendlyDbError({ code: "XX000", message: "relation x does not exist" })).toBe(
      "No se ha podido completar la operación.",
    );
  });
  it("translates known business errors", () => {
    expect(friendlyDbError({ code: "22023", message: "invalid or expired invitation" })).toMatch(/caducado/);
    expect(friendlyDbError({ code: "23505", message: 'duplicate key value violates unique constraint "clubs_slug_key"' })).toMatch(
      /dirección/,
    );
  });
  it("translates auth errors without revealing whether an account exists", () => {
    expect(friendlyAuthError({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe(
      "Correo o contraseña incorrectos.",
    );
  });
});

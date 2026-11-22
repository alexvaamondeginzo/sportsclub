import { describe, expect, it } from "vitest";
import { can, hasModule, parseTenantContext } from "@/core/tenant/context";
import { initials, maskEmail, slugify } from "@/lib/text";

const raw = {
  club_id: "8f14e45f-ceea-467f-a8e3-1f0c4b6f9a11",
  slug: "tenis-norte",
  name: "Club Tenis Norte",
  timezone: "Europe/Madrid",
  roles: ["coach"],
  permissions: ["players.read.assigned", "training.manage.assigned", "something.new.from.db"],
  modules: ["players", "training", "future_module"],
  branding: {
    display_name: "Tenis Norte",
    logo_path: null,
    primary_color: "#0f6e5c",
    secondary_color: "#142233",
    contact_email: null,
    contact_phone: null,
    address: null,
    website: null,
  },
};

describe("parseTenantContext", () => {
  it("returns null for non-members (NULL from the database)", () => {
    expect(parseTenantContext(null)).toBeNull();
  });

  it("parses the context and ignores unknown permissions and modules", () => {
    const ctx = parseTenantContext(raw)!;
    expect(ctx.slug).toBe("tenis-norte");
    expect(can(ctx, "training.manage.assigned")).toBe(true);
    expect(can(ctx, "treasury.read.all")).toBe(false);
    expect(hasModule(ctx, "players")).toBe(true);
    expect(hasModule(ctx, "treasury")).toBe(false);
    expect([...ctx.permissions]).not.toContain("something.new.from.db");
  });

  it("ignores unknown roles (e.g. «assistant» before R2) and rejects malformed data", () => {
    expect(parseTenantContext({ ...raw, roles: ["superuser", "coach"] })!.roles).toEqual(["coach"]);
    expect(parseTenantContext({ ...raw, club_id: "1" })).toBeNull();
  });

  it("reads the sport and its words; none chosen gives neutral words", () => {
    const football = parseTenantContext({ ...raw, sport: "futbol" })!;
    expect(football.sport).toBe("futbol");
    expect(football.terms.place).toBe("campo");
    expect(football.terms.group).toBe("Equipo");
    const old = parseTenantContext(raw)!;
    expect(old.sport).toBeNull();
    expect(old.terms.place).toBe("pista");
    expect(parseTenantContext({ ...raw, sport: "curling" })!.sport).toBeNull();
  });
});

describe("text helpers", () => {
  it("slugifies Spanish names", () => {
    expect(slugify("Club Pádel Ñoño 2")).toBe("club-padel-nono-2");
    expect(slugify("  --Tenis   Verín--  ")).toBe("tenis-verin");
  });
  it("masks emails", () => {
    expect(maskEmail("lucia.perez@gmail.com")).toBe("lu•••••••••@gmail.com");
    expect(maskEmail("a@b.co")).toBe("a•••@b.co");
  });
  it("builds initials", () => {
    expect(initials("Ana María Pérez")).toBe("AP");
    expect(initials("")).toBe("?");
  });
});

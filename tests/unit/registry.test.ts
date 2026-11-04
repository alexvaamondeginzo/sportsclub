import { describe, expect, it } from "vitest";
import type { ModuleKey, Permission } from "@/core/auth/roles";
import { NAV, visibleNav } from "@/modules/registry";

const ids = (perms: Permission[], modules: ModuleKey[]) =>
  visibleNav({ permissions: new Set(perms), modules: new Set(modules) }).map((e) => e.id);

describe("club navigation", () => {
  it("shows admin screens only with their permission", () => {
    expect(ids(["members.manage", "club.manage"], [])).toEqual(["home", "members", "settings"]);
    expect(ids(["players.read.assigned"], ["players"])).toEqual(["home", "players", "groups"]);
    expect(ids(["players.read.all"], [])).toEqual(["home"]); // module off: hidden
  });

  it("shows announcements to everyone in a club with the module", () => {
    expect(ids([], ["comms"])).toContain("comms");
    expect(ids([], [])).not.toContain("comms");
  });

  it("shows training to everyone in a club with the module, families included", () => {
    expect(ids([], ["training"])).toEqual(["home", "training"]);
    expect(ids([], [])).toEqual(["home"]);
  });

  it("shows the premium modules to everyone in a club that has them", () => {
    expect(ids([], ["bookings", "tournaments"])).toEqual(["home", "bookings", "tournaments"]);
    expect(ids([], [])).toEqual(["home"]);
  });

  it("shows treasury only to who can read it, never to families or coaches by default", () => {
    expect(ids(["treasury.read.all"], ["treasury"])).toContain("treasury");
    expect(ids([], ["treasury"])).not.toContain("treasury");
  });

  it("has unique ids and paths", () => {
    expect(new Set(NAV.map((e) => e.id)).size).toBe(NAV.length);
    expect(new Set(NAV.map((e) => e.path)).size).toBe(NAV.length);
  });
});

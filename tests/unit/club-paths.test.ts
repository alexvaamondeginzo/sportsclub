import { describe, expect, it } from "vitest";
import { clubHome, legacyClubPath } from "@/core/tenant/paths";

describe("club addresses", () => {
  it("sends the old app addresses to their place in the club's website", () => {
    expect(legacyClubPath("/c/padel-sur")).toBe("/club/padel-sur/mi-zona");
    expect(legacyClubPath("/c/padel-sur/training/attendance")).toBe("/club/padel-sur/entrenamientos/attendance");
    expect(legacyClubPath("/c/padel-sur/players/6f1c1a1e-7a0b-4c55-9e3f-2a9f5f0e4b11")).toBe(
      "/club/padel-sur/gestion/jugadores/6f1c1a1e-7a0b-4c55-9e3f-2a9f5f0e4b11",
    );
    expect(legacyClubPath("/c/padel-sur/treasury/receipts/1")).toBe("/club/padel-sur/pagos/receipts/1");
    expect(legacyClubPath("/c/padel-sur/web/solicitudes")).toBe("/club/padel-sur/mi-zona");
    expect(legacyClubPath("/c/padel-sur/whatever")).toBe(clubHome("padel-sur"));
  });
  it("opens «Inicio» for the bare club address and the removed public pages", () => {
    for (const p of ["/club/padel-sur", "/club/padel-sur/", "/club/padel-sur/escuela", "/club/padel-sur/noticias", "/club/padel-sur/noticias/un-post", "/club/padel-sur/privacidad"]) {
      expect(legacyClubPath(p)).toBe("/club/padel-sur/mi-zona");
    }
  });
  it("leaves every other address alone", () => {
    for (const p of ["/club/padel-sur/mi-zona", "/club/padel-sur/pagos", "/club/padel-sur/manifest.webmanifest", "/clubs", "/c", "/contact", "/platform/c/x", "/c/Padel_Sur"]) expect(legacyClubPath(p)).toBeNull();
  });
});

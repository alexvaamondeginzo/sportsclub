import { describe, expect, it } from "vitest";
import { whenLabel } from "@/modules/announcements/access";
import { announcementSchema, distinctOptions, pollSchema, toTargets } from "@/modules/announcements/schemas";

const G = "6f1c2b3a-1234-4abc-9def-0123456789ab";
const P = "00000000-0000-4000-8000-000000000001";
const base = { slug: "x", title: "Hola", body: "Texto", roles: [], groups: [], players: [] };

describe("announcement audience", () => {
  it("is the whole club, or exactly what was chosen", () => {
    expect(toTargets({ audience: "club", roles: ["guardian"], groups: [G], players: [] })).toEqual([{ kind: "club" }]);
    expect(toTargets({ audience: "some", roles: ["guardian"], groups: [G, G], players: [P] })).toEqual([
      { kind: "role", role_key: "guardian" },
      { kind: "group", group_id: G },
      { kind: "player", player_id: P },
    ]);
  });

  it("needs someone to send to, a title and a text", () => {
    expect(announcementSchema.safeParse({ ...base, audience: "some" }).success).toBe(false);
    expect(announcementSchema.safeParse({ ...base, audience: "some", groups: [G] }).success).toBe(true);
    expect(announcementSchema.safeParse({ ...base, audience: "club", title: "   " }).success).toBe(false);
    expect(announcementSchema.safeParse({ ...base, audience: "club", roles: ["superadmin"] }).success).toBe(false);
  });
});

describe("dates of notices", () => {
  const now = new Date("2026-11-04T18:00:00Z"); // 19:00 in Madrid
  it("reads naturally", () => {
    expect(whenLabel("2026-11-04T17:58:00Z", "Europe/Madrid", now)).toBe("Hace 2 min");
    expect(whenLabel("2026-11-04T08:15:00Z", "Europe/Madrid", now)).toBe("Hoy, 09:15");
    expect(whenLabel("2026-11-03T20:30:00Z", "Europe/Madrid", now)).toBe("Ayer, 21:30");
    expect(whenLabel("2026-10-12T10:00:00Z", "Europe/Madrid", now)).toMatch(/^12 oct\.?$/);
    expect(whenLabel("2025-10-12T10:00:00Z", "Europe/Madrid", now)).toMatch(/^12 oct\.? 2025$/);
  });
});

describe("polls", () => {
  it("keeps each option once, in order, ignoring blanks and case", () => {
    expect(distinctOptions(["Viernes", " ", "sábado", "Sábado ", "viernes"])).toEqual(["Viernes", "sábado"]);
  });
  it("needs a question and two different options only when the poll is on", () => {
    expect(pollSchema.safeParse({ pollOptions: [] }).success).toBe(true);
    const missing = pollSchema.safeParse({ poll: "on", pollQuestion: "", pollOptions: ["Sí", "sí"] });
    expect(missing.success).toBe(false);
    const fine = pollSchema.safeParse({ poll: "on", pollQuestion: "¿Vais?", pollOptions: ["Sí", "No"], pollNamed: "on" });
    expect(fine.success && fine.data).toMatchObject({ poll: true, pollNamed: true, pollMultiple: false });
  });
  it("only accepts a closing date as yyyy-mm-dd", () => {
    expect(pollSchema.safeParse({ poll: "on", pollQuestion: "¿?", pollOptions: ["A", "B"], pollCloses: "31/12/2026" }).success).toBe(false);
  });
});

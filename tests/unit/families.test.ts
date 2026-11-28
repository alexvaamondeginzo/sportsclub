import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { announcementPush, callupPush, paymentPush, sessionPush } from "@/core/push/messages";
import { cardToken, readCardToken } from "@/modules/families/card-token";
import { buildIcs, foldLine, icsDate, icsText } from "@/modules/families/ics";
import { TEXTS } from "@/modules/registration/i18n";
import { adultOn, registrationSchema } from "@/modules/registration/schema";

const SECRET = "a-test-secret-that-is-long-enough-for-hmac";
const PLAYER = "3f2b8c1e-9a4d-4c7b-8e21-5d6f7a8b9c0d";

describe("player card QR", () => {
  it("round-trips the player and version", () => {
    const t = cardToken(PLAYER, 3, SECRET);
    expect(t).toMatch(/^[0-9a-f]{32}\.3\.[A-Za-z0-9_-]{22}$/);
    expect(readCardToken(t, SECRET)).toEqual({ playerId: PLAYER, version: 3 });
  });

  it("rejects a changed player, version or signature, and another key", () => {
    const t = cardToken(PLAYER, 3, SECRET);
    const [body, version, sig] = t.split(".");
    expect(readCardToken(`${body}.4.${sig}`, SECRET)).toBeNull();
    expect(readCardToken(`${"0".repeat(32)}.${version}.${sig}`, SECRET)).toBeNull();
    expect(readCardToken(`${body}.${version}.${"A".repeat(22)}`, SECRET)).toBeNull();
    expect(readCardToken(t, `${SECRET}-other`)).toBeNull();
    expect(readCardToken(undefined, SECRET)).toBeNull();
    expect(readCardToken(`${t}x`, SECRET)).toBeNull();
  });

  it("carries no name or date", () => {
    expect(cardToken(PLAYER, 1, SECRET)).not.toMatch(/[ÁÉÍÓÚáéíóúñ ]/);
  });
});

describe("calendar feed (iCalendar)", () => {
  it("escapes text and writes UTC dates", () => {
    expect(icsText("Pista 1, Pabellón; norte\nentrada B\\C")).toBe("Pista 1\\, Pabellón\\; norte\\nentrada B\\\\C");
    expect(icsText("a\rDTSTART:x\u0007")).toBe("a\\nDTSTART:x");
    expect(icsDate("2026-12-02T17:30:00.000Z")).toBe("20261202T173000Z");
  });

  it("folds long lines at 75 octets, counting accents as bytes", () => {
    const line = `SUMMARY:${"Entrenamiento · Benjamín ".repeat(6)}`;
    const folded = foldLine(line);
    for (const part of folded.split("\r\n")) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe(line);
  });

  it("builds a calendar with cancelled events marked", () => {
    const ics = buildIcs({
      calendarName: "Club Demo",
      timezone: "Atlantic/Canary",
      host: "magma.test",
      now: new Date("2026-11-28T10:00:00Z"),
      events: [
        { uid: "session-1", title: "Entrenamiento · Alevín (Lucía)", starts_at: "2026-12-01T17:00:00Z", ends_at: "2026-12-01T18:30:00Z", location: "Pabellón", cancelled: false, updated_at: "2026-11-20T10:00:00Z" },
        { uid: "game-2", title: "Partido: Club Demo – Rival", starts_at: "2026-12-05T10:00:00Z", ends_at: "2026-12-05T12:00:00Z", location: null, cancelled: true, updated_at: "2026-11-27T10:00:00Z" },
      ],
    });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("UID:session-1@magma.test");
    expect(ics).toContain("DTSTART:20261201T170000Z");
    expect(ics).toContain("STATUS:CANCELLED");
    expect(ics).toContain("SUMMARY:CANCELADO · Partido: Club Demo – Rival");
    expect((ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(2);
    expect(ics).not.toContain("LOCATION:null");
  });
});

describe("phone notifications", () => {
  it("say what changed, short, with a link inside the club", () => {
    const a = announcementPush({ clubName: "CD Demo", slug: "demo", announcementId: "x", title: "Fiesta de fin de año" });
    expect(a).toMatchObject({ title: "CD Demo", url: "/club/demo/avisos/x" });
    expect(sessionPush({ clubName: "CD", slug: "demo", groupName: "Alevín", when: "martes 2 de diciembre, 18:00", change: "cancelled", reason: "lluvia" }).body).toBe(
      "Cancelado el entrenamiento de Alevín del martes 2 de diciembre, 18:00: lluvia",
    );
    expect(callupPush({ clubName: "CD", slug: "demo", gameId: "g", names: ["Lucía", "Mateo"], opponent: "Rival", when: "sábado, 10:00" }).body).toBe(
      "Lucía y Mateo están convocados contra Rival, el sábado, 10:00.",
    );
    expect(paymentPush({ clubName: "CD", slug: "demo", chargeId: "c", description: "Cuota de diciembre", amount: "30,00 €", overdue: true }).url).toBe("/club/demo/pagos");
    const long = announcementPush({ clubName: "CD", slug: "d", announcementId: "x", title: "x".repeat(400) });
    expect(long.body.length).toBeLessThanOrEqual(140);
  });
});

describe("online registration form", () => {
  const base = {
    slug: "demo-futbol",
    lang: "es",
    applicant: "guardian",
    firstName: "Nora",
    lastName: "Díaz",
    birthDate: "2016-05-01",
    contactName: "Marta Díaz",
    contactEmail: "Marta@Example.com",
    relationship: "mother",
    consentData: "on",
  };
  it("accepts a guardian registering a child and lowercases the e-mail", () => {
    const r = registrationSchema("es", "2026-11-28").safeParse(base);
    expect(r.success).toBe(true);
    expect(r.data?.contactEmail).toBe("marta@example.com");
    expect(r.data?.consentImage).toBe(false);
  });

  it("requires data processing and answers in the family's language", () => {
    const r = registrationSchema("en", "2026-11-28").safeParse({ ...base, lang: "en", consentData: undefined });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe(TEXTS.en.errors.consentData);
  });

  it("does not let a minor register themselves", () => {
    const r = registrationSchema("es", "2026-11-28").safeParse({ ...base, applicant: "self" });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toContain(TEXTS.es.errors.minorSelf);
    expect(registrationSchema("es", "2026-11-28").safeParse({ ...base, applicant: "self", birthDate: "2000-01-01" }).success).toBe(true);
  });

  it("knows exactly when someone turns 18", () => {
    expect(adultOn("2008-11-28", "2026-11-28")).toBe(true);
    expect(adultOn("2008-11-29", "2026-11-28")).toBe(false);
  });

  it("has every text in both languages", () => {
    const keys = (o: object) => Object.keys(o).sort();
    expect(keys(TEXTS.en)).toEqual(keys(TEXTS.es));
    expect(keys(TEXTS.en.errors)).toEqual(keys(TEXTS.es.errors));
  });
});

import { isPushEndpoint } from "@/core/push/endpoint";

describe("push endpoints", () => {
  it("only the browsers' push services", () => {
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true);
    expect(isPushEndpoint("https://web.push.apple.com/QF1")).toBe(true);
    expect(isPushEndpoint("https://wns2-db5p.notify.windows.com/w/?token=x")).toBe(true);
    expect(isPushEndpoint("http://fcm.googleapis.com/x")).toBe(false);
    expect(isPushEndpoint("https://169.254.169.254/latest")).toBe(false);
    expect(isPushEndpoint("https://fcm.googleapis.com.evil.test/x")).toBe(false);
    expect(isPushEndpoint("https://fcm.googleapis.com:8443/x")).toBe(false);
    expect(isPushEndpoint("https://user:pw@fcm.googleapis.com/x")).toBe(false);
    expect(isPushEndpoint("not a url")).toBe(false);
  });
});

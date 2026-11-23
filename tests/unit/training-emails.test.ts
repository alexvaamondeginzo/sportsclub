import { describe, expect, it } from "vitest";
import { buildTrainingEmails, type TrainingReminderRow } from "@/core/email/training";

const row = (over: Partial<TrainingReminderRow> = {}): TrainingReminderRow => ({
  club_id: "c1",
  slug: "tenis-norte",
  club_name: "Tenis <Norte>",
  timezone: "Europe/Madrid",
  session_id: "11111111-1111-4111-8111-111111111111",
  starts_at: "2026-11-24T17:00:00Z",
  ends_at: "2026-11-24T18:30:00Z",
  group_name: "Alevín",
  place: "Pista 1",
  player_id: "22222222-2222-4222-8222-222222222222",
  player_name: "Lucía Paz",
  user_id: "u1",
  email: "familia@example.com",
  full_name: "Ana Paz",
  ...over,
});

const signed: unknown[] = [];
const sign = (d: { s: string; p: string; u: string; exp: number }) => {
  signed.push(d);
  return `tok-${d.p.slice(0, 4)}`;
};

describe("«¿Vienes?» e-mails", () => {
  it("one e-mail per person, with a Va / No va link per player, in the club's time", () => {
    signed.length = 0;
    const mails = buildTrainingEmails(
      [row(), row({ player_id: "33333333-3333-4333-8333-333333333333", player_name: "Hugo Paz" }), row({ user_id: "u2", email: "otro@example.com" })],
      "https://gnz.example",
      sign,
    );
    expect(mails).toHaveLength(2);
    const ana = mails.find((m) => m.to === "familia@example.com")!;
    expect(ana.mail.subject).toBe("¿Vais hoy al entrenamiento? (Hugo, Lucía)");
    expect(ana.mail.html).toContain("https://gnz.example/r/tok-2222?a=yes");
    expect(ana.mail.html).toContain("https://gnz.example/r/tok-3333?a=no");
    expect(ana.mail.text).toContain("hoy de 18:00 a 19:30");
    expect(ana.mail.html).toContain("Tenis &lt;Norte&gt;");
    expect(ana.mail.html).not.toContain("Tenis <Norte>");
    // The link dies when the session starts.
    expect(signed[0]).toMatchObject({ u: "u1", exp: Date.parse("2026-11-24T17:00:00Z") });
  });

  it("asks about one player by name and is idempotent per day's set", () => {
    const [a] = buildTrainingEmails([row()], "https://gnz.example", sign);
    const [b] = buildTrainingEmails([row()], "https://gnz.example", sign);
    expect(a.mail.subject).toBe("¿Va Lucía hoy al entrenamiento?");
    expect(a.idempotencyKey).toBe(b.idempotencyKey);
  });
});

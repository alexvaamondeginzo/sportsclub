import { afterEach, describe, expect, it, vi } from "vitest";
import { announcementEmail, escapeHtml, invitationEmail } from "@/core/email/templates";

const SECRET = "sb_secret_" + "x".repeat(30);

async function load(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return import("@/core/email/send");
}

afterEach(() => {
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
});

describe("templates", () => {
  it("escapes everything a person typed", () => {
    expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`)).toBe("&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;");
    const m = announcementEmail({ clubName: "Club <x>", title: "<script>alert(1)</script>", body: "Hola\n\nAdiós <img>", url: "https://a.test/club/x/mi-zona", author: "Ana" });
    expect(m.html).not.toContain("<script>");
    expect(m.html).not.toContain("<img>");
    expect(m.html).toContain("&lt;script&gt;");
    expect(m.text).toContain("Adiós <img>");
    expect(m.subject).toBe("Club <x>: <script>alert(1)</script>");
  });

  it("keeps subjects on one short line", () => {
    const m = announcementEmail({ clubName: "Club", title: "Uno\ndos  " + "x".repeat(300), body: "b", url: "https://a.test", author: null });
    expect(m.subject).not.toContain("\n");
    expect(m.subject.length).toBeLessThanOrEqual(150);
    expect(m.text).not.toContain("—");
  });

  it("an invitation names the club, the role, the link and when it expires", () => {
    const m = invitationEmail({ clubName: "Pádel Sur", roleLabel: "Entrenador", url: "https://a.test/invite/abc", validDays: 7 });
    expect(m.subject).toBe("Te invitan a Pádel Sur");
    for (const part of ["entrenador", "https://a.test/invite/abc", "7 días"]) {
      expect(m.text).toContain(part);
      expect(m.html).toContain(part);
    }
  });
});

describe("sending", () => {
  const mail = { to: "a@b.test", subject: "s", html: "<p>h</p>", text: "t" };

  it("does nothing until both the key and the sender are set", async () => {
    const { sendEmails, emailConfigured } = await load({ SUPABASE_SECRET_KEY: SECRET, RESEND_API_KEY: "re_123456789012", EMAIL_FROM: undefined });
    const fetcher = vi.fn();
    expect(emailConfigured()).toBe(false);
    expect(await sendEmails([mail], fetcher as unknown as typeof fetch)).toEqual({ sent: 0, skipped: "not_configured", failed: 0 });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("sends one e-mail with the key, the sender and an idempotency key", async () => {
    const { sendEmails } = await load({ SUPABASE_SECRET_KEY: SECRET, RESEND_API_KEY: "re_123456789012", EMAIL_FROM: "GNZ <avisos@club.test>" });
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    const res = await sendEmails([{ ...mail, idempotencyKey: "inv:1" }], fetcher as unknown as typeof fetch);
    expect(res).toEqual({ sent: 1, skipped: null, failed: 0 });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer re_123456789012");
    expect(headers["Idempotency-Key"]).toBe("inv:1");
    expect(JSON.parse(init.body as string)).toMatchObject({ from: "GNZ <avisos@club.test>", to: ["a@b.test"] });
  });

  it("sends many in batches of 100, one address per e-mail", async () => {
    const { sendEmails } = await load({ SUPABASE_SECRET_KEY: SECRET, RESEND_API_KEY: "re_123456789012", EMAIL_FROM: "avisos@club.test" });
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    const list = Array.from({ length: 150 }, (_, i) => ({ ...mail, to: `p${i}@b.test` }));
    const res = await sendEmails(list, fetcher as unknown as typeof fetch);
    expect(res.sent).toBe(150);
    expect(fetcher).toHaveBeenCalledTimes(2);
    const first = JSON.parse((fetcher.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(first).toHaveLength(100);
    expect(first.every((e: { to: string[] }) => e.to.length === 1)).toBe(true);
  });

  it("counts failures without throwing or logging addresses", async () => {
    const { sendEmails } = await load({ SUPABASE_SECRET_KEY: SECRET, RESEND_API_KEY: "re_123456789012", EMAIL_FROM: "avisos@club.test" });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetcher = vi.fn(async () => new Response("bad", { status: 422 }));
    expect(await sendEmails([mail], fetcher as unknown as typeof fetch)).toEqual({ sent: 0, skipped: null, failed: 1 });
    expect(JSON.stringify(log.mock.calls)).not.toContain("a@b.test");
    log.mockRestore();
  });

  it("refuses a malformed sender", async () => {
    const { emailConfigured } = await load({ SUPABASE_SECRET_KEY: SECRET, RESEND_API_KEY: "re_123456789012", EMAIL_FROM: "no es un correo" });
    expect(emailConfigured()).toBe(false);
  });
});

describe("payment reminders", async () => {
  const { buildReminderEmails } = await import("@/core/email/reminders");
  const { treasuryDigestEmail } = await import("@/core/email/templates");
  const row = (over: Partial<Parameters<typeof buildReminderEmails>[0][number]> = {}) => ({
    club_id: "c1",
    slug: "cd-norte",
    club_name: "CD Norte",
    charge_id: "11111111-aaaa",
    stage: "before_3",
    description: "Cuota 11/2026",
    amount_due_cents: 3000,
    due_on: "2026-11-05",
    player_name: "Lucía Pérez",
    user_id: "u1",
    email: "madre@example.com",
    full_name: "Marta Pérez",
    iban: "ES9121000418450200051332",
    payment_instructions: null,
    ...over,
  });

  it("sends one e-mail per family with every charge, the total and how to pay", () => {
    const out = buildReminderEmails(
      [row(), row({ charge_id: "22222222-bbbb", player_name: "Hugo Pérez", amount_due_cents: 1550, stage: "after_3", due_on: "2026-11-01" })],
      "https://gnz.example",
    );
    expect(out).toHaveLength(1);
    const { mail, to } = out[0];
    expect(to).toBe("madre@example.com");
    expect(mail.subject).toContain("pago pendiente");
    expect(mail.subject).toContain("45,50");
    expect(mail.text).toContain("Hugo Pérez");
    expect(mail.text).toContain("vence el 5 de noviembre");
    expect(mail.text).toContain("ES91 2100 0418 4502 0005 1332");
    expect(mail.text).toContain("https://gnz.example/club/cd-norte/pagos");
    // Earliest due date first.
    expect(mail.text.indexOf("Hugo")).toBeLessThan(mail.text.indexOf("Lucía"));
  });

  it("is friendly before the due date and the key is stable for retries", () => {
    const a = buildReminderEmails([row()], "https://gnz.example");
    const b = buildReminderEmails([row()], "https://gnz.example");
    expect(a[0].mail.subject).toContain("recordatorio de pago");
    expect(a[0].idempotencyKey).toBe(b[0].idempotencyKey);
  });

  it("escapes what people typed and skips settled or unknown rows", () => {
    const out = buildReminderEmails(
      [row({ player_name: "<b>x</b>" }), row({ user_id: "u2", amount_due_cents: 0 }), row({ user_id: "u3", stage: "weird" })],
      "https://gnz.example",
    );
    expect(out).toHaveLength(1);
    expect(out[0].mail.html).not.toContain("<b>x</b>");
  });

  it("summarises the week for the treasurer", () => {
    const m = treasuryDigestEmail({ clubName: "CD Norte", recipientName: "Ana", overdueCount: 2, overdueCents: 6000, weekCount: 1, weekCents: 3000, remindersSent: 4, url: "https://gnz.example/club/cd-norte/pagos" });
    expect(m.subject).toContain("2 pagos atrasados");
    expect(m.text).toContain("Vencen esta semana: 1");
  });
});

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
    const { sendEmails } = await load({ SUPABASE_SECRET_KEY: SECRET, RESEND_API_KEY: "re_123456789012", EMAIL_FROM: "SportsClub <avisos@club.test>" });
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    const res = await sendEmails([{ ...mail, idempotencyKey: "inv:1" }], fetcher as unknown as typeof fetch);
    expect(res).toEqual({ sent: 1, skipped: null, failed: 0 });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer re_123456789012");
    expect(headers["Idempotency-Key"]).toBe("inv:1");
    expect(JSON.parse(init.body as string)).toMatchObject({ from: "SportsClub <avisos@club.test>", to: ["a@b.test"] });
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

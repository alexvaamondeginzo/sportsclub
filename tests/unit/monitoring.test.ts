import { afterEach, describe, expect, it, vi } from "vitest";
import { buildEnvelope, parseDsn, parseStack, reportServerError, scrub } from "@/core/monitoring/report";

const DSN = "https://abc123@o1.ingest.de.sentry.io/4507";

afterEach(() => {
  delete process.env.SENTRY_DSN;
});

describe("error reports", () => {
  it("reads a Sentry DSN and refuses anything else", () => {
    expect(parseDsn(DSN)).toEqual({ endpoint: "https://o1.ingest.de.sentry.io/api/4507/envelope/", key: "abc123", dsn: DSN });
    expect(parseDsn(undefined)).toBeNull();
    expect(parseDsn("http://abc@o1.sentry.io/1")).toBeNull();
    expect(parseDsn("https://o1.sentry.io/1")).toBeNull();
    expect(parseDsn("no")).toBeNull();
  });

  it("removes e-mails, query strings, long numbers and IBANs from messages", () => {
    const s = scrub("No user ana.perez@mail.es at /club/x/mi-zona?token=abc&e=1 phone 612345678 iban ES9121000418450200051332");
    expect(s).not.toMatch(/ana\.perez|token=abc|612345678|ES9121/);
    expect(s).toContain("[email]");
    expect(scrub("x".repeat(900)).length).toBeLessThanOrEqual(500);
  });

  it("sends the route pattern and the stack, never the real URL or people", () => {
    const err = new Error("Charge for luis@x.es failed");
    const body = buildEnvelope(err, { routePath: "/club/[club]/pagos", method: "POST" }, parseDsn(DSN)!);
    const [header, item, event] = body.split("\n").map((l) => JSON.parse(l));
    expect(header.dsn).toBe(DSN);
    expect(item.type).toBe("event");
    expect(event.transaction).toBe("/club/[club]/pagos");
    expect(event.exception.values[0].value).toBe("Charge for [email] failed");
    expect(event.exception.values[0].stacktrace.frames.length).toBeGreaterThan(0);
    expect(event.user).toBeUndefined();
    expect(body).not.toContain("luis@x.es");
  });

  it("parses stack frames oldest first, marking our own code", () => {
    const frames = parseStack("Error: x\n    at inner (/var/task/.next/server/a.js:10:5)\n    at outer (/var/task/node_modules/next/b.js:20:7)");
    expect(frames.map((f) => f.function)).toEqual(["outer", "inner"]);
    expect(frames[1]).toMatchObject({ filename: "/.next/server/a.js", lineno: 10, in_app: true });
    expect(frames[0].in_app).toBe(false);
  });

  it("does nothing without a DSN and never throws when Sentry is down", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("down");
    });
    expect(await reportServerError(new Error("x"), {}, fetcher as unknown as typeof fetch)).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
    process.env.SENTRY_DSN = DSN;
    expect(await reportServerError(new Error("x"), {}, fetcher as unknown as typeof fetch)).toBe(false);
    expect(fetcher).toHaveBeenCalledOnce();
  });
});

/**
 * Server error reports to Sentry, without the Sentry SDK: one HTTP POST
 * per error to the project's "envelope" endpoint. Active only when
 * SENTRY_DSN is set. What is sent: error type and message (with e-mail
 * addresses, long numbers and query strings removed), stack frames, the
 * route pattern, the HTTP method and the release. Never cookies, headers,
 * bodies, user ids or the real URL.
 */

type Dsn = { endpoint: string; key: string; dsn: string };

export function parseDsn(dsn: string | undefined): Dsn | null {
  if (!dsn) return null;
  try {
    const u = new URL(dsn);
    const project = u.pathname.replace(/^\/+|\/+$/g, "");
    if (u.protocol !== "https:" || !u.username || !/^\d+$/.test(project)) return null;
    return { endpoint: `https://${u.host}/api/${project}/envelope/`, key: u.username, dsn };
  } catch {
    return null;
  }
}

/** Removes what could identify a person from free text. */
export function scrub(text: string, max = 500): string {
  const t = text
    .replace(/[^\s@<>()"']+@[^\s@<>()"']+\.[a-z]{2,}/gi, "[email]")
    .replace(/\?[^\s'"]*/g, "?[query]")
    .replace(/\b\d{6,}\b/g, "[number]")
    .replace(/\b[A-Z]{2}\d{2}[A-Z0-9 ]{10,30}\b/g, "[iban]");
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

type Frame = { function?: string; filename?: string; lineno?: number; colno?: number; in_app?: boolean };

export function parseStack(stack: string | undefined): Frame[] {
  if (!stack) return [];
  const frames: Frame[] = [];
  for (const line of stack.split("\n").slice(1, 40)) {
    const m = line.match(/^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/);
    if (!m) continue;
    const filename = m[2].replace(/^.*?(\/\.next\/|\/src\/|\/node_modules\/)/, "$1");
    frames.push({
      function: m[1] ? scrub(m[1], 120) : undefined,
      filename,
      lineno: Number(m[3]),
      colno: Number(m[4]),
      in_app: !filename.includes("node_modules"),
    });
  }
  return frames.reverse(); // Sentry wants the oldest call first
}

export type ErrorContext = { routePath?: string; routerKind?: string; routeType?: string; method?: string; digest?: string };

export function buildEnvelope(err: unknown, ctx: ErrorContext, dsn: Dsn, now = new Date()): string {
  const e = err instanceof Error ? err : new Error(typeof err === "string" ? err : "Non-error thrown");
  const eventId = crypto.randomUUID().replace(/-/g, "");
  const event = {
    event_id: eventId,
    timestamp: now.getTime() / 1000,
    platform: "node",
    level: "error",
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
    release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12),
    server_name: undefined,
    transaction: ctx.routePath,
    tags: {
      route: ctx.routePath ?? "unknown",
      router: ctx.routerKind ?? "unknown",
      type: ctx.routeType ?? "unknown",
      digest: (err as { digest?: string })?.digest ?? ctx.digest,
    },
    request: ctx.method ? { method: ctx.method, url: ctx.routePath } : undefined,
    exception: {
      values: [{ type: e.name || "Error", value: scrub(e.message || ""), stacktrace: { frames: parseStack(e.stack) } }],
    },
  };
  const header = { event_id: eventId, sent_at: now.toISOString(), dsn: dsn.dsn };
  return `${JSON.stringify(header)}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(event)}`;
}

export async function reportServerError(err: unknown, ctx: ErrorContext, fetcher: typeof fetch = fetch): Promise<boolean> {
  const dsn = parseDsn(process.env.SENTRY_DSN);
  if (!dsn) return false;
  try {
    const res = await fetcher(dsn.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${dsn.key}, sentry_client=sportsclub/1.0`,
      },
      body: buildEnvelope(err, ctx, dsn),
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false; // reporting must never break a request
  }
}

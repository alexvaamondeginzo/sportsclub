import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/core/env.server";

/**
 * Short signed tokens for links in e-mails that must work without
 * signing in (e.g. «Va / No va»). The token carries who it is for and
 * until when; the signature (HMAC-SHA256 with a key derived from the
 * server secret) stops anyone from making or changing one. It does not
 * hide what it carries, so it never carries more than ids.
 */
export type RsvpLink = { s: string; p: string; u: string; exp: number };

const key = () => createHmac("sha256", serverEnv().SUPABASE_SECRET_KEY).update("gnz:rsvp-link:v1").digest();
const b64 = (b: Buffer) => b.toString("base64url");

export function signRsvpLink(data: RsvpLink, k: Buffer = key()): string {
  const body = b64(Buffer.from(JSON.stringify(data)));
  return `${body}.${b64(createHmac("sha256", k).update(body).digest())}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The link's contents if the signature is right and it has not expired; otherwise null. */
export function readRsvpLink(token: unknown, now = Date.now(), k: Buffer = key()): RsvpLink | null {
  if (typeof token !== "string" || token.length > 400) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const want = createHmac("sha256", k).update(body).digest();
  const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const d = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<RsvpLink>;
    if (![d.s, d.p, d.u].every((x) => typeof x === "string" && UUID.test(x)) || typeof d.exp !== "number") return null;
    if (d.exp * 1000 < now) return null;
    return { s: d.s!, p: d.p!, u: d.u!, exp: d.exp };
  } catch {
    return null;
  }
}

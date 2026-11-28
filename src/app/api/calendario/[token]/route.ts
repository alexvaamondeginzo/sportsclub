import { connection } from "next/server";
import { createAdminClient } from "@/core/db/admin";
import { publicEnv } from "@/core/env";
import { buildIcs } from "@/modules/families/ics";

/**
 * A person's private calendar (Google, Apple, Outlook subscribe to it).
 * The secret is the token in the URL; only its hash is stored. A wrong or
 * replaced token gets 404, without saying whether it ever existed.
 */
export async function GET(_req: Request, { params }: RouteContext<"/api/calendario/[token]">) {
  await connection();
  const { token: raw } = await params;
  const token = raw.replace(/\.ics$/, "");
  if (!/^[0-9a-f]{64}$/.test(token)) return new Response("No encontrado", { status: 404 });
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("calendar_feed_events", { p_token: token });
  if (error) {
    console.error("calendar feed failed", { code: error.code });
    return new Response("No disponible", { status: 503 });
  }
  if (!data?.length) {
    // An empty but valid calendar would look the same as a wrong link; both say nothing.
    const { count } = await admin.from("calendar_feeds").select("id", { count: "exact", head: true }).eq("token_hash", await sha256(token));
    if (!count) return new Response("No encontrado", { status: 404 });
  }
  const first = data?.[0];
  const body = buildIcs({
    calendarName: first ? `${first.club_name}` : "Club",
    timezone: first?.timezone ?? "Atlantic/Canary",
    host: new URL(publicEnv().NEXT_PUBLIC_SITE_URL).host,
    events: data ?? [],
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="calendario.ics"',
      "Cache-Control": "private, max-age=900",
      "X-Robots-Tag": "noindex",
    },
  });
}

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

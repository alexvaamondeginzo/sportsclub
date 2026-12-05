import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

/**
 * The demo club the social-media videos are recorded in: «CD Ejemplo», a
 * football club with made-up people. Seeded only into the LOCAL stack that
 * the recordings workflow starts (never into a real project).
 */
export const OUT = "recordings";
export const PASSWORD = process.env.REC_PASSWORD ?? "";
export const DEMO = {
  slug: "cd-ejemplo",
  name: "CD Ejemplo",
  coach: { email: "javier.entrenador@demo.magma.test", name: "Javier Martín" },
  admin: { email: "marta.coordinadora@demo.magma.test", name: "Marta Ruiz" },
};
const KIDS = [
  ["Hugo", "García"], ["Lucía", "Martín"], ["Pablo", "Sánchez"], ["Martina", "López"], ["Álvaro", "Díaz"],
  ["Sara", "Moreno"], ["Daniel", "Romero"], ["Paula", "Navarro"], ["Adrián", "Torres"], ["Carla", "Ruiz"],
  ["Marcos", "Gil"], ["Elena", "Serrano"],
];

export type DemoIds = { clubId: string; sessionId: string; groupId: string };
export const readIds = (): DemoIds => JSON.parse(readFileSync(`${OUT}/demo.json`, "utf8"));

export default async function seedDemo() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret || !PASSWORD) throw new Error("recordings: Supabase env and REC_PASSWORD are required");
  if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) throw new Error(`recordings: refusing a non-local Supabase (${url})`);
  const db = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
  const must = <T,>(r: { data: T; error: { message: string } | null }, what: string): NonNullable<T> => {
    if (r.error || r.data == null) throw new Error(`recordings: ${what}: ${r.error?.message ?? "no data"}`);
    return r.data as NonNullable<T>;
  };

  const check = async (q: PromiseLike<{ error: { message: string } | null }>, what: string) => {
    const { error } = await q;
    if (error) throw new Error(`recordings: ${what}: ${error.message}`);
  };

  const users: Record<string, string> = {};
  for (const u of [DEMO.coach, DEMO.admin]) {
    const { data, error } = await db.auth.admin.createUser({ email: u.email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: u.name } });
    if (error) throw error;
    users[u.email] = data.user.id;
  }

  const club = must(await db.from("clubs").insert({ slug: DEMO.slug, name: DEMO.name, status: "active", sport: "futbol", timezone: "Europe/Madrid" }).select("id").single(), "club");
  await check(db.from("club_branding").insert({ club_id: club.id, display_name: DEMO.name }), "branding");
  await check(db.from("club_subscriptions").insert({ club_id: club.id, plan_key: "base", status: "active" }), "subscription");
  await check(db.from("club_members").insert({ club_id: club.id, user_id: users[DEMO.admin.email], role: "admin" }), "admin");
  const coach = must(await db.from("club_members").insert({ club_id: club.id, user_id: users[DEMO.coach.email], role: "coach" }).select("id").single(), "coach");

  const group = must(await db.from("groups").insert({ club_id: club.id, name: "Alevín A" }).select("id").single(), "group");
  await check(db.from("group_coaches").insert({ club_id: club.id, group_id: group.id, member_id: coach.id, is_lead: true }), "group coach");
  const players = must(
    await db.from("players").insert(KIDS.map(([first_name, last_name], i) => ({ club_id: club.id, first_name, last_name, birth_date: `2015-0${(i % 9) + 1}-1${i % 9}` }))).select("id"),
    "players",
  );
  await check(db.from("group_players").insert(players.map((p) => ({ club_id: club.id, group_id: group.id, player_id: p.id }))), "group players");

  // Today's training, starting in an hour: the one the coach takes attendance of.
  const start = new Date(Date.now() + 60 * 60_000);
  start.setUTCMinutes(0, 0, 0);
  const session = must(
    await db.from("training_sessions").insert({ club_id: club.id, group_id: group.id, starts_at: start.toISOString(), ends_at: new Date(start.getTime() + 90 * 60_000).toISOString() }).select("id").single(),
    "session",
  );

  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/demo.json`, JSON.stringify({ clubId: club.id, sessionId: session.id, groupId: group.id } satisfies DemoIds, null, 2));
}

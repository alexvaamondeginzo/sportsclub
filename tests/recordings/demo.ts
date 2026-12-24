import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

/**
 * The demo clubs the social-media videos are recorded in. All of them are
 * made up (names, crests, people); the cover photos are generated images of
 * empty sports grounds. Seeded only into the LOCAL stack that the recordings
 * workflow starts (never into a real project).
 *
 *   · CD Arenales (football): the club the tour walks through, with an
 *     admin, coaches, six teams, a player account and a live match.
 *   · CB Marea (basketball), Club Pádel Brisa (padel), CN Corales
 *     (swimming): only their home page, to show the sports.
 */
export const OUT = "recordings";
export const PASSWORD = process.env.REC_PASSWORD ?? "";
const ASSETS = "tests/recordings/assets";

export const DEMO = {
  slug: "cd-arenales",
  name: "CD Arenales",
  admin: { email: "marta.ruiz@demo.magma.test", name: "Marta Ruiz" },
  coach: { email: "javier.martin@demo.magma.test", name: "Javier Martín" },
  player: { email: "adrian.torres@demo.magma.test", name: "Adrián Torres" },
};

export const OTHER_CLUBS = [
  { slug: "cb-marea", name: "CB Marea", sport: "baloncesto", logo: "marea.png", cover: "baloncesto.webp", primary: "#6d28d9", secondary: "#1e1033", admin: { email: "laura.vidal@demo.magma.test", name: "Laura Vidal" }, groups: ["Junior masculino", "Cadete femenino", "Infantil mixto", "Minibasket"] },
  { slug: "padel-brisa", name: "Club Pádel Brisa", sport: "padel", logo: "brisa.png", cover: "padel.webp", primary: "#059669", secondary: "#052e22", admin: { email: "sergio.leon@demo.magma.test", name: "Sergio León" }, groups: ["Escuela de adultos", "Competición", "Menores iniciación"] },
  { slug: "cn-corales", name: "CN Corales", sport: "natacion", logo: "corales.png", cover: null, primary: "#0284c7", secondary: "#082f49", admin: { email: "elena.prieto@demo.magma.test", name: "Elena Prieto" }, groups: ["Máster", "Absoluto", "Infantil", "Alevín"] },
  // Only for the tutorials of each sport (Partidos/Competiciones).
  { slug: "cv-oleaje", name: "CV Oleaje", sport: "voleibol", logo: "oleaje.png", cover: null, primary: "#ea580c", secondary: "#431407", admin: { email: "nerea.soto@demo.magma.test", name: "Nerea Soto" }, groups: ["Juvenil femenino", "Cadete femenino", "Infantil mixto"] },
  { slug: "cr-titanes", name: "CR Titanes", sport: "rugby", logo: "titanes.png", cover: null, primary: "#16a34a", secondary: "#052e16", admin: { email: "ivan.rey@demo.magma.test", name: "Iván Rey" }, groups: ["Sénior", "Sub-18", "Sub-16"] },
  { slug: "cg-aurora", name: "CG Aurora", sport: "gimnasia", logo: "aurora.png", cover: null, primary: "#be185d", secondary: "#500724", admin: { email: "clara.nieto@demo.magma.test", name: "Clara Nieto" }, groups: ["Base", "Promoción", "Competición"] },
] as const;

const FIRST = ["Hugo", "Lucía", "Pablo", "Martina", "Álvaro", "Sara", "Daniel", "Paula", "Adrián", "Carla", "Marcos", "Elena", "Mario", "Noa", "Iker", "Vega", "Leo", "Alba", "Bruno", "Irene", "Diego", "Claudia", "Pedro", "Nerea", "Gonzalo", "Lola", "Rubén", "Aitana", "Óscar", "Julia", "Samuel", "Valeria", "Izan", "Carmen", "Raúl", "Ainhoa"];
const LAST = ["García", "Martín", "Sánchez", "López", "Díaz", "Moreno", "Romero", "Navarro", "Torres", "Ruiz", "Gil", "Serrano", "Castro", "Ortega", "Rubio", "Molina", "Delgado", "Ramos", "Vega", "Prieto", "Iglesias", "Cabrera", "Medina", "Herrera"];

// CD Arenales: team, category, birth year, lead coach (index into COACHES), size, fee.
const TEAMS = [
  { name: "Primer equipo", cat: "Sénior", year: 1998, coach: 0, size: 16, fee: 4000 },
  { name: "Juvenil A", cat: "Juvenil", year: 2008, coach: 1, size: 14, fee: 3800 },
  { name: "Cadete A", cat: "Cadete", year: 2011, coach: 2, size: 14, fee: 3500 },
  { name: "Infantil A", cat: "Infantil", year: 2013, coach: 3, size: 12, fee: 3500 },
  { name: "Alevín A", cat: "Alevín", year: 2015, coach: 0, size: 12, fee: 3000 },
  { name: "Benjamín B", cat: "Benjamín", year: 2017, coach: 3, size: 10, fee: 3000 },
];
const COACHES = [
  { email: DEMO.coach.email, name: DEMO.coach.name },
  { email: "nuria.campos@demo.magma.test", name: "Nuria Campos" },
  { email: "raul.ibanez@demo.magma.test", name: "Raúl Ibáñez" },
  { email: "silvia.mora@demo.magma.test", name: "Silvia Mora" },
];
const RIVALS = ["UD Costa Norte", "AD Vista Mar", "CF Las Palmeras", "CD Puerto Alto", "Atlético Faro", "UD San Roque"];

export type DemoIds = { clubId: string; sessionId: string; groupId: string; liveGameId: string; playedGameId: string; nextGameId: string; alevinId: string; playerId: string };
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
  const user = async (email: string, full_name: string) => {
    const { data, error } = await db.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name, tutorial_seen: true } });
    if (error) throw error;
    return data.user.id;
  };
  const stamp = () => String(Date.now()).slice(0, 13);
  const upload = async (clubId: string, kind: "logo" | "hero", file: string) => {
    const ext = file.split(".").pop()!;
    const path = `${clubId}/${kind}-${stamp()}.${ext === "webp" ? "webp" : "png"}`;
    const { error } = await db.storage.from("club-assets").upload(path, readFileSync(`${ASSETS}/${file}`), { contentType: ext === "webp" ? "image/webp" : "image/png", upsert: true });
    if (error) throw new Error(`recordings: upload ${file}: ${error.message}`);
    await new Promise((r) => setTimeout(r, 5));
    return path;
  };
  const makeClub = async (o: { slug: string; name: string; sport: string; logo: string; cover: string | null; primary: string; secondary: string }) => {
    const club = must(await db.from("clubs").insert({ slug: o.slug, name: o.name, status: "active", sport: o.sport, timezone: "Europe/Madrid" }).select("id").single(), `club ${o.slug}`);
    const logo = await upload(club.id, "logo", o.logo);
    await check(db.from("club_branding").insert({ club_id: club.id, display_name: o.name, logo_path: logo, primary_color: o.primary, secondary_color: o.secondary }), "branding");
    await check(db.from("club_subscriptions").insert({ club_id: club.id, plan_key: "base", status: "active" }), "subscription");
    if (o.cover) await check(db.from("club_sites").upsert({ club_id: club.id, hero_path: await upload(club.id, "hero", o.cover) }, { onConflict: "club_id" }), "cover");
    return club.id;
  };
  // Made-up names, none repeated.
  let n = 0;
  const used = new Set<string>();
  const person = () => {
    for (;;) {
      const first = FIRST[n % FIRST.length];
      const a = LAST[(n * 5 + Math.floor(n / FIRST.length)) % LAST.length];
      const b = LAST[(n * 7 + 3 + 2 * Math.floor(n / FIRST.length)) % LAST.length];
      n++;
      const key = `${first} ${a} ${b}`;
      if (a === b || used.has(key)) continue;
      used.add(key);
      return { first_name: first, last_name: `${a} ${b}` };
    }
  };
  const day = (offsetDays: number, hour: number, minute = 0) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offsetDays);
    d.setUTCHours(hour - 1, minute, 0, 0); // Madrid is UTC+1 in winter
    return d;
  };

  // ---------------------------------------------------------------- CD Arenales
  const clubId = await makeClub({ slug: DEMO.slug, name: DEMO.name, sport: "futbol", logo: "arenales.png", cover: "futbol.webp", primary: "#1d4ed8", secondary: "#0b1f4d" });
  const adminId = await user(DEMO.admin.email, DEMO.admin.name);
  await check(db.from("club_members").insert({ club_id: clubId, user_id: adminId, role: "admin" }), "admin");
  const coachMembers: string[] = [];
  for (const c of COACHES) {
    const id = await user(c.email, c.name);
    coachMembers.push(must(await db.from("club_members").insert({ club_id: clubId, user_id: id, role: "coach" }).select("id").single(), "coach").id);
  }
  const season = must(await db.from("seasons").insert({ club_id: clubId, name: "2026/27", starts_on: "2026-09-01", ends_on: "2027-06-30", is_current: true }).select("id").single(), "season");
  const venue = must(await db.from("venues").insert({ club_id: clubId, name: "Campo Municipal Los Arenales", address: "Avenida del Mar, 12" }).select("id").single(), "venue");
  // Two fields the families can book (tutorial of Reservas).
  await check(db.from("courts").insert([{ club_id: clubId, venue_id: venue.id, name: "Campo 1" }, { club_id: clubId, venue_id: venue.id, name: "Campo 2" }]), "courts");

  const groups: { id: string; team: (typeof TEAMS)[number]; players: string[] }[] = [];
  let playerAccountId = "";
  for (const [ti, t] of TEAMS.entries()) {
    // The club's sport already brings its categories; add only a missing one.
    const found = await db.from("categories").select("id").eq("club_id", clubId).ilike("name", t.cat).maybeSingle();
    const cat = found.data ?? must(await db.from("categories").insert({ club_id: clubId, name: t.cat, sort: 50 + ti }).select("id").single(), "category");
    const g = must(await db.from("groups").insert({ club_id: clubId, name: t.name, category_id: cat.id, season_id: season.id }).select("id").single(), "group");
    await check(db.from("group_coaches").insert({ club_id: clubId, group_id: g.id, member_id: coachMembers[t.coach], is_lead: true }), "group coach");
    const rows = Array.from({ length: t.size }, (_, i) => ({
      club_id: clubId,
      ...(ti === 0 && i === 0 ? { first_name: "Adrián", last_name: "Torres Medina" } : person()),
      birth_date: `${t.year + (i % 2)}-0${(i % 9) + 1}-1${i % 9}`,
      category_id: cat.id,
    }));
    const ps = must(await db.from("players").insert(rows).select("id"), "players");
    await check(db.from("group_players").insert(ps.map((p) => ({ club_id: clubId, group_id: g.id, player_id: p.id }))), "group players");
    groups.push({ id: g.id, team: t, players: ps.map((p) => p.id) });
    if (ti === 0) playerAccountId = ps[0].id;
  }

  // The player who signs in: Adrián, of the first team, with his card.
  const adrian = await user(DEMO.player.email, DEMO.player.name);
  await check(db.from("club_members").insert({ club_id: clubId, user_id: adrian, role: "player" }), "player member");
  await check(db.from("players").update({ user_id: adrian }).eq("id", playerAccountId), "player account");
  await check(db.from("player_cards").insert({ club_id: clubId, player_id: playerAccountId }), "player card");
  await check(
    db.from("consents").insert(["data_processing", "image_rights", "communications", "travel", "health", "stickers"].map((kind) => ({ club_id: clubId, player_id: playerAccountId, kind: kind as "data_processing", method: "app" as const, document_version: "2026-11-v1", granted_by: adrian }))),
    "consents",
  );

  // Training: this week and last, Monday/Wednesday/Friday-ish per team; past ones with attendance.
  const slots = [[17, 30], [18, 0], [18, 30], [19, 30], [20, 0], [20, 30]];
  let todaySession = "";
  const sessions: { club_id: string; group_id: string; starts_at: string; ends_at: string; venue_id: string; coach_member_id: string }[] = [];
  for (const [gi, g] of groups.entries()) {
    for (const off of [-9, -7, -5, -2, 0, 2, 4]) {
      if ((off + gi) % 2 !== 0 && off !== 0) continue;
      const [h, m] = slots[gi];
      const s = day(off, h, m);
      sessions.push({ club_id: clubId, group_id: g.id, starts_at: s.toISOString(), ends_at: new Date(s.getTime() + 90 * 60_000).toISOString(), venue_id: venue.id, coach_member_id: coachMembers[g.team.coach] });
    }
  }
  const created = must(await db.from("training_sessions").insert(sessions).select("id, group_id, starts_at"), "sessions");
  const now = Date.now();
  const attendance: { club_id: string; session_id: string; player_id: string; status: "present" | "absent" | "late" | "excused"; recorded_by: string }[] = [];
  for (const s of created) {
    const g = groups.find((x) => x.id === s.group_id)!;
    const start = new Date(s.starts_at).getTime();
    if (g.team.name === "Alevín A" && Math.abs(start - now) < 24 * 3600_000 && start > now - 3600_000) todaySession = s.id;
    if (start > now - 2 * 3600_000) continue;
    g.players.forEach((p, i) => attendance.push({ club_id: clubId, session_id: s.id, player_id: p, status: (i * 13 + start / 1e5) % 11 < 1 ? "absent" : (i * 7) % 13 === 0 ? "late" : "present", recorded_by: adminId }));
  }
  if (attendance.length) await check(db.from("attendance").insert(attendance), "attendance");
  if (!todaySession) {
    const alevin = groups.find((g) => g.team.name === "Alevín A")!;
    const s = new Date(now + 60 * 60_000);
    s.setUTCMinutes(0, 0, 0);
    todaySession = must(await db.from("training_sessions").insert({ club_id: clubId, group_id: alevin.id, starts_at: s.toISOString(), ends_at: new Date(s.getTime() + 90 * 60_000).toISOString(), venue_id: venue.id, coach_member_id: coachMembers[0] }).select("id").single(), "today").id;
  }

  // Three families already said their child will not come today (video 5).
  {
    const alevin = groups.find((g) => g.team.name === "Alevín A")!;
    await check(
      db.from("session_rsvps").insert([2, 6, 9].map((i) => ({ club_id: clubId, session_id: todaySession, player_id: alevin.players[i], response: "no" as const }))),
      "rsvps",
    );
  }

  // Matches: last weekend's results, one live now and next weekend's fixtures.
  const games = [];
  for (const [gi, g] of groups.entries()) {
    games.push({ club_id: clubId, group_id: g.id, opponent: RIVALS[gi], starts_at: day(-6 - (gi % 2), 10 + gi).toISOString(), is_home: gi % 2 === 0, place: gi % 2 === 0 ? "Campo Municipal Los Arenales" : null, competition: "Liga", status: "played" as const, score_for: [3, 2, 1, 4, 2, 5][gi], score_against: [1, 2, 0, 1, 3, 2][gi] });
    games.push({ club_id: clubId, group_id: g.id, opponent: RIVALS[(gi + 3) % RIVALS.length], starts_at: day(1 + (gi % 2), 10 + gi).toISOString(), is_home: gi % 2 === 1, place: gi % 2 === 1 ? "Campo Municipal Los Arenales" : null, competition: "Liga", status: "scheduled" as const, score_for: null, score_against: null });
  }
  const gameRows = must(await db.from("games").insert(games).select("id, group_id, status"), "games");
  const playedGameId = gameRows.find((r) => r.group_id === groups[0].id && r.status === "played")!.id;
  const nextGameId = gameRows.find((r) => r.group_id === groups[0].id && r.status === "scheduled")!.id;
  // Who scored in last weekend's games, for the statistics.
  const goals = [];
  for (const r of gameRows.filter((x) => x.status === "played")) {
    const gi = groups.findIndex((g) => g.id === r.group_id);
    const g = groups[gi];
    const n = [3, 2, 1, 4, 2, 5][gi];
    for (let k = 0; k < n; k++) goals.push({ club_id: clubId, game_id: r.id, kind: "score" as const, side: "for" as const, points: 1, minute: 8 + k * 17, player_id: g.players[(k * 3 + 2) % g.players.length], created_by: adminId });
  }
  if (goals.length) await check(db.from("game_events").insert(goals), "goals");
  const live = must(
    await db.from("games").insert({ club_id: clubId, group_id: groups[0].id, opponent: "UD Costa Norte", starts_at: new Date(now - 38 * 60_000).toISOString(), is_home: true, place: "Campo Municipal Los Arenales", competition: "Liga", status: "scheduled", live_started_at: new Date(now - 38 * 60_000).toISOString(), score_for: 1, score_against: 0, created_by: adminId }).select("id").single(),
    "live game",
  );
  await check(db.from("game_events").insert({ club_id: clubId, game_id: live.id, kind: "score", side: "for", points: 1, minute: 21, player_id: groups[0].players[4], created_by: adminId }), "live goal");

  // December fees: most paid.
  const period = `${new Date().getUTCFullYear()}-${String(new Date().getUTCMonth() + 1).padStart(2, "0")}-01`;
  for (const g of groups) {
    const fee = must(await db.from("fee_plans").insert({ club_id: clubId, name: `Cuota mensual ${g.team.name}`, amount_cents: g.team.fee }).select("id").single(), "fee");
    const charges = must(
      await db.from("charges").insert(g.players.map((p) => ({ club_id: clubId, player_id: p, fee_plan_id: fee.id, period, kind: "membership_fee" as const, description: "Cuota de diciembre", amount_cents: g.team.fee, due_on: period.replace(/01$/, "05") }))).select("id"),
      "charges",
    );
    const paid = charges.slice(0, Math.ceil(charges.length * 0.82));
    await check(db.from("payments").insert(paid.map((c, i) => ({ club_id: clubId, charge_id: c.id, amount_cents: g.team.fee, method: i % 3 ? ("bank_transfer" as const) : ("cash" as const), recorded_by: adminId }))), "payments");
  }

  // What families and players see in their tutorials: news from the club,
  // clothes to order and an old injury of Adrián (his evaluation is
  // published by his coach in tutplayer: the service role cannot score).
  {
    const a = must(
      await db.from("announcements").insert({ club_id: clubId, author_id: adminId, title: "Cena de Navidad del club", body: "El sábado 20 celebramos la cena de Navidad en el local social a las 21:00. Apuntaos antes del jueves con vuestro entrenador. ¡Os esperamos!", published_at: new Date(now - 26 * 3600_000).toISOString() }).select("id").single(),
      "announcement",
    );
    await check(db.from("announcement_targets").insert({ club_id: clubId, announcement_id: a.id, kind: "club" }), "announcement target");
    await check(
      db.from("shop_products").insert([
        { club_id: clubId, name: "Sudadera del club", description: "Azul marino con el escudo bordado", price_cents: 3200, sizes: ["8", "10", "12", "14", "S", "M", "L", "XL"], personalization: false },
        { club_id: clubId, name: "Chándal de paseo", description: "Chaqueta y pantalón", price_cents: 4500, sizes: ["8", "10", "12", "14", "S", "M", "L"], personalization: true },
      ]),
      "shop products",
    );
    const day0 = (d: number) => new Date(now + d * 86400_000).toISOString().slice(0, 10);
    await check(db.from("injuries").insert({ club_id: clubId, player_id: playerAccountId, kind: "muscle", body_part: "Isquiotibial derecho", happened_on: day0(-40), expected_return_on: day0(-25), returned_on: day0(-24), created_by: adminId }), "injury");
  }

  // ---------------------------------------------------------------- the other sports
  for (const o of OTHER_CLUBS) {
    const id = await makeClub({ ...o, cover: o.cover });
    const a = await user(o.admin.email, o.admin.name);
    await check(db.from("club_members").insert({ club_id: id, user_id: a, role: "admin" }), `${o.slug} admin`);
    const c = await user(`entrenador.${o.slug}@demo.magma.test`, "Equipo técnico");
    await check(db.from("club_members").insert({ club_id: id, user_id: c, role: "coach" }), `${o.slug} coach`);
    for (const name of o.groups) {
      const g = must(await db.from("groups").insert({ club_id: id, name }).select("id").single(), "group");
      const ps = must(await db.from("players").insert(Array.from({ length: 10 }, (_, i) => ({ club_id: id, ...person(), birth_date: `20${10 + (i % 6)}-03-1${i % 9}` }))).select("id"), "players");
      await check(db.from("group_players").insert(ps.map((p) => ({ club_id: id, group_id: g.id, player_id: p.id }))), "group players");
      const s = day(0, 19);
      await check(db.from("training_sessions").insert({ club_id: id, group_id: g.id, starts_at: s.toISOString(), ends_at: new Date(s.getTime() + 60 * 60_000).toISOString() }), "session");
    }
  }

  mkdirSync(OUT, { recursive: true });
  writeFileSync(
    `${OUT}/demo.json`,
    JSON.stringify({ clubId, sessionId: todaySession, groupId: groups[4].id, liveGameId: live.id, playedGameId, nextGameId, alevinId: groups.find((g) => g.team.name === "Alevín A")!.id, playerId: playerAccountId } satisfies DemoIds, null, 2),
  );
}

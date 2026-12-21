#!/usr/bin/env node
/**
 * Builds the in-app tutorials from the capture recordings (tests/recordings/cap*.rec.ts).
 *
 *   node scripts/tutorials.mjs <captures dir>
 *
 * <captures dir> holds what the «Recordings» workflow publishes: <take>/NNNN.jpg
 * and <take>.json for each take. For each tutorial it writes
 * public/tutorials/<id>/NN.webp (one per screen) and tutorial.json: one step
 * per highlighted part, with its box fitted to what is drawn on the screen and
 * the same margin on every side.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const TUTORIALS = {
  "directiva-inicio": ["cap-admin-inicio", "Inicio", "Directiva"],
  "directiva-jugadores": ["cap-admin-jugadores", "Jugadores", "Directiva"],
  "directiva-entrenamientos": ["cap-admin-entrenamientos", "Entrenamientos", "Directiva"],
  "directiva-partidos": ["cap-admin-partidos", "Partidos", "Directiva"],
  "directiva-pagos": ["cap-admin-pagos", "Pagos", "Directiva"],
  "directiva-avisos": ["cap-admin-avisos", "Avisos", "Directiva"],
  "directiva-fotos": ["cap-admin-fotos", "Fotos", "Directiva"],
  "directiva-tienda": ["cap-admin-tienda", "Tienda", "Directiva"],
  "directiva-reservas": ["cap-admin-reservas", "Reservas", "Directiva"],
  "directiva-equipo": ["cap-admin-equipo", "Equipo", "Directiva"],
  "directiva-panel": ["cap-admin-panel", "Panel del club", "Directiva"],
  "directiva-ajustes": ["cap-admin-ajustes", "Ajustes del club", "Directiva"],
  "entrenador-inicio": ["cap-coach-inicio", "Inicio", "Entrenador"],
  "entrenador-jugadores": ["cap-coach-jugadores", "Jugadores", "Entrenador"],
  "entrenador-entrenamientos": ["cap-coach-entrenamientos", "Entrenamientos", "Entrenador"],
  "entrenador-partidos": ["cap-coach-partidos", "Partidos", "Entrenador"],
  "entrenador-avisos": ["cap-coach-avisos", "Avisos", "Entrenador"],
  "entrenador-fotos": ["cap-coach-fotos", "Fotos", "Entrenador"],
  "familia-inicio": ["cap-player-inicio", "Inicio", "Jugador y familia"],
  "familia-misemana": ["cap-player-misemana", "Mi semana", "Jugador y familia"],
  "familia-seguimiento": ["cap-player-seguimiento", "Seguimiento", "Jugador y familia"],
  "familia-entrenamientos": ["cap-player-entrenamientos", "Entrenamientos", "Jugador y familia"],
  "familia-partidos": ["cap-player-partidos", "Partidos", "Jugador y familia"],
  "familia-pagos": ["cap-player-pagos", "Pagos", "Jugador y familia"],
  "familia-avisos": ["cap-player-avisos", "Avisos", "Jugador y familia"],
  "familia-fotos": ["cap-player-fotos", "Fotos", "Jugador y familia"],
  "familia-tienda": ["cap-player-tienda", "Tienda", "Jugador y familia"],
  "familia-reservas": ["cap-player-reservas", "Reservas", "Jugador y familia"],
  "familia-proteccion": ["cap-player-proteccion", "Protección y ayuda", "Jugador y familia"],
  "baloncesto-partidos": ["cap-sport-cb-marea", "Partidos", "Baloncesto"],
  "voleibol-partidos": ["cap-sport-cv-oleaje", "Partidos", "Voleibol"],
  "rugby-partidos": ["cap-sport-cr-titanes", "Partidos", "Rugby"],
  "natacion-competiciones": ["cap-sport-cn-corales", "Competiciones", "Natación"],
  "gimnasia-competiciones": ["cap-sport-cg-aurora", "Competiciones", "Gimnasia"],
  "padel-torneos": ["cap-sport-padel-brisa", "Torneos", "Pádel"],
};

const W = 390; // CSS px of the phone screen
const H = 844;
const PAD = 6; // margin between the highlight and what it surrounds, the same on every side
const NAV_TOP = 776; // the app's bottom bar on a phone: what lies under it cannot be seen
const HEADER = 60; // the app's floating top bar on a phone

/** Fits a box to what is drawn inside it: the letters, the button, the field. */
function fit(px, iw, ih, k, b) {
  const x0 = Math.max(0, b.x), y0 = Math.max(0, b.y);
  const x1 = Math.min(W, b.x + b.w), y1 = Math.min(H, b.y + b.h);
  const orig = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  if (orig.w < 4 || orig.h < 4) return orig;
  const R = (ax, ay, bx, by) => [Math.max(0, Math.round(ax * k)), Math.max(0, Math.round(ay * k)), Math.min(iw, Math.round(bx * k)), Math.min(ih, Math.round(by * k))];
  const at = (x, y) => (y * iw + x) * 3;

  // The background is the colour just around the box.
  const out = R(x0 - 10, y0 - 10, x1 + 10, y1 + 10), inn = R(x0 - 3, y0 - 3, x1 + 3, y1 + 3);
  const sur = [[], [], []];
  for (let y = out[1]; y < out[3]; y += 2)
    for (let x = out[0]; x < out[2]; x += 2) {
      if (x >= inn[0] && x < inn[2] && y >= inn[1] && y < inn[3]) continue;
      const i = at(x, y);
      sur[0].push(px[i]); sur[1].push(px[i + 1]); sur[2].push(px[i + 2]);
    }
  const med = (a) => (a.length ? a.sort((p, q) => p - q)[a.length >> 1] : 11);
  const bg = sur.map(med);

  const S = R(x0 - 2, y0 - 6, x1 + 2, y1 + 6);
  const rows = new Map(), cols = new Map();
  for (let y = S[1]; y < S[3]; y++)
    for (let x = S[0]; x < S[2]; x++) {
      const i = at(x, y);
      if (Math.max(Math.abs(px[i] - bg[0]), Math.abs(px[i + 1] - bg[1]), Math.abs(px[i + 2] - bg[2])) > 34) {
        rows.set(y, (rows.get(y) ?? 0) + 1);
        cols.set(x, (cols.get(x) ?? 0) + 1);
      }
    }
  const ys = [...rows].filter(([, n]) => n >= 3).map(([y]) => y).sort((a, b) => a - b);
  const xs = [...cols].filter(([, n]) => n >= 3).map(([x]) => x).sort((a, b) => a - b);
  if (ys.length < 3 || xs.length < 3) return orig;
  let t = { x: xs[0] / k, y: ys[0] / k, w: (xs.at(-1) + 1 - xs[0]) / k, h: (ys.at(-1) + 1 - ys[0]) / k };

  // Nothing found worth the name: keep the element's own box.
  if (t.w < 30 || t.h < 10 || t.w * t.h < 0.12 * orig.w * orig.h) return orig;
  // Small things (a button, a box to tick, a short text) are measured exactly when captured: their box stays.
  if (orig.w <= 200 && orig.h <= 70) return orig;
  // Over a photo everything looks drawn: there the box is not grown.
  const spread = Math.max(...sur.map((a) => (a.length ? a[Math.floor(a.length * 0.9)] - a[Math.floor(a.length * 0.1)] : 0)));
  if (spread > 40) return t;
  // No edge may cut through letters: each side moves out while the line just beyond it has something
  // drawn, until there are 2 px of empty space (a field's label right above it, the tail of a «g»…).
  const has = (fromX, toX, fromY, toY) => {
    let n = 0;
    for (let y = fromY; y < toY; y++)
      for (let x = fromX; x < toX; x++) {
        const i = at(x, y);
        if (Math.max(Math.abs(px[i] - bg[0]), Math.abs(px[i + 1] - bg[1]), Math.abs(px[i + 2] - bg[2])) > 34 && ++n >= 3) return true;
      }
    return false;
  };
  let [ax0, ay0, ax1, ay1] = [Math.round(t.x * k), Math.round(t.y * k), Math.round((t.x + t.w) * k), Math.round((t.y + t.h) * k)];
  const reach = Math.round(30 * k), gap = Math.round(2 * k);
  const grow = (get, set, line, dir, limit) => {
    let empty = 0;
    for (let v = get() + (dir < 0 ? -1 : 0), steps = 0; steps < reach && v >= 0 && v < limit; v += dir, steps++) {
      if (line(v)) {
        set(dir < 0 ? v : v + 1);
        empty = 0;
      } else if (++empty >= gap) break;
    }
  };
  grow(() => ay0, (v) => (ay0 = v), (y) => has(ax0, ax1, y, y + 1), -1, ih);
  grow(() => ay1, (v) => (ay1 = v), (y) => has(ax0, ax1, y, y + 1), 1, ih);
  grow(() => ax0, (v) => (ax0 = v), (x) => has(x, x + 1, ay0, ay1), -1, iw);
  grow(() => ax1, (v) => (ax1 = v), (x) => has(x, x + 1, ay0, ay1), 1, iw);
  t = { x: ax0 / k, y: ay0 / k, w: (ax1 - ax0) / k, h: (ay1 - ay0) / k };

  // The app's floating bar covers the top of the screen: a block running under it is highlighted from below the bar.
  if (t.y < HEADER && t.y + t.h > HEADER + 30) t = { ...t, y: HEADER, h: t.y + t.h - HEADER };
  return t;
}

/**
 * The margin around a box: PAD, or less if something else is drawn closer than
 * that on any side (a label just above), so the highlight never runs over it.
 * The same on all four sides.
 */
function margin(px, iw, ih, k, b) {
  const at = (x, y) => (y * iw + x) * 3;
  // Background: the colour just outside the box, at the farthest distance looked at.
  const ring = [];
  for (let x = Math.round(b.x * k); x < Math.round((b.x + b.w) * k); x += 3) {
    const y = Math.round((b.y - PAD - 1) * k);
    if (y >= 0 && x >= 0 && x < iw) ring.push(at(x, y));
  }
  const ref = ring.length ? ring[ring.length >> 1] : null;
  if (ref === null) return PAD;
  const bg = [px[ref], px[ref + 1], px[ref + 2]];
  const drawn = (x0, x1, y0, y1) => {
    let n = 0;
    for (let y = Math.max(0, y0); y < Math.min(ih, y1); y++)
      for (let x = Math.max(0, x0); x < Math.min(iw, x1); x++) {
        const i = at(x, y);
        if (Math.max(Math.abs(px[i] - bg[0]), Math.abs(px[i + 1] - bg[1]), Math.abs(px[i + 2] - bg[2])) > 34 && ++n >= 3) return true;
      }
    return false;
  };
  const X0 = Math.round(b.x * k), X1 = Math.round((b.x + b.w) * k), Y0 = Math.round(b.y * k), Y1 = Math.round((b.y + b.h) * k);
  let free = PAD;
  for (let d = 1; d <= PAD; d++) {
    const s = Math.round(d * k), e = Math.round((d + 1) * k);
    if (drawn(X0, X1, Y0 - e, Y0 - s) || drawn(X0, X1, Y1 + s, Y1 + e) || drawn(X0 - e, X0 - s, Y0, Y1) || drawn(X1 + s, X1 + e, Y0, Y1)) {
      free = d - 1;
      break;
    }
  }
  return Math.max(2, free);
}

const pad = (b, m) => {
  const x = Math.max(1, b.x - m), y = Math.max(1, b.y - m);
  const r = Math.min(W - 1, b.x + b.w + m), d = Math.min(H - 1, b.y + b.h + m);
  return [x / W, y / H, (r - x) / W, (d - y) / H].map((v) => Math.round(v * 10000) / 10000);
};

const dir = process.argv[2];
if (!dir) {
  console.error("Uso: node scripts/tutorials.mjs <carpeta de capturas>");
  process.exit(1);
}
const outRoot = path.join(process.cwd(), "public/tutorials");
const report = [];
for (const [id, [take, section, profile]] of Object.entries(TUTORIALS)) {
  const jsonPath = path.join(dir, `${take}.json`);
  if (!existsSync(jsonPath)) {
    report.push(`${id}: falta ${take}.json`);
    continue;
  }
  const data = JSON.parse(readFileSync(jsonPath, "utf8"));
  const out = path.join(outRoot, id);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const steps = [];
  for (const [n, shot] of data.shots.entries()) {
    const src = path.join(dir, take, `${String(n).padStart(4, "0")}.jpg`);
    const { data: px, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const k = info.width / W;
    const image = `${String(n + 1).padStart(2, "0")}.webp`;
    await sharp(src).resize({ width: 780 }).webp({ quality: 80 }).toFile(path.join(out, image));
    for (const c of shot.callouts) {
      let box = c.box ? fit(px, info.width, info.height, k, c.box) : null;
      if (box && box.y + box.h - Math.max(box.y, NAV_TOP) > box.h / 2) box = null;
      steps.push({ image, title: shot.title, text: c.text, box: box ? pad(box, margin(px, info.width, info.height, k, box)) : null });
    }
  }
  writeFileSync(path.join(out, "tutorial.json"), JSON.stringify({ section, profile, steps }, null, 1) + "\n");
  const missing = data.missing?.length ? ` · sin señalar: ${data.missing.join(" | ")}` : "";
  report.push(`${id}: ${data.shots.length} pantallas, ${steps.length} pasos${missing}`);
}
console.log(report.join("\n"));

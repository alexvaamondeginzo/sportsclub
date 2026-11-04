/**
 * Player import: turns the rows of a CSV or Excel sheet into validated
 * players, row by row, so the screen can show what will be saved and
 * what needs fixing before anything is written. Pure functions only.
 */
import { playerFieldsSchema } from "./schemas";
import type { z } from "zod";

export const IMPORT_COLUMNS = [
  { key: "firstName", header: "Nombre", example: "Lucía" },
  { key: "lastName", header: "Apellidos", example: "Pérez Gil" },
  { key: "birthDate", header: "Fecha de nacimiento", example: "02/03/2014" },
  { key: "contactEmail", header: "Correo", example: "familia.perez@ejemplo.es" },
  { key: "contactPhone", header: "Teléfono", example: "600 000 000" },
  { key: "category", header: "Categoría", example: "Sub-13" },
  { key: "level", header: "Nivel", example: "Iniciación" },
  { key: "joinedOn", header: "Fecha de alta", example: "01/09/2026" },
] as const;

export const MAX_IMPORT_ROWS = 500;

type ColumnKey = (typeof IMPORT_COLUMNS)[number]["key"];
export type RawRow = Partial<Record<ColumnKey, string>>;
export type ImportedPlayer = z.infer<typeof playerFieldsSchema>;
export type ImportRow =
  | { line: number; ok: true; player: ImportedPlayer; label: string; duplicate: boolean; notes: string[] }
  | { line: number; ok: false; label: string; errors: string[] };

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const HEADER_ALIASES: Record<string, ColumnKey> = Object.fromEntries(
  [
    ...IMPORT_COLUMNS.map((c) => [normalize(c.header), c.key] as const),
    ["nombre del jugador", "firstName"],
    ["apellido", "lastName"],
    ["nacimiento", "birthDate"],
    ["fecha nacimiento", "birthDate"],
    ["email", "contactEmail"],
    ["correo electronico", "contactEmail"],
    ["telefono de contacto", "contactPhone"],
    ["movil", "contactPhone"],
    ["alta", "joinedOn"],
  ].map(([k, v]) => [normalize(k), v as ColumnKey]),
);

/** Minimal RFC 4180 parser; detects ";" (Spanish Excel) or "," as separator. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/** Maps a sheet (first row = headers) to raw rows keyed by column. */
export function rowsFromSheet(sheet: ReadonlyArray<ReadonlyArray<unknown>>): { rows: RawRow[]; missing: string[]; unknown: string[] } {
  const [header = [], ...body] = sheet;
  const keys = header.map((h) => HEADER_ALIASES[normalize(String(h ?? ""))]);
  const unknown = header.filter((_, i) => !keys[i]).map((h) => String(h ?? "")).filter(Boolean);
  const missing = IMPORT_COLUMNS.filter((c) => (c.key === "firstName" || c.key === "lastName") && !keys.includes(c.key)).map((c) => c.header);
  const rows = body.map((cells) => {
    const r: RawRow = {};
    keys.forEach((k, i) => {
      if (!k) return;
      const v = cells[i];
      const text = v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? "").trim();
      if (text) r[k] = text;
    });
    return r;
  });
  return { rows, missing, unknown };
}

/** Accepts 02/03/2014, 2/3/2014, 02-03-2014 and 2014-03-02. Returns ISO or null. */
export function parseDate(value: string | undefined): string | null | undefined {
  if (!value) return undefined;
  const v = value.trim();
  let y: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  const es = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (es) [d, m, y] = [Number(es[1]), Number(es[2]), Number(es[3])];
  else return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

type Named = { id: string; name: string };
type Existing = { first_name: string; last_name: string; birth_date: string | null };

export function validateImport(
  rows: ReadonlyArray<RawRow>,
  catalogs: { categories: ReadonlyArray<Named>; levels: ReadonlyArray<Named> },
  existing: ReadonlyArray<Existing>,
): ImportRow[] {
  const byName = (list: ReadonlyArray<Named>) => new Map(list.map((x) => [normalize(x.name), x.id]));
  const cats = byName(catalogs.categories);
  const levels = byName(catalogs.levels);
  const key = (f: string, l: string, b?: string | null) => `${normalize(f)}|${normalize(l)}|${b ?? ""}`;
  const seen = new Set(existing.map((p) => key(p.first_name, p.last_name, p.birth_date)));

  return rows.map((raw, i) => {
    const line = i + 2; // row 1 is the header
    const label = [raw.firstName, raw.lastName].filter(Boolean).join(" ") || `Fila ${line}`;
    const errors: string[] = [];
    const notes: string[] = [];

    const birthDate = parseDate(raw.birthDate);
    if (birthDate === null) errors.push(`Fecha de nacimiento no válida: «${raw.birthDate}». Usa DD/MM/AAAA.`);
    const joinedOn = parseDate(raw.joinedOn);
    if (joinedOn === null) errors.push(`Fecha de alta no válida: «${raw.joinedOn}». Usa DD/MM/AAAA.`);

    let categoryId: string | undefined;
    if (raw.category) {
      categoryId = cats.get(normalize(raw.category));
      if (!categoryId) errors.push(`La categoría «${raw.category}» no existe en el club. Créala en Ajustes o corrige el nombre.`);
    }
    let levelId: string | undefined;
    if (raw.level) {
      levelId = levels.get(normalize(raw.level));
      if (!levelId) errors.push(`El nivel «${raw.level}» no existe en el club. Créalo en Ajustes o corrige el nombre.`);
    }

    const parsed = playerFieldsSchema.safeParse({
      firstName: raw.firstName,
      lastName: raw.lastName,
      birthDate: birthDate ?? undefined,
      contactEmail: raw.contactEmail,
      contactPhone: raw.contactPhone,
      categoryId,
      levelId,
      joinedOn: joinedOn ?? undefined,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = IMPORT_COLUMNS.find((c) => c.key === issue.path[0])?.header ?? String(issue.path[0]);
        errors.push(`${field}: ${issue.message}`);
      }
    }
    if (errors.length > 0 || !parsed.success) return { line, ok: false, label, errors };

    const k = key(parsed.data.firstName, parsed.data.lastName, parsed.data.birthDate);
    const duplicate = seen.has(k);
    if (duplicate) notes.push("Ya hay un jugador con este nombre y fecha de nacimiento: no se importará.");
    seen.add(k);
    return { line, ok: true, player: parsed.data, label, duplicate, notes };
  });
}

export function templateCsv(): string {
  const head = IMPORT_COLUMNS.map((c) => c.header).join(";");
  const example = IMPORT_COLUMNS.map((c) => c.example).join(";");
  return `﻿${head}\r\n${example}\r\n`;
}

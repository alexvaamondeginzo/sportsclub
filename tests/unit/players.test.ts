import { describe, expect, it } from "vitest";
import { ageOn, suggestedCategories } from "@/modules/players/catalog";
import { applyFilters, readFilters } from "@/modules/players/filters";
import { parseCsv, parseDate, rowsFromSheet, templateCsv, validateImport } from "@/modules/players/import";

const CATS = { categories: [{ id: "11111111-1111-4111-8111-111111111111", name: "Sub-13" }], levels: [{ id: "22222222-2222-4222-8222-222222222222", name: "Iniciación" }] };

describe("ages and categories", () => {
  it("counts whole years, birthday included", () => {
    expect(ageOn("2014-03-02", new Date(2026, 2, 1))).toBe(11);
    expect(ageOn("2014-03-02", new Date(2026, 2, 2))).toBe(12);
  });

  it("suggests the categories whose range includes the age", () => {
    const cats = [
      { id: "a", name: "Sub-11", min_age: 9, max_age: 10, active: true },
      { id: "b", name: "Sub-13", min_age: 11, max_age: 12, active: true },
      { id: "c", name: "Antigua", min_age: 11, max_age: 12, active: false },
      { id: "d", name: "Adultos", min_age: 18, max_age: null, active: true },
    ];
    expect(suggestedCategories("2014-03-02", cats, new Date(2026, 5, 1)).map((c) => c.id)).toEqual(["b"]);
    expect(suggestedCategories("1990-01-01", cats, new Date(2026, 5, 1)).map((c) => c.id)).toEqual(["d"]);
    expect(suggestedCategories(null, cats)).toEqual([]);
  });
});

describe("CSV and dates", () => {
  it("reads Spanish Excel CSV: semicolons, quotes, BOM and CRLF", () => {
    expect(parseCsv('﻿Nombre;Apellidos\r\n"Ana; María";"Pérez ""la rápida"""\r\n\r\n')).toEqual([
      ["Nombre", "Apellidos"],
      ["Ana; María", 'Pérez "la rápida"'],
    ]);
    expect(parseCsv("Nombre,Apellidos\nLuis,Gil")).toEqual([["Nombre", "Apellidos"], ["Luis", "Gil"]]);
  });

  it("accepts DD/MM/AAAA and ISO dates and rejects impossible ones", () => {
    expect(parseDate("02/03/2014")).toBe("2014-03-02");
    expect(parseDate("2/3/2014")).toBe("2014-03-02");
    expect(parseDate("2014-03-02")).toBe("2014-03-02");
    expect(parseDate("31/02/2014")).toBeNull();
    expect(parseDate("marzo")).toBeNull();
    expect(parseDate("")).toBeUndefined();
  });

  it("the template round-trips through the parser", () => {
    const { rows, missing, unknown } = rowsFromSheet(parseCsv(templateCsv()));
    expect(missing).toEqual([]);
    expect(unknown).toEqual([]);
    expect(rows[0].firstName).toBe("Lucía");
  });
});

describe("validateImport", () => {
  const sheet = [
    ["Nombre", "Apellidos", "Fecha de nacimiento", "Categoría", "Nivel", "Correo"],
    ["Lucía", "Pérez", "02/03/2014", "sub-13", "INICIACION", "familia@ejemplo.es"],
    ["Mateo", "Rey", "31/02/2014", "", "", ""],
    ["Ana", "", "", "Sub-99", "", "no-es-correo"],
    ["Bruno", "Sur", "", "", "", ""],
    ["Lucía", "Pérez", "02/03/2014", "", "", ""],
  ];

  it("marks each row as ready, duplicate or with errors, in plain Spanish", () => {
    const { rows } = rowsFromSheet(sheet);
    const out = validateImport(rows, CATS, [{ first_name: "bruno", last_name: "SUR", birth_date: null }]);
    expect(out.map((r) => r.line)).toEqual([2, 3, 4, 5, 6]);
    const [lucia, mateo, ana, bruno, again] = out;
    expect(lucia.ok && !lucia.duplicate && lucia.player.categoryId === CATS.categories[0].id && lucia.player.levelId === CATS.levels[0].id).toBe(true);
    expect(!mateo.ok && mateo.errors[0]).toMatch(/Fecha de nacimiento no válida/);
    expect(!ana.ok && ana.errors.join(" ")).toMatch(/Sub-99.*no existe/);
    expect(!ana.ok && ana.errors.join(" ")).toMatch(/Apellidos/);
    expect(!ana.ok && ana.errors.join(" ")).toMatch(/Correo/);
    expect(bruno.ok && bruno.duplicate).toBe(true); // already in the club (accents and case ignored)
    expect(again.ok && again.duplicate).toBe(true); // repeated inside the file
  });

  it("reports missing required columns", () => {
    expect(rowsFromSheet([["Nombre"], ["Ana"]]).missing).toEqual(["Apellidos"]);
  });

  it("takes Excel dates (Date cells)", () => {
    const { rows } = rowsFromSheet([["Nombre", "Apellidos", "Fecha de nacimiento"], ["Ana", "Gil", new Date(Date.UTC(2013, 6, 20))]]);
    const [r] = validateImport(rows, CATS, []);
    expect(r.ok && r.player.birthDate).toBe("2013-07-20");
  });
});

describe("player filters", () => {
  const rows = [
    { first_name: "Lucía", last_name: "Pérez", status: "active", category_id: "c1", level_id: null, group_ids: ["g1"] },
    { first_name: "Mateo", last_name: "Rey", status: "left", category_id: null, level_id: "l1", group_ids: [] },
    { first_name: "Iker", last_name: "Paz", status: "trial", category_id: "c1", level_id: null, group_ids: ["g1"] },
  ];
  it("defaults to active players and those on trial, and searches without accents", () => {
    expect(applyFilters(rows, readFilters({})).map((r) => r.first_name)).toEqual(["Lucía", "Iker"]);
    expect(applyFilters(rows, readFilters({ estado: "trial" })).map((r) => r.first_name)).toEqual(["Iker"]);
    expect(applyFilters(rows, readFilters({ q: "lucia perez" }))).toHaveLength(1);
    expect(applyFilters(rows, readFilters({ estado: "all", categoria: "none" })).map((r) => r.first_name)).toEqual(["Mateo"]);
    expect(applyFilters(rows, readFilters({ grupo: "g1" }))).toHaveLength(2);
    expect(readFilters({ estado: "hack" }).status).toBe("current");
  });
});

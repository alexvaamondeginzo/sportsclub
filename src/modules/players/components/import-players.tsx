"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { FormMessage } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/core/errors/result";
import { importPlayers } from "../actions";
import { MAX_IMPORT_ROWS, parseCsv, rowsFromSheet, validateImport, type ImportRow } from "../import";

type Catalogs = { categories: { id: string; name: string }[]; levels: { id: string; name: string }[] };
type Existing = { first_name: string; last_name: string; birth_date: string | null }[];

/**
 * Read a CSV or Excel file in the browser, show what will be saved and
 * what needs fixing, and only then send the valid rows to the server
 * (which validates them again).
 */
export function ImportPlayers({ slug, catalogs, existing }: { slug: string; catalogs: Catalogs; existing: Existing }) {
  const inputId = useId();
  const [fileName, setFileName] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [result, setResult] = useState<ActionResult<{ count: number }> | null>(null);
  const [pending, start] = useTransition();

  async function onFile(file: File | undefined) {
    setRows(null);
    setResult(null);
    setProblem(null);
    if (!file) return;
    setFileName(file.name);
    try {
      let sheet: unknown[][];
      if (/\.xlsx$/i.test(file.name)) {
        const { readSheet } = await import("read-excel-file/browser");
        sheet = (await readSheet(file)) as unknown[][];
      } else if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
        sheet = parseCsv(await file.text());
      } else {
        setProblem("Usa un archivo .xlsx (Excel) o .csv. Si tienes un .xls antiguo, ábrelo y guárdalo como .xlsx.");
        return;
      }
      const { rows: raw, missing } = rowsFromSheet(sheet);
      if (missing.length > 0) {
        setProblem(`Faltan las columnas ${missing.join(" y ")}. Usa la plantilla o pon esos títulos en la primera fila.`);
        return;
      }
      if (raw.length === 0) {
        setProblem("El archivo no tiene filas con jugadores debajo de los títulos.");
        return;
      }
      if (raw.length > MAX_IMPORT_ROWS) {
        setProblem(`El archivo tiene ${raw.length} filas. Divide el archivo: como máximo ${MAX_IMPORT_ROWS} jugadores por importación.`);
        return;
      }
      setRows(validateImport(raw, catalogs, existing));
    } catch {
      setProblem("No se ha podido leer el archivo. Comprueba que no está protegido con contraseña y que es un Excel o CSV válido.");
    }
  }

  const ready = (rows ?? []).filter((r): r is Extract<ImportRow, { ok: true }> => r.ok && !r.duplicate);
  const errors = (rows ?? []).filter((r) => !r.ok);
  const dupes = (rows ?? []).filter((r) => r.ok && r.duplicate);

  function save() {
    start(async () => {
      const res = await importPlayers({ slug, players: ready.map((r) => r.player) });
      setResult(res);
      if (res.ok) setRows(null);
    });
  }

  return (
    <div className="grid gap-10">
      <div className="panel grid gap-5 p-6 sm:p-10">
        <label htmlFor={inputId} className="display text-3xl">
          Elige el archivo
        </label>
        <input
          id={inputId}
          type="file"
          accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => onFile(e.target.files?.[0])}
          className="text-base file:mr-5 file:cursor-pointer file:border-0 file:bg-foreground file:px-6 file:py-3 file:font-display file:text-lg file:font-bold file:text-background file:uppercase hover:file:bg-foreground/85"
        />
        <p className="text-sm text-muted-foreground">
          Excel (.xlsx) o CSV. Primera fila con los títulos de la plantilla; solo Nombre y Apellidos son obligatorios.{" "}
          <a href={`/club/${slug}/gestion/jugadores/import/template`} download className="underline decoration-muted-foreground underline-offset-4 hover:decoration-foreground">
            Descargar plantilla
          </a>
        </p>
      </div>

      {problem ? (
        <p role="alert" className="px-4 py-3 text-destructive shadow-[inset_2px_0_0_var(--destructive)]">
          {problem}
        </p>
      ) : null}
      <FormMessage state={result} />
      {result?.ok ? (
        <div>
          <Button asChild>
            <Link href={`/club/${slug}/gestion/jugadores`}>Ver jugadores</Link>
          </Button>
        </div>
      ) : null}

      {rows ? (
        <section aria-labelledby="t-preview" className="grid gap-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h2 id="t-preview" className="text-[clamp(2rem,4vw,3rem)]">
                Vista previa
              </h2>
              <p className="mt-2 text-muted-foreground">
                {fileName}: {ready.length} listos para importar
                {dupes.length ? `, ${dupes.length} ya existen` : ""}
                {errors.length ? `, ${errors.length} con errores` : ""}.
              </p>
            </div>
            <Button type="button" onClick={save} disabled={pending || ready.length === 0}>
              {pending ? "Importando…" : ready.length === 1 ? "Importar 1 jugador" : `Importar ${ready.length} jugadores`}
            </Button>
          </div>
          {errors.length ? (
            <p className="max-w-3xl text-muted-foreground">
              Las filas con errores no se importan. Corrígelas en el archivo y vuelve a cargarlo, o impórtalas después.
            </p>
          ) : null}
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[640px] text-[15px]">
              <thead>
                <tr className="border-b border-input">
                  <th className="display px-3 pb-2 text-left text-base text-muted-foreground">Fila</th>
                  <th className="display px-3 pb-2 text-left text-base text-muted-foreground">Jugador</th>
                  <th className="display px-3 pb-2 text-left text-base text-muted-foreground">Resultado</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.line} className="border-b border-border align-top">
                    <td className="px-3 py-4 tabular-nums text-muted-foreground">{r.line}</td>
                    <td className="px-3 py-4 font-medium">{r.label}</td>
                    <td className="px-3 py-4">
                      {r.ok ? (
                        r.duplicate ? (
                          <span className="text-muted-foreground">{r.notes[0]}</span>
                        ) : (
                          <span>Listo</span>
                        )
                      ) : (
                        <ul className="grid gap-1 text-destructive">
                          {r.errors.map((e) => (
                            <li key={e}>{e}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

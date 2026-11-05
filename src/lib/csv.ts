/**
 * One CSV cell (semicolon-separated, as Excel in Spanish expects).
 * Text that a spreadsheet would run as a formula (=, +, -, @, tab, CR)
 * gets a leading apostrophe, so a player called "=HYPERLINK(…)" stays
 * text when the treasurer opens the file (CSV/formula injection).
 * Numbers are left alone so amounts like "-5,00" still add up.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const csvRow = (values: unknown[]) => values.map(csvCell).join(";");

/** File body with BOM (so Excel reads UTF-8 accents) and CRLF line ends. */
export const csvFile = (header: string[], rows: string[]) => `﻿${header.join(";")}\r\n${rows.join("\r\n")}\r\n`;

import { describe, expect, it } from "vitest";
import { csvCell, csvFile, csvRow } from "@/lib/csv";

describe("CSV exports", () => {
  it("neutralises formulas so spreadsheets do not run them", () => {
    expect(csvCell('=HYPERLINK("http://x","clic")')).toBe(`"'=HYPERLINK(""http://x"",""clic"")"`);
    expect(csvCell("+34 600")).toBe("'+34 600");
    expect(csvCell("@sum")).toBe("'@sum");
    expect(csvCell("-cmd")).toBe("'-cmd");
  });

  it("keeps ordinary values and numbers as they are", () => {
    expect(csvCell("Pérez, Lucía")).toBe("Pérez, Lucía");
    expect(csvCell("-5,00")).toBe("-5,00");
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(null)).toBe("");
    expect(csvCell("a;b")).toBe('"a;b"');
    expect(csvRow(["a", 1, null])).toBe("a;1;");
    expect(csvFile(["A", "B"], ["1;2"])).toBe("﻿A;B\r\n1;2\r\n");
  });
});

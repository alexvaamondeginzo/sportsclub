import { z } from "zod";

const n = z.coerce.number();

/** What public.institution_report() returns. -1 in a cell means «menos de 3» (hidden on purpose). */
export const institutionReportSchema = z.object({
  from: z.string(),
  to: z.string(),
  clubs_count: n,
  players: z.object({
    total: n,
    female: n,
    male: n,
    other_or_unknown: n,
    adapted: n,
    minors: n,
    joined: n,
    left: n,
    by_age: z.array(z.object({ band: z.string(), total: n, female: n, male: n })),
    by_sport: z.array(z.object({ sport: z.string(), clubs: n, total: n, female: n, male: n })),
    by_municipality: z.array(z.object({ municipality: z.string(), total: n, female: n })),
  }),
  staff: z.object({ coaches: n, certificates_valid: n, clubs_with_delegate: n }),
  activity: z.object({ sessions: n, hours: n, attendance_rate: n.nullable() }),
  competition: z.object({ games: n, meets: n, tournaments: n }),
  clubs: z.array(
    z.object({
      name: z.string(),
      sport: z.string(),
      linked_at: z.string(),
      players: n,
      female: n,
      sessions: n,
      coaches: n,
      certificates_valid: n,
      has_delegate: z.boolean(),
    }),
  ),
  subsidy: z.array(z.object({ name: z.string(), cents: n, count: n, invoices_missing: n })).nullable(),
});
export type InstitutionReport = z.infer<typeof institutionReportSchema>;

/** A count as shown: -1 is «menos de 3». */
export const shown = (v: number) => (v === -1 ? "<3" : v.toLocaleString("es-ES"));

/** Percentage of a count that may be hidden. */
export const shownPct = (part: number, total: number) => (part === -1 || total <= 0 ? "—" : `${Math.round((part / total) * 100)} %`);

/** The calendar year so far, the previous year, or the school year (Sept–June). */
export type InstitutionPeriod = { key: string; label: string; from: string; to: string };

export function institutionPeriods(today: string): InstitutionPeriod[] {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const schoolStart = m >= 9 ? y : y - 1;
  return [
    { key: "curso", label: `Curso ${schoolStart}/${String(schoolStart + 1).slice(2)}`, from: `${schoolStart}-09-01`, to: `${schoolStart + 1}-06-30` },
    { key: "anio", label: `Año ${y}`, from: `${y}-01-01`, to: `${y}-12-31` },
    { key: "anterior", label: `Año ${y - 1}`, from: `${y - 1}-01-01`, to: `${y - 1}-12-31` },
  ];
}

export function pickInstitutionPeriod(today: string, wanted: unknown): InstitutionPeriod {
  const all = institutionPeriods(today);
  return all.find((p) => p.key === wanted) ?? all[0];
}

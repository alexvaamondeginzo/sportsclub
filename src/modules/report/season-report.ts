import { z } from "zod";

const n = z.coerce.number();
const count = z.object({ category: z.string(), total: n, female: n, male: n, other: n, unknown: n });

/** What public.season_report() returns (validated: the page never trusts a shape). */
export const seasonReportSchema = z.object({
  from: z.string(),
  to: z.string(),
  players: z.object({
    total: n,
    female: n,
    male: n,
    other: n,
    unknown: n,
    adapted: n,
    minors: n,
    joined: n,
    left: n,
    by_category: z.array(count),
    by_municipality: z.array(z.object({ municipality: z.string(), total: n })),
  }),
  staff: z.object({ people: n, coaches: n, certificates_valid: n, training: n }),
  activity: z.object({
    groups: n,
    sessions: n,
    hours: n,
    attendance_records: n,
    attendance_rate: n.nullable(),
    coach_hours: n,
  }),
  competition: z.object({
    games: n,
    won: n,
    drawn: n,
    lost: n,
    meets: n,
    meet_athletes: n,
    podiums: n,
    tournaments: n,
    matches: n,
  }),
  protection: z.object({ has_delegate: z.boolean(), has_protocol: z.boolean(), data_consent: n, image_consent: n }),
  economy: z
    .object({
      income_cents: n,
      income: z.array(z.object({ kind: z.string(), cents: n })),
      expenses_cents: n,
      expenses: z.array(z.object({ category: z.string(), cents: n, count: n })),
      invoices_missing: n,
      subsidy_lines: z.array(z.object({ line: z.string(), cents: n, count: n })),
    })
    .nullable(),
});
export type SeasonReport = z.infer<typeof seasonReportSchema>;

export const pct = (part: number, total: number) => (total > 0 ? `${Math.round((part / total) * 100)} %` : "—");

import { average, type Criterion } from "../catalog";

/** A small table of the scores term by term (shared by coaches and families). */
export function EvaluationHistory({
  criteria,
  rows,
  showStatus = true,
}: {
  criteria: Criterion[];
  rows: { label: string; scores: Record<string, number>; status?: string }[];
  showStatus?: boolean;
}) {
  if (!rows.length) return <p className="text-muted-foreground">Todavía no hay evaluaciones.</p>;
  return (
    <div className="overflow-x-auto">
      <table className={rows.length > 3 ? "w-full min-w-[36rem] border-collapse text-left" : "w-full border-collapse text-left"}>
        <thead>
          <tr className="border-b border-border text-sm text-muted-foreground uppercase">
            <th className="py-2 pr-4 font-semibold">Criterio</th>
            {rows.map((r) => (
              <th key={r.label} className="px-2 py-2 text-center font-semibold">
                {r.label}
                {showStatus && r.status === "draft" ? <span className="block text-xs normal-case">borrador</span> : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {criteria.map((c) => (
            <tr key={c.key} className="border-b border-border">
              <th scope="row" className="py-3 pr-4 font-medium">
                {c.label}
              </th>
              {rows.map((r, i) => {
                const v = r.scores[c.key];
                const prev = i > 0 ? rows[i - 1].scores[c.key] : undefined;
                const trend = v !== undefined && prev !== undefined ? (v > prev ? "▲" : v < prev ? "▼" : "") : "";
                return (
                  <td key={r.label} className="px-2 py-3 text-center tabular-nums">
                    {v ?? "—"}
                    {trend ? (
                      <span className={trend === "▲" ? "ml-1 text-xs text-primary" : "ml-1 text-xs text-destructive"} aria-label={trend === "▲" ? "sube" : "baja"}>
                        {trend}
                      </span>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <th scope="row" className="py-3 pr-4 font-semibold">
              Media
            </th>
            {rows.map((r) => (
              <td key={r.label} className="figure px-2 py-3 text-center text-xl tabular-nums">
                {String(average(r.scores) ?? "—").replace(".", ",")}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

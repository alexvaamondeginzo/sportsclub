/** Building blocks of the printable reports (club memoria, institution panel). */

export function Figures({ items }: { items: [string, string, string?][] }) {
  return (
    <dl className="figures print:border-black">
      {items.map(([k, v, sub]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className="figure figure-value">{v}</dd>
          {sub ? <dd>{sub}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

export function Table({ head, rows, numeric }: { head: string[]; rows: (string | number)[][]; numeric?: number[] }) {
  return (
    <div className="max-w-4xl overflow-x-auto">
      <table className="w-full text-left">
        <thead className="text-sm text-muted-foreground">
          <tr className="border-b border-border">
            {head.map((h, i) => (
              <th key={h} className={`py-3 pr-4 font-normal ${numeric?.includes(i) ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-border">
              {r.map((c, j) => (
                <td key={j} className={`py-3 pr-4 ${numeric?.includes(j) ? "text-right tabular-nums" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Building blocks of the printable reports (club memoria, institution panel). */

export function Figures({ items }: { items: [string, string, string?][] }) {
  return (
    <dl className="grid grid-cols-2 border-y border-border lg:grid-cols-4 print:border-black">
      {items.map(([k, v, sub]) => (
        <div key={k} className="grid gap-1 border-b border-border py-6 pr-4 odd:border-r lg:border-b-0 lg:border-r lg:last:border-r-0 [&:not(:first-child)]:lg:pl-8 even:pl-4 lg:even:pl-8">
          <dt className="text-sm text-muted-foreground">{k}</dt>
          <dd className="figure text-[clamp(1.75rem,3.5vw,3rem)]">{v}</dd>
          {sub ? <dd className="text-sm text-muted-foreground">{sub}</dd> : null}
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

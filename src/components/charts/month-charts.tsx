import { cn } from "@/lib/utils";

/**
 * Small month-by-month charts drawn on the server, without libraries.
 * Colours come from the theme tokens, so they follow dark and light mode.
 * Each mark carries a <title> (the browser shows it on hover) and every
 * chart has the same figures as a hidden table for screen readers.
 */

export type MonthPoint = { month: string; value: number | null };

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «2026-03-01» → «mar»; January also carries the year so the turn of the year reads. */
export function monthLabel(iso: string, withYear = false): string {
  const [y, m] = iso.split("-").map(Number);
  const name = MONTHS[(m ?? 1) - 1] ?? "";
  return withYear || m === 1 ? `${name} ${String(y).slice(2)}` : name;
}

function Frame({ title, headline, note, children, table }: { title: string; headline: string; note?: string; children: React.ReactNode; table: React.ReactNode }) {
  return (
    <figure className="panel grid content-start gap-5 pt-6">
      <figcaption className="grid gap-1">
        <span className="text-sm text-muted-foreground">{title}</span>
        <span className="figure text-4xl">{headline}</span>
        {note ? <span className="text-sm text-muted-foreground">{note}</span> : null}
      </figcaption>
      {children}
      {table}
    </figure>
  );
}

function Axis({ points }: { points: MonthPoint[] }) {
  return (
    <div className="grid text-center text-[0.7rem] text-muted-foreground" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }} aria-hidden>
      {points.map((p, i) => (
        <span key={p.month} className={cn("truncate", i % 2 === 1 && "max-sm:invisible")}>
          {MONTHS[Number(p.month.slice(5, 7)) - 1]}
        </span>
      ))}
    </div>
  );
}

function SrTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: (string | number)[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c} scope="col">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={String(r[0])}>
            {r.map((v, i) => (i === 0 ? <th key={i} scope="row">{v}</th> : <td key={i}>{v}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** One line over the months, the last value named at its end. */
export function MonthLine({ title, points, format = String, note }: { title: string; points: MonthPoint[]; format?: (n: number) => string; note?: string }) {
  const values = points.map((p) => p.value ?? 0);
  const max = Math.max(1, ...values);
  const min = Math.min(...values);
  const floor = Math.max(0, min - (max - min) * 0.5);
  const span = Math.max(1, max - floor);
  const W = 100;
  const H = 40;
  const step = W / points.length;
  const xy = values.map((v, i) => [step * (i + 0.5), H - ((v - floor) / span) * (H - 4) - 2] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const last = values.at(-1) ?? 0;
  return (
    <Frame
      title={title}
      headline={format(last)}
      note={note}
      table={<SrTable caption={title} columns={["Mes", title]} rows={points.map((p) => [monthLabel(p.month, true), format(p.value ?? 0)])} />}
    >
      <div className="grid gap-2" aria-hidden>
        <div className="relative h-36">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <line x1="0" x2={W} y1={H} y2={H} stroke="var(--border)" vectorEffect="non-scaling-stroke" />
            <path d={line} fill="none" stroke="var(--foreground)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}>
            {points.map((p, i) => {
              const top = `${(xy[i]![1] / H) * 100}%`;
              const end = i === points.length - 1;
              return (
                <div key={p.month} className="group relative" title={`${monthLabel(p.month, true)}: ${format(p.value ?? 0)}`}>
                  <span
                    className={cn(
                      "absolute left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground ring-2 ring-background",
                      end ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                    )}
                    style={{ top }}
                  />
                </div>
              );
            })}
          </div>
        </div>
        <Axis points={points} />
      </div>
    </Frame>
  );
}

/** One bar per month; months with no data leave a gap, not a zero. */
export function MonthBars({
  title,
  points,
  format = String,
  max: fixedMax,
  note,
  headline,
}: {
  title: string;
  points: MonthPoint[];
  format?: (n: number) => string;
  max?: number;
  note?: string;
  headline?: string;
}) {
  const max = fixedMax ?? Math.max(1, ...points.map((p) => p.value ?? 0));
  const lastKnown = [...points].reverse().find((p) => p.value != null);
  return (
    <Frame
      title={title}
      headline={headline ?? (lastKnown?.value != null ? format(lastKnown.value) : "—")}
      note={note}
      table={<SrTable caption={title} columns={["Mes", title]} rows={points.map((p) => [monthLabel(p.month, true), p.value == null ? "Sin datos" : format(p.value)])} />}
    >
      <div className="grid gap-2" aria-hidden>
        <div className="grid h-36 items-end gap-[2px] border-b border-border" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}>
          {points.map((p, i) => (
            <div key={p.month} className="flex h-full items-end justify-center" title={`${monthLabel(p.month, true)}: ${p.value == null ? "sin datos" : format(p.value)}`}>
              {p.value != null ? (
                <span
                  className={cn("block w-full max-w-6 rounded-t-[4px] hover:opacity-80", i === points.length - 1 ? "bg-primary" : "bg-foreground/35")}
                  style={{ height: `${Math.max(2, (p.value / max) * 100)}%` }}
                />
              ) : null}
            </div>
          ))}
        </div>
        <Axis points={points} />
      </div>
    </Frame>
  );
}

/** Two bars per month: what was billed (outlined) and what came in (filled). */
export function MonthPairs({
  title,
  points,
  format = String,
  labels,
  headline,
  note,
}: {
  title: string;
  points: { month: string; a: number; b: number }[];
  format?: (n: number) => string;
  labels: [string, string];
  headline: string;
  note?: string;
}) {
  const max = Math.max(1, ...points.flatMap((p) => [p.a, p.b]));
  return (
    <Frame
      title={title}
      headline={headline}
      note={note}
      table={<SrTable caption={title} columns={["Mes", ...labels]} rows={points.map((p) => [monthLabel(p.month, true), format(p.a), format(p.b)])} />}
    >
      <div className="grid gap-2" aria-hidden>
        <div className="grid h-36 items-end gap-[2px] border-b border-border" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}>
          {points.map((p) => (
            <div key={p.month} className="flex h-full items-end justify-center gap-[2px]" title={`${monthLabel(p.month, true)}: ${labels[0].toLowerCase()} ${format(p.a)}, ${labels[1].toLowerCase()} ${format(p.b)}`}>
              <span className="block w-full max-w-3 rounded-t-[4px] shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]" style={{ height: `${p.a ? Math.max(2, (p.a / max) * 100) : 0}%` }} />
              <span className="block w-full max-w-3 rounded-t-[4px] bg-primary" style={{ height: `${p.b ? Math.max(2, (p.b / max) * 100) : 0}%` }} />
            </div>
          ))}
        </div>
        <Axis points={points.map((p) => ({ month: p.month, value: null }))} />
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <span className="size-3 rounded-[3px] shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]" />
            {labels[0]}
          </li>
          <li className="flex items-center gap-2">
            <span className="size-3 rounded-[3px] bg-primary" />
            {labels[1]}
          </li>
        </ul>
      </div>
    </Frame>
  );
}

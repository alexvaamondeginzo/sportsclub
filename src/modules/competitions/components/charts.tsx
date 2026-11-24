import { cn } from "@/lib/utils";
import { OUTCOME_LABELS, OUTCOME_SHORT, outcome, type Outcome } from "../stats";

/** Colores de los resultados: victoria naranja MAGMA, empate gris, derrota rojo apagado. */
const OUTCOME_COLOR: Record<Outcome, string> = { win: "var(--primary)", draw: "#8e8e93", loss: "#e5534b" };

/** Barras horizontales: una por jugador, de mayor a menor. Sin librerías, se pinta en el servidor. */
export function BarList({
  title,
  rows,
  unit,
  empty = "Todavía no hay datos.",
}: {
  title: string;
  rows: { label: string; value: number }[];
  unit?: string;
  empty?: string;
}) {
  const data = rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  const max = Math.max(1, ...data.map((r) => r.value));
  return (
    <figure className="panel grid content-start gap-4 p-6">
      <figcaption className="display text-2xl">{title}</figcaption>
      {data.length === 0 ? (
        <p className="text-muted-foreground">{empty}</p>
      ) : (
        <ol className="grid gap-2.5">
          {data.map((r) => (
            <li key={r.label} className="grid grid-cols-[minmax(6rem,10rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
              <span className="truncate">{r.label}</span>
              <span className="h-3 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span className="block h-full rounded-full bg-primary" style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
              <span className="figure min-w-10 text-right text-lg">
                {r.value}
                {unit ? <span className="ml-0.5 text-xs text-muted-foreground">{unit}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      )}
    </figure>
  );
}

/** Las últimas jornadas como fichas V / E / D. */
export function FormChips({ form, className }: { form: Outcome[]; className?: string }) {
  if (form.length === 0) return null;
  return (
    <ol className={cn("flex gap-1.5", className)} aria-label="Últimos resultados">
      {form.map((o, i) => (
        <li
          key={i}
          title={OUTCOME_LABELS[o]}
          className="display grid size-8 place-items-center rounded-md text-base text-black"
          style={{ background: OUTCOME_COLOR[o] }}
        >
          <span aria-hidden>{OUTCOME_SHORT[o]}</span>
          <span className="sr-only">{OUTCOME_LABELS[o]}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Temporada partido a partido: barras de diferencia de goles (arriba
 * victoria, abajo derrota), en orden de fecha.
 */
export function SeasonChart({
  games,
  label,
}: {
  games: { id: string; opponent: string; score_for: number; score_against: number; dateLabel: string }[];
  label: string;
}) {
  if (games.length === 0) return null;
  const W = 640;
  const H = 200;
  const mid = H / 2;
  const maxDiff = Math.max(1, ...games.map((g) => Math.abs(g.score_for - g.score_against)));
  const slot = W / games.length;
  const bar = Math.min(36, slot * 0.6);
  return (
    <figure className="panel grid gap-4 p-6">
      <figcaption className="display text-2xl">{label}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${label}: ${games.length} partidos`}>
        <line x1={0} x2={W} y1={mid} y2={mid} stroke="currentColor" strokeOpacity={0.25} />
        {games.map((g, i) => {
          const o = outcome(g);
          const diff = g.score_for - g.score_against;
          const h = o === "draw" ? 4 : (Math.abs(diff) / maxDiff) * (mid - 12);
          const x = i * slot + (slot - bar) / 2;
          const y = diff >= 0 ? mid - Math.max(h, 4) : mid;
          return (
            <g key={g.id}>
              <title>{`${g.dateLabel} · ${g.opponent}: ${g.score_for}–${g.score_against} (${OUTCOME_LABELS[o]})`}</title>
              <rect x={x} y={y} width={bar} height={Math.max(h, 4)} rx={3} fill={OUTCOME_COLOR[o]} />
            </g>
          );
        })}
      </svg>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        {(["win", "draw", "loss"] as const).map((o) => (
          <span key={o} className="inline-flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-sm" style={{ background: OUTCOME_COLOR[o] }} />
            {OUTCOME_LABELS[o]}
          </span>
        ))}
        <span>· La altura es la diferencia de goles.</span>
      </p>
    </figure>
  );
}

/** Evolución de las marcas de una prueba (la mejor marca, arriba). */
export function MarkTrend({ points, kind }: { points: { label: string; value: number; text: string }[]; kind: "time" | "distance" | "score" }) {
  if (points.length < 2) return null;
  const W = 320;
  const H = 90;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  // Mejor marca arriba en los dos casos.
  const y = (v: number) => 10 + (kind === "time" ? (v - min) / span : (max - v) / span) * (H - 20);
  const x = (i: number) => 10 + (i / (points.length - 1)) * (W - 20);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-20 w-full max-w-sm" role="img" aria-label={`Evolución: ${points.map((p) => p.text).join(", ")}`}>
      <path d={path} fill="none" stroke="var(--primary)" strokeWidth={2} />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.value)} r={3.5} fill="var(--primary)">
          <title>{`${p.label}: ${p.text}`}</title>
        </circle>
      ))}
    </svg>
  );
}

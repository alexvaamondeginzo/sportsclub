"use client";

import { useState } from "react";
import { Check, Link2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Practice as PracticeData, Tutorial } from "@/modules/tutorials/chapters";

type Words = Tutorial["words"];
type Props = { words: Words; onDone: () => void };

/**
 * The parts of the app to try inside the tutorial. They look and answer like
 * the real screens, with made-up people, and save nothing.
 */
export function Practice({ data, ...p }: Props & { data: PracticeData }) {
  switch (data.kind) {
    case "explore":
      return <Explore cards={data.cards} onDone={p.onDone} />;
    case "open":
      return <Open rows={data.rows} target={data.target} onDone={p.onDone} />;
    case "search":
      return <SearchPlayer {...p} />;
    case "invite":
      return <Invite {...p} />;
    case "schedule":
      return <Schedule {...p} />;
    case "attendance":
      return <Attendance {...p} />;
    case "callup":
      return <CallUp {...p} />;
    case "live":
      return <Live {...p} />;
    case "payments":
      return <Payments {...p} />;
    case "announce":
      return <Announce {...p} />;
    case "evaluate":
      return <Evaluate {...p} />;
    case "absence":
      return <Absence {...p} />;
    case "vote":
      return <Vote {...p} />;
    case "book":
      return <Book {...p} />;
  }
}

const Chip = ({ on, ...props }: { on: boolean } & React.ComponentProps<"button">) => (
  <button type="button" aria-pressed={on} {...props} className={cn("chip min-h-10", on && "chip-on", props.className)} />
);

const Name = ({ children }: { children: React.ReactNode }) => <span className="display block truncate text-xl">{children}</span>;

function Detail({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid animate-in gap-2 border-l-2 border-primary pl-4 fade-in-0 slide-in-from-top-1">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Explore({ cards, onDone }: { cards: { name: string; text: string }[]; onDone: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set());
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap gap-2">
        {cards.map((c, i) => (
          <Chip
            key={c.name}
            on={open === i}
            onClick={() => {
              setOpen(i);
              setSeen((s) => new Set(s).add(i));
              onDone();
            }}
          >
            {c.name}
            {seen.has(i) && open !== i ? <Check aria-label="visto" className="size-4 text-primary" strokeWidth={3} /> : null}
          </Chip>
        ))}
      </div>
      <p className="min-h-20 border-l-2 border-primary pl-4 text-lg leading-snug" aria-live="polite">
        {open === null ? <span className="text-muted-foreground">Aquí verás para qué sirve.</span> : cards[open].text}
      </p>
    </div>
  );
}

function Open({ rows, target, onDone }: { rows: { title: string; sub: string; right: string; detail: [string, string][] }[]; target: number; onDone: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <ul className="border-t border-border">
      {rows.map((r, i) => (
        <li key={r.title} className="border-b border-border">
          <button
            type="button"
            aria-expanded={open === i}
            className="flex w-full items-center justify-between gap-4 py-4 text-left"
            onClick={() => {
              setOpen(open === i ? null : i);
              if (i === target) onDone();
            }}
          >
            <span className="min-w-0">
              <Name>{r.title}</Name>
              <span className="text-sm text-muted-foreground">{r.sub}</span>
            </span>
            <span className="display shrink-0 text-lg text-muted-foreground">{r.right}</span>
          </button>
          {open === i ? (
            <div className="pb-5">
              <Detail rows={r.detail} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

const PLAYERS = [
  { name: "Cabrera Ruiz, Leo", cat: "Infantil", age: 13 },
  { name: "Díaz Rubio, Aitana", cat: "Alevín", age: 11 },
  { name: "García Vega, Valeria", cat: "Infantil", age: 13 },
  { name: "Herrera Navarro, Rubén", cat: "Cadete", age: 15 },
];
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function SearchPlayer({ onDone }: Props) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Todas");
  const [open, setOpen] = useState<string | null>(null);
  const list = PLAYERS.filter((p) => plain(p.name).includes(plain(q.trim())) && (cat === "Todas" || p.cat === cat));
  return (
    <div className="grid gap-4">
      <label className="relative block">
        <span className="sr-only">Buscar jugador</span>
        <Search aria-hidden className="absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o apellidos" className="pl-7" autoComplete="off" />
      </label>
      <div className="flex flex-wrap gap-2">
        {["Todas", "Alevín", "Infantil", "Cadete"].map((c) => (
          <Chip key={c} on={cat === c} onClick={() => setCat(c)}>
            {c}
          </Chip>
        ))}
      </div>
      <ul className="border-t border-border">
        {list.map((p) => (
          <li key={p.name} className="border-b border-border">
            <button
              type="button"
              aria-expanded={open === p.name}
              className="flex w-full items-center justify-between gap-4 py-3 text-left"
              onClick={() => {
                setOpen(open === p.name ? null : p.name);
                if (p.name.endsWith("Leo")) onDone();
              }}
            >
              <Name>{p.name}</Name>
              <span className="shrink-0 text-sm text-muted-foreground">
                {p.cat}, {p.age} años
              </span>
            </button>
            {open === p.name ? (
              <div className="pb-4">
                <Detail rows={[["Emergencia", "Marta, 600 000 000"], ["Alergias", "Frutos secos"], ["Reconocimiento médico", "Caduca en 20 días"]]} />
              </div>
            ) : null}
          </li>
        ))}
        {list.length === 0 ? <li className="py-4 text-muted-foreground">No hay nadie con ese nombre.</li> : null}
      </ul>
    </div>
  );
}

const ROLES = [
  { name: "Entrenador", sees: ["Sus jugadores", "Pasar lista", "Convocatorias", "Avisos"], not: "Las cuotas del club" },
  { name: "Familia", sees: ["Los entrenamientos de su hijo o hija", "Sus recibos", "Avisos", "Fotos"], not: "Datos de otros jugadores" },
  { name: "Administrador", sees: ["Todo el club", "Cuotas", "Equipo", "Ajustes"], not: null },
];

function Invite({ onDone }: Props) {
  const [role, setRole] = useState(0);
  const [sent, setSent] = useState(false);
  const r = ROLES[role];
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap gap-2">
        {ROLES.map((x, i) => (
          <Chip
            key={x.name}
            on={role === i}
            onClick={() => {
              setRole(i);
              setSent(false);
            }}
          >
            {x.name}
          </Chip>
        ))}
      </div>
      <ul className="grid min-h-36 content-start gap-2" aria-live="polite">
        {r.sees.map((s) => (
          <li key={s} className="flex items-center gap-3">
            <Check aria-label="Ve" className="size-4 shrink-0 text-primary" strokeWidth={3} />
            {s}
          </li>
        ))}
        {r.not ? (
          <li className="flex items-center gap-3 text-muted-foreground">
            <X aria-label="No ve" className="size-4 shrink-0" strokeWidth={3} />
            {r.not}
          </li>
        ) : null}
      </ul>
      {sent ? (
        <p className="flex animate-in items-center gap-3 border border-border px-4 py-3 fade-in-0">
          <Link2 aria-hidden className="size-4 shrink-0 text-primary" />
          <span className="truncate">Enlace de {r.name.toLowerCase()} creado</span>
        </p>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setSent(true);
            onDone();
          }}
        >
          Crear invitación
        </Button>
      )}
    </div>
  );
}

const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie"];

function Schedule({ onDone }: Props) {
  const [days, setDays] = useState<number[]>([]);
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-5 gap-1.5">
        {DAYS.map((d, i) => (
          <Chip
            key={d}
            on={days.includes(i)}
            className="px-0"
            onClick={() => {
              const next = days.includes(i) ? days.filter((x) => x !== i) : [...days, i];
              setDays(next);
              if (next.length >= 2) onDone();
            }}
          >
            {d}
          </Chip>
        ))}
      </div>
      <div className="grid gap-1.5" role="img" aria-label={`Calendario: ${days.length * 3} entrenamientos en tres semanas`}>
        {[1, 2, 3].map((w) => (
          <div key={w} className="grid grid-cols-5 gap-1.5">
            {DAYS.map((d, i) => (
              <div key={d} className="grid h-14 place-items-center ring-1 ring-border">
                {days.includes(i) ? <span className="display grid size-full animate-in place-items-center bg-primary text-primary-foreground duration-300 zoom-in-75">17:30</span> : null}
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">Tres semanas del calendario</p>
    </div>
  );
}

const STATUSES = ["Presente", "Tarde", "Justificado", "Ausente"];

function Attendance({ onDone }: Props) {
  const people = ["Díaz Rubio, Aitana", "García Vega, Valeria", "Herrera Navarro, Rubén"];
  const [marks, setMarks] = useState([2, 0, 0]);
  const [state, setState] = useState<"editing" | "saved" | "hint">("editing");
  return (
    <div className="grid gap-5">
      <ul className="border-t border-border">
        {people.map((p, i) => (
          <li key={p} className="grid gap-2 border-b border-border py-3">
            <span>
              <Name>{p}</Name>
              {i === 0 ? <span className="text-sm text-muted-foreground">La familia avisó de que no venía</span> : null}
            </span>
            <span role="group" aria-label={`Asistencia de ${p}`} className="grid grid-cols-4 gap-1">
              {STATUSES.map((s, n) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={marks[i] === n}
                  onClick={() => {
                    setMarks((m) => m.map((v, k) => (k === i ? n : v)));
                    setState("editing");
                  }}
                  className={cn("display h-11 text-[clamp(0.8rem,3.9vw,0.95rem)] transition-colors", marks[i] === n ? "bg-foreground text-background" : "text-muted-foreground ring-1 ring-border hover:text-foreground")}
                >
                  {s}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        disabled={state === "saved"}
        onClick={() => {
          if (marks[2] !== 3) return setState("hint");
          setState("saved");
          onDone();
        }}
      >
        {state === "saved" ? "Lista guardada" : "Guardar lista"}
      </Button>
      {state === "hint" ? <p role="status">Te falta marcar a Rubén como ausente.</p> : null}
    </div>
  );
}

const SQUAD = ["Adrián", "Carla", "Daniel", "Elena", "Hugo"];

function CallUp({ onDone }: Props) {
  const [called, setCalled] = useState<string[]>([]);
  const [starting, setStarting] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const toggle = (list: string[], p: string) => (list.includes(p) ? list.filter((x) => x !== p) : [...list, p]);
  return (
    <div className="grid gap-5">
      <p className="text-muted-foreground" aria-live="polite">
        {called.length} {called.length === 1 ? "convocado" : "convocados"}, {starting.length} {starting.length === 1 ? "titular" : "titulares"}
      </p>
      <ul className="border-t border-border">
        {SQUAD.map((p) => (
          <li key={p} className="flex items-center justify-between gap-3 border-b border-border py-2.5">
            <Name>{p}</Name>
            <span className="flex gap-2">
              <Chip
                on={called.includes(p)}
                aria-label={`Convocar a ${p}`}
                onClick={() => {
                  setCalled(toggle(called, p));
                  setStarting(starting.filter((x) => x !== p));
                  setSaved(false);
                }}
              >
                Convocado
              </Chip>
              <Chip
                on={starting.includes(p)}
                aria-label={`${p}, titular`}
                disabled={!called.includes(p)}
                className="disabled:opacity-35"
                onClick={() => {
                  setStarting(toggle(starting, p));
                  setSaved(false);
                }}
              >
                Titular
              </Chip>
            </span>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        disabled={called.length < 3 || saved}
        onClick={() => {
          setSaved(true);
          onDone();
        }}
      >
        {saved ? "Convocatoria guardada" : "Guardar convocatoria"}
      </Button>
    </div>
  );
}

function Live({ words, onDone }: Props) {
  const [choosing, setChoosing] = useState<{ label: string; points: number } | null>(null);
  const [events, setEvents] = useState<{ label: string; points: number; who: string; minute: number }[]>([]);
  const score = events.reduce((n, e) => n + e.points, 0);
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-center" aria-live="polite">
        <span className="display text-xl">Tu club</span>
        <span className="figure text-6xl tabular-nums">
          <span key={score} className="inline-block animate-in duration-300 zoom-in-50">
            {score}
          </span>
          {" - 0"}
        </span>
        <span className="display text-xl text-muted-foreground">Rival</span>
      </div>
      {choosing ? (
        <div className="grid animate-in gap-3 fade-in-0">
          <p>¿Quién ha sido?</p>
          <div className="flex flex-wrap gap-2">
            {SQUAD.slice(0, 4).map((p) => (
              <Chip
                key={p}
                on={false}
                onClick={() => {
                  setEvents([{ ...choosing, who: p, minute: 12 + events.length * 9 }, ...events]);
                  setChoosing(null);
                  onDone();
                }}
              >
                {p}
              </Chip>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {words.score.map((s) => (
            <Button key={s.label} type="button" variant="outline" className="flex-1 px-4" onClick={() => setChoosing(s)}>
              {s.label}
            </Button>
          ))}
        </div>
      )}
      <ul className="grid gap-2">
        {events.slice(0, 4).map((e) => (
          <li key={e.minute} className="flex animate-in gap-4 border-t border-border pt-2 fade-in-0">
            <span className="display text-muted-foreground tabular-nums">{e.minute}&prime;</span>
            <span>
              {e.label} de {e.who}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const euros = (n: number) => `${n},00 €`;

function Payments({ onDone }: Props) {
  const bills = [
    { name: "Medina Moreno, Iker", amount: 40 },
    { name: "Ramos Medina, Noa", amount: 40 },
    { name: "Castro Romero, Irene", amount: 35 },
  ];
  const [made, setMade] = useState(false);
  const [paid, setPaid] = useState<number[]>([]);
  const total = made ? bills.reduce((n, b) => n + b.amount, 0) : 0;
  const got = paid.reduce((n, i) => n + bills[i].amount, 0);
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 divide-x divide-border border-y border-border" aria-live="polite">
        {[
          ["Cobrado", got],
          ["Falta", total - got],
        ].map(([k, v], i) => (
          <div key={k} className={cn("py-3", i === 1 && "pl-4")}>
            <dt className="text-sm text-muted-foreground">{k}</dt>
            <dd className="figure text-3xl tabular-nums">{euros(Number(v))}</dd>
          </div>
        ))}
      </dl>
      {made ? (
        <ul className="animate-in fade-in-0 slide-in-from-bottom-2">
          {bills.map((b, i) => (
            <li key={b.name} className="flex min-h-16 items-center justify-between gap-3 border-b border-border py-2">
              <span className="min-w-0">
                <Name>{b.name}</Name>
                <span className="text-sm text-muted-foreground">{euros(b.amount)}</span>
              </span>
              {paid.includes(i) ? (
                <span className="flex shrink-0 items-center gap-2 font-medium">
                  <Check aria-hidden className="size-4 text-primary" strokeWidth={3} /> Pagado
                </span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={`Registrar pago de ${b.name}`}
                  onClick={() => {
                    setPaid([...paid, i]);
                    onDone();
                  }}
                >
                  Registrar pago
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Button type="button" variant="outline" onClick={() => setMade(true)}>
          Generar recibos
        </Button>
      )}
    </div>
  );
}

function Announce({ words, onDone }: Props) {
  const targets = [
    { name: "Todo el club", n: 142 },
    { name: `${words.group} infantil`, n: 38 },
    { name: "Entrenadores", n: 9 },
  ];
  const [to, setTo] = useState<number | null>(null);
  const [poll, setPoll] = useState(false);
  const [sent, setSent] = useState(false);
  const n = to === null ? 0 : targets[to].n;
  const read = Math.round(n * 0.6);
  return (
    <div className="grid gap-5">
      <div className="border-l-2 border-border pl-4">
        <Name>Cena del club</Name>
        <p className="text-muted-foreground">El sábado a las 21:00. ¡Os esperamos!</p>
      </div>
      {sent ? (
        <div className="grid animate-in gap-4 fade-in-0">
          <Bar label="Leído" value={read} total={n} />
          {poll ? (
            <>
              <Bar label="Voy" value={Math.round(read * 0.7)} total={read} />
              <Bar label="No puedo" value={read - Math.round(read * 0.7)} total={read} />
            </>
          ) : null}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {targets.map((t, i) => (
              <Chip key={t.name} on={to === i} onClick={() => setTo(i)}>
                {t.name}
              </Chip>
            ))}
          </div>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" checked={poll} onChange={(e) => setPoll(e.target.checked)} className="size-5 accent-[var(--primary)]" />
            Añadir una encuesta: ¿vienes?
          </label>
          <Button
            type="button"
            variant="outline"
            disabled={to === null}
            onClick={() => {
              setSent(true);
              onDone();
            }}
          >
            {to === null ? "Enviar aviso" : `Enviar a ${n} personas`}
          </Button>
        </>
      )}
    </div>
  );
}

function Bar({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <div className="grid gap-1.5">
      <p className="flex justify-between gap-4">
        <span>{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {value} de {total}
        </span>
      </p>
      <div className="h-2 overflow-hidden bg-foreground/10">
        <div className="h-full origin-left animate-in bg-primary duration-700 slide-in-from-left" style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

function Evaluate({ words, onDone }: Props) {
  const [scores, setScores] = useState<Record<string, number>>({});
  const [published, setPublished] = useState(false);
  const values = Object.values(scores);
  const complete = values.length === words.criteria.length;
  return (
    <div className="grid gap-5">
      {words.criteria.map((c) => (
        <div key={c} role="group" aria-label={c} className="grid gap-2">
          <p>{c}</p>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <Chip
                key={n}
                on={scores[c] === n}
                className="px-0"
                onClick={() => {
                  setScores({ ...scores, [c]: n });
                  setPublished(false);
                }}
              >
                {n}
              </Chip>
            ))}
          </div>
        </div>
      ))}
      <p className="flex items-baseline justify-between border-t border-border pt-3" aria-live="polite">
        <span className="text-muted-foreground">Media</span>
        <span className="figure text-3xl">{values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1).replace(".", ",") : "–"}</span>
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={!complete || published}
        onClick={() => {
          setPublished(true);
          onDone();
        }}
      >
        {published ? "Publicada" : "Publicar para la familia"}
      </Button>
    </div>
  );
}

function Absence({ onDone }: Props) {
  const [going, setGoing] = useState(true);
  return (
    <div className="grid gap-8">
      <div className="grid gap-3 border-y border-border py-5">
        <p className="text-sm text-muted-foreground">Próximo entrenamiento</p>
        <p className="display text-3xl">Miércoles, 17:30</p>
        <div className="flex flex-wrap items-center gap-4" aria-live="polite">
          <span className={cn("flex items-center gap-1.5 font-semibold", !going && "text-destructive")}>
            {going ? <Check aria-hidden className="size-4" strokeWidth={2.5} /> : <X aria-hidden className="size-4" strokeWidth={2.5} />}
            {going ? "Va" : "No va"}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setGoing(!going);
              if (going) onDone();
            }}
          >
            {going ? "Avisar que no va" : "Sí va"}
          </Button>
        </div>
      </div>
      <div className="grid gap-2">
        <p className="text-sm text-muted-foreground">Lo que ve el entrenador</p>
        <p className="flex items-center justify-between gap-4 bg-muted px-4 py-3">
          <Name>Cabrera Ruiz, Leo</Name>
          <span key={String(going)} className="shrink-0 animate-in font-medium fade-in-0">
            {going ? "Presente" : "Justificado"}
          </span>
        </p>
      </div>
    </div>
  );
}

function Vote({ onDone }: Props) {
  const [pick, setPick] = useState<number | null>(null);
  const [voted, setVoted] = useState(false);
  const base = [18, 6];
  const total = base[0] + base[1] + 1;
  return (
    <div className="grid gap-5">
      <div>
        <Name>¿Vienes a la cena?</Name>
        <p className="text-muted-foreground">Para reservar mesa, necesitamos saber cuántos seremos.</p>
      </div>
      {voted ? (
        <div className="grid animate-in gap-4 fade-in-0">
          {["Sí, voy", "No puedo"].map((o, i) => (
            <Bar key={o} label={o} value={base[i] + (pick === i ? 1 : 0)} total={total} />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-2" role="group" aria-label="Respuestas">
            {["Sí, voy", "No puedo"].map((o, i) => (
              <button
                key={o}
                type="button"
                aria-pressed={pick === i}
                onClick={() => setPick(i)}
                className={cn("flex min-h-13 items-center justify-between px-4 text-left ring-1", pick === i ? "ring-foreground" : "text-muted-foreground ring-border")}
              >
                {o}
                {pick === i ? <Check aria-hidden className="size-5 text-primary" strokeWidth={3} /> : null}
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={pick === null}
            onClick={() => {
              setVoted(true);
              onDone();
            }}
          >
            Votar
          </Button>
        </>
      )}
    </div>
  );
}

function Book({ onDone }: Props) {
  const hours = ["17:00", "18:00", "19:00", "20:00", "21:00", "22:00"];
  const busy = [0, 2, 3];
  const [pick, setPick] = useState<number | null>(null);
  const [mine, setMine] = useState<number | null>(null);
  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-3 gap-1.5">
        {hours.map((h, i) => (
          <button
            key={h}
            type="button"
            disabled={busy.includes(i) || mine !== null}
            aria-pressed={pick === i}
            onClick={() => setPick(i)}
            className={cn(
              "grid h-20 place-content-center text-center ring-1 transition-colors",
              mine === i ? "bg-primary text-primary-foreground ring-primary" : pick === i ? "bg-foreground text-background ring-foreground" : busy.includes(i) ? "bg-muted text-muted-foreground ring-transparent" : "ring-input",
            )}
          >
            <span className="display text-2xl">{h}</span>
            <span className="text-xs">{mine === i ? "Tuya" : busy.includes(i) ? "Ocupada" : "Libre"}</span>
          </button>
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        disabled={pick === null || mine !== null}
        onClick={() => {
          setMine(pick);
          onDone();
        }}
      >
        {mine !== null ? "Reservada" : "Confirmar reserva"}
      </Button>
    </div>
  );
}

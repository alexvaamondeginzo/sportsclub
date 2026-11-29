"use client";

import { useActionState, useMemo, useState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { addMark, saveCallup, saveGame, saveMeet, saveResult } from "../actions";
import type { SheetField, StatColumn } from "../sport-rules";

type Option = { value: string; label: string };
const check = "size-5 accent-foreground";

// ------------------------------------------------------------------ partido

export type GameInitial = {
  id: string;
  opponent: string;
  isHome: boolean;
  day: string;
  time: string;
  place: string | null;
  competition: string | null;
  groupId: string | null;
  notes: string | null;
};

export function GameForm({ slug, groups, groupWord, initial }: { slug: string; groups: Option[]; groupWord: string; initial?: GameInitial }) {
  const [state, action] = useActionState(saveGame, null);
  return (
    <form action={action} className="grid max-w-4xl gap-8" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {initial ? <input type="hidden" name="gameId" value={initial.id} /> : null}
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField name="opponent" label="Rival" placeholder="Ej.: CD Tías" defaultValue={initial?.opponent} required maxLength={120} state={state} />
        <SelectField
          name="isHome"
          label="Se juega"
          defaultValue={initial ? (initial.isHome ? "home" : "away") : "home"}
          options={[
            { value: "home", label: "En casa" },
            { value: "away", label: "Fuera" },
          ]}
          state={state}
        />
        <TextField name="day" label="Día" type="date" defaultValue={initial?.day} required state={state} />
        <TextField name="time" label="Hora" type="time" defaultValue={initial?.time ?? "10:00"} required state={state} />
        <SelectField
          name="groupId"
          label={groupWord}
          optional
          defaultValue={initial?.groupId ?? ""}
          options={[{ value: "", label: "—" }, ...groups]}
          state={state}
        />
        <TextField name="competition" label="Competición" placeholder="Ej.: Liga insular, Amistoso" optional defaultValue={initial?.competition ?? ""} maxLength={120} state={state} />
        <TextField name="place" label="Lugar" placeholder="Ej.: Campo municipal de Arrecife" optional defaultValue={initial?.place ?? ""} maxLength={160} state={state} className="sm:col-span-2" />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="game-notes">
          Notas <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Textarea id="game-notes" name="notes" defaultValue={initial?.notes ?? ""} maxLength={2000} placeholder="Hora de quedada, equipación…" />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Guardando…">
        {initial ? "Guardar partido" : "Crear partido"}
      </SubmitButton>
    </form>
  );
}

// ------------------------------------------------------------------ convocatoria

export type RosterPlayer = { id: string; name: string; inGroup: boolean };

export function CallupForm({
  slug,
  gameId,
  players,
  called,
  starters,
  flags = {},
  blocked = [],
}: {
  slug: string;
  gameId: string;
  players: RosterPlayer[];
  called: string[];
  starters: string[];
  /** A warning next to a player: suspended, concussion… */
  flags?: Record<string, string>;
  /** Players who cannot be called up (concussion protocol). */
  blocked?: string[];
}) {
  const [state, action] = useActionState(saveCallup, null);
  const [sel, setSel] = useState(() => new Set(called));
  const [start, setStart] = useState(() => new Set(starters));
  const [showAll, setShowAll] = useState(false);
  const hasGroup = players.some((p) => p.inGroup);
  const shown = useMemo(
    () => players.filter((p) => !hasGroup || showAll || p.inGroup || sel.has(p.id)),
    [players, hasGroup, showAll, sel],
  );
  const toggle = (set: Set<string>, id: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(id);
    else next.delete(id);
    return next;
  };

  return (
    <form action={action} className="grid gap-6">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="gameId" value={gameId} />
      {/* Hidden copies keep the choices of players filtered out of view. */}
      {players
        .filter((p) => !shown.includes(p))
        .flatMap((p) => [
          sel.has(p.id) ? <input key={`c${p.id}`} type="hidden" name="called" value={p.id} /> : null,
          start.has(p.id) ? <input key={`s${p.id}`} type="hidden" name="starter" value={p.id} /> : null,
        ])}
      <p className="text-muted-foreground">
        {sel.size} {sel.size === 1 ? "convocado" : "convocados"} · {[...start].filter((id) => sel.has(id)).length} {[...start].filter((id) => sel.has(id)).length === 1 ? "titular" : "titulares"}
      </p>
      {players.length === 0 ? <p className="panel p-6 text-muted-foreground">No hay jugadores activos en el club.</p> : null}
      <ul className="border-t border-border">
        {shown.map((p) => (
          <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 border-b border-border py-3">
            <span className="min-w-0">
              <span className="block truncate font-medium">{p.name}</span>
              {flags[p.id] ? <span className="block text-sm text-destructive">{flags[p.id]}</span> : null}
            </span>
            <label className={cn("flex items-center gap-2 text-sm", blocked.includes(p.id) && !sel.has(p.id) && "opacity-40")}>
              <input
                type="checkbox"
                name="called"
                value={p.id}
                disabled={blocked.includes(p.id) && !sel.has(p.id)}
                checked={sel.has(p.id)}
                onChange={(e) => {
                  setSel(toggle(sel, p.id, e.target.checked));
                  if (!e.target.checked) setStart(toggle(start, p.id, false));
                }}
                className={check}
              />
              Convocado
            </label>
            <label className={cn("flex items-center gap-2 text-sm", !sel.has(p.id) && "opacity-40")}>
              <input
                type="checkbox"
                name="starter"
                value={p.id}
                checked={start.has(p.id) && sel.has(p.id)}
                disabled={!sel.has(p.id)}
                onChange={(e) => setStart(toggle(start, p.id, e.target.checked))}
                className={check}
              />
              Titular
            </label>
          </li>
        ))}
      </ul>
      {hasGroup ? (
        <button type="button" onClick={() => setShowAll(!showAll)} className="w-fit text-sm underline underline-offset-4 text-muted-foreground hover:text-foreground">
          {showAll ? "Ver solo el equipo" : "Ver todos los jugadores del club"}
        </button>
      ) : null}
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Guardando…">
        Guardar convocatoria
      </SubmitButton>
    </form>
  );
}

// ------------------------------------------------------------------ resultado y estadísticas

export type StatRow = {
  playerId: string;
  name: string;
  starter: boolean;
  stats: Partial<Record<StatColumn, number | null>>;
};

export function ResultForm({
  slug,
  gameId,
  initial,
  rows,
  scoreWord,
  fields,
  periods,
  periodTitle = "Marcador por periodos",
  scoreFromPeriods,
}: {
  slug: string;
  gameId: string;
  initial: { status: "scheduled" | "played" | "cancelled"; scoreFor: number | null; scoreAgainst: number | null };
  rows: StatRow[];
  /** «Goles», «Puntos», «Sets», «Luchadores». */
  scoreWord: string;
  /** The stats this sport keeps for each player. */
  fields: SheetField[];
  /** Cuartos, sets o partes (vacío si el deporte no los tiene). */
  periods: { n: number; label: string; scoreFor: number | null; scoreAgainst: number | null }[];
  periodTitle?: string;
  /** Text shown when the periods give the final score. */
  scoreFromPeriods: string | null;
}) {
  const [state, action] = useActionState(saveResult, null);
  const [status, setStatus] = useState(initial.status);
  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k]?.[0] : undefined);
  const num = "field h-10 w-16 text-center tabular-nums";

  return (
    <form action={action} className="grid gap-8" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="gameId" value={gameId} />
      <div className="grid gap-6 sm:grid-cols-3">
        <SelectField
          name="status"
          label="Estado"
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
          options={[
            { value: "scheduled", label: "Por jugar" },
            { value: "played", label: "Jugado" },
            { value: "cancelled", label: "Suspendido" },
          ]}
        />
        {status === "played" ? (
          <>
            <TextField name="scoreFor" label={`${scoreWord}: nosotros`} type="number" inputMode="numeric" min={0} max={999} defaultValue={initial.scoreFor ?? ""} optional={periods.length > 0} state={state} />
            <TextField name="scoreAgainst" label={`${scoreWord}: rival`} type="number" inputMode="numeric" min={0} max={999} defaultValue={initial.scoreAgainst ?? ""} optional={periods.length > 0} state={state} />
          </>
        ) : null}
      </div>

      {status === "played" && periods.length > 0 ? (
        <fieldset className="grid gap-3">
          <legend className="display mb-3 text-3xl">{periodTitle}</legend>
          <div className="overflow-x-auto">
            <table className="border-collapse text-left">
              <thead>
                <tr className="border-b border-border text-sm text-muted-foreground uppercase">
                  <th className="py-2 pr-4 font-semibold" />
                  <th className="px-2 py-2 text-center font-semibold">Nosotros</th>
                  <th className="px-2 py-2 text-center font-semibold">Rival</th>
                </tr>
              </thead>
              <tbody>
                {periods.map((p) => (
                  <tr key={p.n} className="border-b border-border">
                    <th scope="row" className="py-2 pr-4 font-medium">
                      {p.label}
                    </th>
                    {(["pf", "pa"] as const).map((k) => (
                      <td key={k} className="px-2 py-2 text-center">
                        <input
                          name={`${k}_${p.n}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={999}
                          defaultValue={(k === "pf" ? p.scoreFor : p.scoreAgainst) ?? ""}
                          aria-label={`${p.label}: ${k === "pf" ? "nosotros" : "rival"}`}
                          aria-invalid={err(`pf_${p.n}`) ? true : undefined}
                          title={err(`pf_${p.n}`)}
                          className={num}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {scoreFromPeriods ? <p className="text-sm text-muted-foreground">{scoreFromPeriods}</p> : null}
        </fieldset>
      ) : null}

      {status === "played" && rows.length > 0 ? (
        <fieldset className="grid gap-3">
          <legend className="display mb-3 text-3xl">Estadísticas de cada jugador</legend>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-border text-sm text-muted-foreground uppercase">
                  <th className="py-2 pr-4 font-semibold">Jugador</th>
                  {fields.map((f) => (
                    <th key={f.key} className="px-2 py-2 text-center font-semibold">
                      <abbr title={f.label} className="no-underline">
                        {f.short}
                      </abbr>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.playerId} className="border-b border-border">
                    <th scope="row" className="py-2 pr-4 font-medium">
                      {r.name}
                      {r.starter ? <span className="ml-2 text-xs text-muted-foreground uppercase">Titular</span> : null}
                    </th>
                    {fields.map((f) => (
                      <td key={f.key} className="px-2 py-2 text-center">
                        <input
                          name={`${f.key}_${r.playerId}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={f.max}
                          defaultValue={r.stats[f.column] ?? ""}
                          aria-label={`${f.label} de ${r.name}`}
                          aria-invalid={err(`${f.key}_${r.playerId}`) ? true : undefined}
                          title={err(`${f.key}_${r.playerId}`)}
                          className={num}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted-foreground">Deja vacío lo que no quieras apuntar. Los minutos sirven para las gráficas de la temporada.</p>
        </fieldset>
      ) : null}
      {status === "played" && rows.length === 0 ? (
        <p className="text-muted-foreground">Haz la convocatoria para poder apuntar las estadísticas de cada jugador.</p>
      ) : null}
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Guardando…">
        Guardar resultado
      </SubmitButton>
    </form>
  );
}

// ------------------------------------------------------------------ competiciones y marcas

export type MeetInitial = { id: string; name: string; day: string; place: string | null; pool: number | null; notes: string | null };

export function MeetForm({ slug, pool, initial }: { slug: string; pool: boolean; initial?: MeetInitial }) {
  const [state, action] = useActionState(saveMeet, null);
  return (
    <form action={action} className="grid max-w-4xl gap-8" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {initial ? <input type="hidden" name="meetId" value={initial.id} /> : null}
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField name="name" label="Nombre" placeholder="Ej.: Trofeo de Navidad" defaultValue={initial?.name} required maxLength={120} state={state} className="sm:col-span-2" />
        <TextField name="day" label="Día" type="date" defaultValue={initial?.day} required state={state} />
        {pool ? (
          <SelectField
            name="pool"
            label="Piscina"
            defaultValue={initial?.pool ? String(initial.pool) : "25"}
            options={[
              { value: "25", label: "25 m (piscina corta)" },
              { value: "50", label: "50 m (piscina larga)" },
            ]}
            state={state}
          />
        ) : null}
        <TextField name="place" label="Lugar" optional defaultValue={initial?.place ?? ""} maxLength={160} state={state} className={pool ? "sm:col-span-2" : ""} />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="meet-notes">
          Notas <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Textarea id="meet-notes" name="notes" defaultValue={initial?.notes ?? ""} maxLength={2000} />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Guardando…">
        {initial ? "Guardar competición" : "Crear competición"}
      </SubmitButton>
    </form>
  );
}

export function MarkForm({
  slug,
  meetId,
  players,
  events,
}: {
  slug: string;
  meetId: string;
  players: Option[];
  events: { value: string; label: string; kind: "time" | "distance" | "score"; wind?: boolean; de?: boolean }[];
}) {
  const [state, action] = useActionState(addMark, null);
  const [event, setEvent] = useState(events[0]?.value ?? "");
  const current = events.find((e) => e.value === event);
  const kind = current?.kind ?? "time";
  const [split, setSplit] = useState(false);
  const de = Boolean(current?.de) && split;
  return (
    <form action={action} className="grid gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="meetId" value={meetId} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField name="playerId" label="Deportista" options={[{ value: "", label: "Elige…" }, ...players]} state={state} />
        <SelectField name="event" label="Prueba" value={event} onChange={(e) => setEvent(e.target.value)} options={events} state={state} />
        {de ? (
          <>
            <TextField name="dScore" label="Nota D" placeholder="5,200" inputMode="decimal" autoComplete="off" required state={state} />
            <TextField name="eScore" label="Nota E" placeholder="8,350" inputMode="decimal" autoComplete="off" required state={state} />
            <TextField name="penalty" label="Penalización" placeholder="0,300" inputMode="decimal" autoComplete="off" optional state={state} />
          </>
        ) : (
          <TextField
            name="mark"
            label={kind === "time" ? "Tiempo" : kind === "distance" ? "Marca (m)" : "Nota"}
            placeholder={kind === "time" ? "1:02.34" : kind === "distance" ? "5.42" : "13,450"}
            inputMode="decimal"
            autoComplete="off"
            required
            state={state}
          />
        )}
        {current?.wind ? (
          <TextField name="wind" label="Viento (m/s)" placeholder="+1.8" inputMode="decimal" autoComplete="off" optional hint="Más de +2,0: no homologable." state={state} />
        ) : null}
        <TextField name="position" label="Puesto" type="number" min={1} max={999} optional state={state} />
      </div>
      {current?.de ? (
        <label className="flex w-fit items-center gap-2 text-sm">
          <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} className={check} />
          Apuntar la nota separada: D + E − penalización
        </label>
      ) : null}
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Guardando…">
        Añadir marca
      </SubmitButton>
    </form>
  );
}

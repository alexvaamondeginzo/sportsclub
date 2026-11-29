"use client";

import { useActionState, useState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addStandard, saveConcussion, saveRelay, saveYellowCycle } from "../sport-actions";

type Option = { value: string; label: string };

// ------------------------------------------------------------------ tarjetas

export function YellowCycleForm({ slug, cycle }: { slug: string; cycle: number }) {
  const [state, action] = useActionState(saveYellowCycle, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-4" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <SelectField
        name="cycle"
        label="Un partido de sanción cada"
        defaultValue={String(cycle)}
        options={[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ value: String(n), label: `${n} amarillas` }))}
        state={state}
      />
      <SubmitButton pendingLabel="Guardando…">Guardar</SubmitButton>
      <div className="basis-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ conmociones

export type ConcussionInitial = {
  id: string;
  playerId: string;
  gameId: string | null;
  happenedOn: string;
  symptomsClearedOn: string | null;
  clearanceOn: string | null;
  notes: string | null;
};

export function ConcussionForm({
  slug,
  players,
  games,
  today,
  initial,
}: {
  slug: string;
  players: Option[];
  games: Option[];
  today: string;
  initial?: ConcussionInitial;
}) {
  const [state, action] = useActionState(saveConcussion, null);
  const id = initial?.id ?? "new";
  return (
    <form action={action} className="grid max-w-4xl gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {initial ? (
        <>
          <input type="hidden" name="concussionId" value={initial.id} />
          <input type="hidden" name="playerId" value={initial.playerId} />
        </>
      ) : null}
      <div className="grid gap-6 sm:grid-cols-2">
        {initial ? null : <SelectField name="playerId" label="Jugador" options={[{ value: "", label: "Elige…" }, ...players]} state={state} />}
        <SelectField name="gameId" label="Partido" optional defaultValue={initial?.gameId ?? ""} options={[{ value: "", label: "Entreno u otro" }, ...games]} state={state} />
        <TextField name="happenedOn" id={`happened-${id}`} label="Día del golpe" type="date" defaultValue={initial?.happenedOn ?? today} max={today} required state={state} />
        <TextField
          name="symptomsClearedOn"
          id={`symptoms-${id}`}
          label="Sin síntomas desde"
          type="date"
          optional
          defaultValue={initial?.symptomsClearedOn ?? ""}
          hint="Obligatorio en menores de 19 años."
          state={state}
        />
        <TextField name="clearanceOn" id={`clearance-${id}`} label="Alta médica" type="date" optional defaultValue={initial?.clearanceOn ?? ""} state={state} />
      </div>
      <div className="grid gap-1">
        <Label htmlFor={`concussion-notes-${id}`}>
          Notas <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Textarea id={`concussion-notes-${id}`} name="notes" defaultValue={initial?.notes ?? ""} maxLength={500} placeholder="Qué pasó, quién lo atendió…" />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Guardando…">
        {initial ? "Guardar cambios" : "Apuntar conmoción"}
      </SubmitButton>
    </form>
  );
}

// ------------------------------------------------------------------ relevos

export function RelayForm({ slug, meetId, events, players }: { slug: string; meetId: string; events: Option[]; players: Option[] }) {
  const [state, action] = useActionState(saveRelay, null);
  const choose = [{ value: "", label: "Elige…" }, ...players];
  return (
    <form action={action} className="grid gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="meetId" value={meetId} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField name="event" label="Prueba" options={events} state={state} />
        <TextField name="teamName" label="Equipo" placeholder="Ej.: Equipo A" defaultValue="Equipo A" maxLength={60} required state={state} />
        <TextField name="mark" label="Tiempo" placeholder="52.34" inputMode="decimal" autoComplete="off" optional state={state} />
        <TextField name="position" label="Puesto" type="number" min={1} max={999} optional state={state} />
        {[1, 2, 3, 4].map((n) => (
          <SelectField key={n} name={`leg_${n}`} label={`${n}.ª posta`} options={choose} state={state} />
        ))}
      </div>
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Guardando…">
        Añadir relevo
      </SubmitButton>
    </form>
  );
}

// ------------------------------------------------------------------ mínimas

export function StandardForm({
  slug,
  events,
  categories,
  pool,
}: {
  slug: string;
  events: { value: string; label: string; kind: "time" | "distance" | "score" }[];
  categories: Option[];
  pool: boolean;
}) {
  const [state, action] = useActionState(addStandard, null);
  const [event, setEvent] = useState(events[0]?.value ?? "");
  const kind = events.find((e) => e.value === event)?.kind ?? "time";
  return (
    <form action={action} className="grid gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <TextField name="label" label="Mínima para" placeholder="Ej.: Campeonato de Canarias" maxLength={80} required state={state} className="sm:col-span-2" />
        <SelectField name="event" label="Prueba" value={event} onChange={(e) => setEvent(e.target.value)} options={events} state={state} />
        <TextField
          name="mark"
          label={kind === "time" ? "Tiempo" : kind === "distance" ? "Marca (m)" : "Nota"}
          placeholder={kind === "time" ? "1:02.34" : kind === "distance" ? "5.42" : "13,450"}
          inputMode="decimal"
          autoComplete="off"
          required
          state={state}
        />
        <SelectField
          name="sex"
          label="Chicas o chicos"
          optional
          options={[
            { value: "", label: "Todos" },
            { value: "female", label: "Chicas" },
            { value: "male", label: "Chicos" },
          ]}
          state={state}
        />
        <SelectField name="categoryId" label="Categoría" optional options={[{ value: "", label: "Todas" }, ...categories]} state={state} />
        {pool ? (
          <SelectField
            name="pool"
            label="Piscina"
            optional
            options={[
              { value: "", label: "Cualquiera" },
              { value: "25", label: "25 m" },
              { value: "50", label: "50 m" },
            ]}
            state={state}
          />
        ) : null}
        <TextField name="validUntil" label="Válida hasta" type="date" optional state={state} />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Guardando…">
        Añadir mínima
      </SubmitButton>
    </form>
  );
}

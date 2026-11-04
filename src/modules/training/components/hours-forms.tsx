"use client";

import { useActionState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { addHours, editHours } from "../actions";

export function HoursForm({
  slug,
  people,
  defaultMember,
  today,
}: {
  slug: string;
  people: { memberId: string; label: string }[];
  defaultMember: string;
  today: string;
}) {
  const [state, action] = useActionState(addHours, null);
  return (
    <form action={action} className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)_auto] md:items-end" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {people.length > 1 ? (
        <SelectField name="memberId" label="Persona" defaultValue={defaultMember} options={people.map((p) => ({ value: p.memberId, label: p.label }))} state={state} />
      ) : (
        <input type="hidden" name="memberId" value={defaultMember} />
      )}
      <TextField name="workedOn" label="Día" type="date" defaultValue={today} required state={state} />
      <TextField name="minutes" label="Minutos" type="number" inputMode="numeric" min={1} max={1440} required state={state} />
      <TextField name="notes" label="Nota (opcional)" placeholder="Ej.: torneo, reunión" state={state} />
      <SubmitButton pendingLabel="Guardando…">Añadir</SubmitButton>
      <div className="md:col-span-5">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function HoursEdit({ slug, hoursId, minutes }: { slug: string; hoursId: string; minutes: number }) {
  const [state, action] = useActionState(editHours, null);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="hoursId" value={hoursId} />
      <label className="sr-only" htmlFor={`m-${hoursId}`}>
        Minutos
      </label>
      <input id={`m-${hoursId}`} name="minutes" type="number" min={1} max={1440} defaultValue={minutes} className="field w-20 text-right tabular-nums" />
      <SubmitButton variant="ghost" size="sm" pendingLabel="…">
        Guardar
      </SubmitButton>
      {state && !state.ok ? <span className="text-sm text-destructive">{state.error}</span> : null}
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveInjury } from "../actions";
import { INJURY_KINDS, INJURY_LABELS } from "../catalog";

export type InjuryInitial = {
  id: string;
  playerId: string;
  kind: string;
  bodyPart: string;
  happenedOn: string;
  expectedReturnOn: string | null;
  returnedOn: string | null;
  notes: string | null;
};

export function InjuryForm({ slug, players, today, initial }: { slug: string; players: { value: string; label: string }[]; today: string; initial?: InjuryInitial }) {
  const [state, action] = useActionState(saveInjury, null);
  const id = initial?.id ?? "new";
  return (
    <form action={action} className="grid max-w-4xl gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {initial ? (
        <>
          <input type="hidden" name="injuryId" value={initial.id} />
          <input type="hidden" name="playerId" value={initial.playerId} />
        </>
      ) : null}
      <div className="grid gap-6 sm:grid-cols-2">
        {initial ? null : <SelectField name="playerId" label="Jugador" options={[{ value: "", label: "Elige…" }, ...players]} state={state} />}
        <SelectField
          name="kind"
          label="Tipo de lesión"
          defaultValue={initial?.kind ?? "muscle"}
          options={INJURY_KINDS.map((k) => ({ value: k, label: INJURY_LABELS[k] }))}
          state={state}
        />
        <TextField name="bodyPart" id={`body-${id}`} label="Zona" placeholder="Tobillo derecho" defaultValue={initial?.bodyPart ?? ""} maxLength={60} required state={state} />
        <TextField name="happenedOn" id={`happened-${id}`} label="Día de la lesión" type="date" defaultValue={initial?.happenedOn ?? today} max={today} required state={state} />
        <TextField name="expectedReturnOn" id={`expected-${id}`} label="Vuelta prevista" type="date" defaultValue={initial?.expectedReturnOn ?? ""} optional state={state} />
        {initial ? (
          <TextField name="returnedOn" id={`returned-${id}`} label="Ya recuperado desde" type="date" defaultValue={initial.returnedOn ?? ""} optional state={state} />
        ) : null}
      </div>
      <div className="grid gap-1">
        <Label htmlFor={`injury-notes-${id}`}>
          Notas <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Textarea id={`injury-notes-${id}`} name="notes" defaultValue={initial?.notes ?? ""} maxLength={500} placeholder="Qué pasó, qué le han dicho…" />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Guardando…">
        {initial ? "Guardar cambios" : "Apuntar lesión"}
      </SubmitButton>
    </form>
  );
}

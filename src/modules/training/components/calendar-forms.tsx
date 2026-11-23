"use client";

import { useActionState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { addClosure, setRsvpDeadline } from "../actions";

export function ClosureForm({ slug, today }: { slug: string; today: string }) {
  const [state, action] = useActionState(addClosure, null);
  return (
    <form action={action} className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)_auto] md:items-end" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <TextField name="startsOn" label="Desde" type="date" defaultValue={today} required state={state} />
      <TextField name="endsOn" label="Hasta (si son varios días)" type="date" state={state} />
      <TextField name="reason" label="Motivo" placeholder="Ej.: Fiestas del pueblo" required state={state} />
      <SubmitButton pendingLabel="Guardando…">Añadir</SubmitButton>
      <div className="md:col-span-4">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

const HOURS = [0, 1, 2, 3, 6, 12, 24, 48];

export function DeadlineForm({ slug, hours, reminders }: { slug: string; hours: number; reminders: boolean }) {
  const [state, action] = useActionState(setRsvpDeadline, null);
  return (
    <form action={action} className="grid max-w-3xl gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
      <input type="hidden" name="slug" value={slug} />
      <SelectField
        name="hours"
        label="Las familias pueden avisar de que no van"
        defaultValue={String(hours)}
        options={[...new Set([...HOURS, hours])].sort((a, b) => a - b).map((h) => ({
          value: String(h),
          label: h === 0 ? "Hasta que empieza la sesión" : `Hasta ${h} ${h === 1 ? "hora" : "horas"} antes`,
        }))}
      />
      <SelectField
        name="reminders"
        label="Correo «¿Vienes?» el día del entrenamiento"
        defaultValue={reminders ? "on" : "off"}
        options={[
          { value: "off", label: "No enviar" },
          { value: "on", label: "Enviar a quien no haya respondido" },
        ]}
      />
      <SubmitButton variant="outline" pendingLabel="Guardando…">
        Guardar
      </SubmitButton>
      <div className="sm:col-span-3">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

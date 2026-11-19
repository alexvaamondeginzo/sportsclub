"use client";

import { useActionState, useState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { bookCourt, saveBookingSettings } from "../actions";
import { minutesText } from "../slots";

export function BookForm({
  slug,
  courtId,
  day,
  time,
  durations,
  manage,
}: {
  slug: string;
  courtId: string;
  day: string;
  time: string;
  durations: number[];
  manage: boolean;
}) {
  const [state, action] = useActionState(bookCourt, null);
  const [kind, setKind] = useState("member");
  return (
    <form action={action} className="grid max-w-2xl gap-8" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="courtId" value={courtId} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="time" value={time} />
      {manage ? (
        <SelectField
          name="kind"
          label="Tipo"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          options={[
            { value: "member", label: "Reserva a mi nombre" },
            { value: "club", label: "Reserva del club (clase, partido…)" },
            { value: "block", label: "Bloquear la pista (mantenimiento, evento…)" },
          ]}
        />
      ) : (
        <input type="hidden" name="kind" value="member" />
      )}
      <SelectField name="minutes" label="Duración" options={durations.map((d) => ({ value: String(d), label: minutesText(d) }))} state={state} />
      {kind !== "member" ? <TextField name="title" label="Para qué es" placeholder="Ej.: Clase particular" maxLength={80} required state={state} /> : null}
      <TextField name="note" label="Nota (opcional)" placeholder="Ej.: con quién juegas" maxLength={200} state={state} />
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton size="lg" pendingLabel="Reservando…">
          {kind === "block" ? "Bloquear" : "Reservar"}
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

type Settings = {
  open_time: string;
  close_time: string;
  slot_minutes: number;
  max_minutes: number;
  days_ahead: number;
  max_active: number;
  cancel_hours: number;
  members_can_book: boolean;
};

export function BookingSettingsForm({ slug, settings }: { slug: string; settings: Settings }) {
  const [state, action] = useActionState(saveBookingSettings, null);
  return (
    <form action={action} className="grid max-w-4xl gap-10" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <label className="flex items-start gap-4">
        <input type="checkbox" name="membersCanBook" defaultChecked={settings.members_can_book} className="mt-1 size-5 accent-foreground" />
        <span>
          <span className="block text-lg">Socios y familias reservan desde la app</span>
          <span className="block text-sm text-muted-foreground">Si lo quitas, solo el club apunta reservas; los demás ven la ocupación.</span>
        </span>
      </label>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <TextField name="openTime" label="Apertura" type="time" defaultValue={settings.open_time.slice(0, 5)} required state={state} />
        <TextField name="closeTime" label="Cierre" type="time" defaultValue={settings.close_time.slice(0, 5)} required state={state} />
        <SelectField
          name="slotMinutes"
          label="Franjas de"
          defaultValue={String(settings.slot_minutes)}
          options={[30, 45, 60, 90].map((m) => ({ value: String(m), label: minutesText(m) }))}
          state={state}
        />
        <SelectField
          name="maxMinutes"
          label="Reserva más larga"
          defaultValue={String(settings.max_minutes)}
          options={[30, 45, 60, 90, 120, 180, 240].map((m) => ({ value: String(m), label: minutesText(m) }))}
          state={state}
        />
        <TextField name="daysAhead" label="Días de antelación" type="number" min={1} max={60} defaultValue={settings.days_ahead} required state={state} />
        <TextField name="maxActive" label="Reservas activas por persona" type="number" min={1} max={20} defaultValue={settings.max_active} required state={state} />
        <TextField name="cancelHours" label="Anular hasta (horas antes)" type="number" min={0} max={72} defaultValue={settings.cancel_hours} required state={state} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Guardando…">Guardar normas</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { addCourt, saveVenue } from "../actions";
import { cap } from "@/core/sports";

export function VenueForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(saveVenue, null);
  return (
    <form action={action} className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-end" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <TextField name="name" label="Nombre de la sede" placeholder="Ej.: Polideportivo municipal" required state={state} />
      <TextField name="address" label="Dirección" state={state} />
      <SubmitButton pendingLabel="Guardando…">Añadir sede</SubmitButton>
      <div className="sm:col-span-3">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

/** `place`: the sport's word for it («pista», «campo», «gimnasio»). */
export function CourtForm({ slug, venues, place = "pista" }: { slug: string; venues: { id: string; name: string }[]; place?: string }) {
  const [state, action] = useActionState(addCourt, null);
  if (venues.length === 0) return <p className="text-muted-foreground">Crea primero una sede.</p>;
  return (
    <form action={action} className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <SelectField name="venueId" label="Sede" options={venues.map((v) => ({ value: v.id, label: v.name }))} />
      <TextField name="name" label={place === "pista" ? "Nombre de la pista" : `Nombre del ${place}`} placeholder={`Ej.: ${cap(place)} 1`} required state={state} />
      <SubmitButton variant="outline" pendingLabel="Guardando…">
        Añadir {place}
      </SubmitButton>
      <div className="sm:col-span-3">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

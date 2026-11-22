"use client";

import { useActionState } from "react";
import { FormMessage, SelectField, SubmitButton } from "@/components/forms/form-controls";
import { SPORTS, SPORT_TERMS, type Sport } from "@/core/sports";
import { saveSport } from "../actions";

/** One sport per club: it picks the app's words (campo or pista, equipos or grupos). */
export function SportForm({ slug, sport }: { slug: string; sport: Sport | null }) {
  const [state, action] = useActionState(saveSport, null);
  return (
    <form action={action} className="grid max-w-3xl gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <SelectField
        name="sport"
        label="Deporte del club"
        defaultValue={sport ?? ""}
        options={[...(sport ? [] : [{ value: "", label: "Elige el deporte" }]), ...SPORTS.map((s) => ({ value: s, label: SPORT_TERMS[s].label }))]}
        state={state}
      />
      <SubmitButton variant="outline" pendingLabel="Guardando…">
        Guardar deporte
      </SubmitButton>
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

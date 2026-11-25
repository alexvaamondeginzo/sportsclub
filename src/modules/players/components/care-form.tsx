"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { saveCare } from "../actions";
import { CONSENTS } from "../catalog";

export type Care = {
  emergencyName: string;
  emergencyPhone: string;
  allergies: string;
  conditions: string;
  medication: string;
  notes: string;
};

function Area({ name, label, defaultValue, disabled, hint }: { name: string; label: string; defaultValue: string; disabled: boolean; hint?: string }) {
  return (
    <div className="grid gap-2">
      <label htmlFor={`care-${name}`} className="text-sm font-medium">
        {label} <span className="font-normal text-muted-foreground">(opcional)</span>
      </label>
      <textarea
        id={`care-${name}`}
        name={name}
        defaultValue={defaultValue}
        disabled={disabled}
        maxLength={1000}
        rows={2}
        className="w-full resize-y border-b border-border bg-transparent py-2 text-lg outline-none focus:border-foreground disabled:opacity-50"
      />
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/**
 * Emergency contact (always) and health data (only with the health
 * consent). The family can give the consent here; the board cannot.
 */
export function CareForm({
  slug,
  playerId,
  initial,
  hasConsent,
  canConsent,
}: {
  slug: string;
  playerId: string;
  initial: Care;
  hasConsent: boolean;
  canConsent: boolean;
}) {
  const [state, action] = useActionState(saveCare, null);
  const healthOpen = hasConsent || canConsent;
  return (
    <form action={action} className="grid max-w-3xl gap-8" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
      <div className="grid gap-8 sm:grid-cols-2">
        <TextField name="emergencyName" label="Contacto de emergencia" optional defaultValue={initial.emergencyName} autoComplete="off" state={state} />
        <TextField name="emergencyPhone" label="Teléfono de emergencia" type="tel" optional defaultValue={initial.emergencyPhone} state={state} />
      </div>
      <fieldset className="grid gap-6">
        <legend className="display mb-4 text-2xl">Salud</legend>
        {!hasConsent && !canConsent ? (
          <p className="text-muted-foreground">
            Para guardar datos de salud, la familia tiene que dar el consentimiento de salud desde la app, o registrarlo en papel en
            «Consentimientos».
          </p>
        ) : null}
        <Area name="allergies" label="Alergias" defaultValue={initial.allergies} disabled={!healthOpen} hint="Alimentos, medicamentos, picaduras…" />
        <Area name="conditions" label="Enfermedades o lesiones a tener en cuenta" defaultValue={initial.conditions} disabled={!healthOpen} />
        <Area name="medication" label="Medicación" defaultValue={initial.medication} disabled={!healthOpen} hint="Y qué hacer si la necesita durante la actividad." />
        <Area name="notes" label="Otras observaciones" defaultValue={initial.notes} disabled={!healthOpen} />
        {!hasConsent && canConsent ? (
          <label className="flex items-start gap-3">
            <input type="checkbox" name="healthConsent" className="mt-1 size-5 accent-foreground" />
            <span className="text-sm">
              <span className="font-medium">{CONSENTS.health.title}:</span> {CONSENTS.health.text}
            </span>
          </label>
        ) : null}
      </fieldset>
      <div>
        <SubmitButton pendingLabel="Guardando…">Guardar</SubmitButton>
      </div>
    </form>
  );
}

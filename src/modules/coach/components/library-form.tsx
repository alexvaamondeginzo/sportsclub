"use client";

import { useActionState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveExercise } from "../actions";
import { CATEGORIES, CATEGORY_LABELS, PHASE_LABELS, PHASES } from "../catalog";

export function ExerciseForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(saveExercise, null);
  const descError = state && !state.ok ? state.fieldErrors?.description?.[0] : undefined;
  return (
    <form action={action} className="grid max-w-4xl gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <TextField name="name" label="Nombre" maxLength={80} required state={state} className="sm:col-span-2" />
        <SelectField name="phase" label="Parte" defaultValue="main" options={PHASES.map((p) => ({ value: p, label: PHASE_LABELS[p] }))} state={state} />
        <SelectField name="category" label="Tipo" options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))} state={state} />
        <TextField name="minutes" label="Minutos" type="number" inputMode="numeric" min={1} max={120} defaultValue={10} required state={state} />
        <TextField name="material" label="Material" placeholder="Conos, balones…" maxLength={120} optional state={state} className="sm:col-span-3" />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="exercise-description">Cómo se hace</Label>
        <Textarea id="exercise-description" name="description" maxLength={1000} rows={4} aria-invalid={descError ? true : undefined} />
        {descError ? <p className="text-sm text-destructive">{descError}</p> : null}
      </div>
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Guardando…">
        Guardar ejercicio
      </SubmitButton>
    </form>
  );
}

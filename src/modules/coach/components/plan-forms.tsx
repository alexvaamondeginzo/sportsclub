"use client";

import { useActionState, useState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { addPlanItem, copyPlan } from "../actions";
import { PHASE_LABELS, PHASES, type Phase } from "../catalog";

export type LibraryOption = { value: string; label: string; phase: Phase; minutes: number; club: boolean };

const select =
  "field h-12 w-full cursor-pointer appearance-none bg-[image:var(--chevron)] bg-[length:18px] bg-[position:right_0_center] bg-no-repeat pr-8 pl-0 text-base text-foreground";

/** Add one exercise to the plan: from the library (MAGMA or the club's) or written by hand. */
export function PlanItemForm({ slug, sessionId, library }: { slug: string; sessionId: string; library: LibraryOption[] }) {
  const [state, action] = useActionState(addPlanItem, null);
  const [source, setSource] = useState(library[0]?.value ?? "custom");
  const picked = library.find((l) => l.value === source);
  const [phase, setPhase] = useState<Phase>(picked?.phase ?? "main");
  const errors = state && !state.ok ? state.fieldErrors?.source : undefined;

  return (
    <form action={action} className="grid gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <div className="grid content-start gap-1">
          <Label htmlFor="plan-source">Ejercicio</Label>
          <select
            id="plan-source"
            name="source"
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              const next = library.find((l) => l.value === e.target.value);
              if (next) setPhase(next.phase);
            }}
            aria-invalid={errors ? true : undefined}
            className={select}
          >
            {PHASES.map((p) => (
              <optgroup key={p} label={PHASE_LABELS[p]}>
                {library
                  .filter((l) => l.phase === p)
                  .map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label} · {l.minutes} min{l.club ? " · del club" : ""}
                    </option>
                  ))}
              </optgroup>
            ))}
            <option value="custom">Otro: lo escribo yo</option>
          </select>
          {errors ? <p className="text-sm text-destructive">{errors[0]}</p> : null}
        </div>
        <SelectField
          name="phase"
          label="Parte"
          value={phase}
          onChange={(e) => setPhase(e.target.value as Phase)}
          options={PHASES.map((p) => ({ value: p, label: PHASE_LABELS[p] }))}
          state={state}
        />
        <TextField
          key={source}
          name="minutes"
          label="Minutos"
          type="number"
          inputMode="numeric"
          min={1}
          max={120}
          defaultValue={picked?.minutes ?? ""}
          optional={source !== "custom"}
          state={state}
        />
        {source === "custom" ? <TextField name="name" label="Qué vais a hacer" maxLength={80} required state={state} className="sm:col-span-2" /> : null}
      </div>
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Añadiendo…">
        Añadir al plan
      </SubmitButton>
    </form>
  );
}

export function CopyPlanForm({ slug, sessionId, sessions }: { slug: string; sessionId: string; sessions: { value: string; label: string }[] }) {
  const [state, action] = useActionState(copyPlan, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-4" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <SelectField name="fromSessionId" label="Copiar el plan de" options={sessions} state={state} className="min-w-64" />
      <SubmitButton variant="outline" pendingLabel="Copiando…">
        Copiar plan
      </SubmitButton>
      <div className="basis-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

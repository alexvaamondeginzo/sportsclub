"use client";

import { useActionState, useState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { ageOn, LANZAROTE_MUNICIPALITIES, SEX_LABELS, SEXES, suggestedCategories, type CategoryLike } from "../catalog";
import { savePlayer } from "../actions";

type Initial = {
  firstName: string;
  lastName: string;
  birthDate: string;
  contactEmail: string;
  contactPhone: string;
  categoryId: string;
  levelId: string;
  joinedOn: string;
  sex: string;
  municipality: string;
  adapted: boolean;
};

export function PlayerForm({
  slug,
  playerId,
  initial,
  categories,
  levels,
  submitLabel,
}: {
  slug: string;
  playerId?: string;
  initial: Initial;
  categories: CategoryLike[];
  levels: { id: string; name: string; active: boolean }[];
  submitLabel: string;
}) {
  const [state, action] = useActionState(savePlayer, null);
  const [birth, setBirth] = useState(initial.birthDate);
  const [category, setCategory] = useState(initial.categoryId);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(birth);
  const suggestions = valid ? suggestedCategories(birth, categories) : [];
  const age = valid ? ageOn(birth) : null;
  const suggestion = suggestions.find((c) => c.id !== category);

  return (
    <form action={action} className="grid max-w-3xl gap-8" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      {playerId ? <input type="hidden" name="playerId" value={playerId} /> : null}
      <div className="grid gap-8 sm:grid-cols-2">
        <TextField name="firstName" label="Nombre" defaultValue={initial.firstName} required autoComplete="off" state={state} />
        <TextField name="lastName" label="Apellidos" defaultValue={initial.lastName} required autoComplete="off" state={state} />
      </div>
      <div className="grid gap-8 sm:grid-cols-2">
        <TextField
          name="birthDate"
          label="Fecha de nacimiento"
          type="date"
          optional
          value={birth}
          onChange={(e) => setBirth(e.target.value)}
          hint={age !== null ? `${age} años` : "Sirve para proponer la categoría y saber si los consentimientos los firma un tutor."}
          state={state}
        />
        <TextField name="joinedOn" label="Fecha de alta en el club" type="date" optional defaultValue={initial.joinedOn} state={state} />
      </div>
      <div className="grid gap-8 sm:grid-cols-2">
        <div className="grid gap-2">
          <SelectField
            name="categoryId"
            label="Categoría"
            optional
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={[{ value: "", label: "Sin categoría" }, ...categories.filter((c) => c.active || c.id === initial.categoryId).map((c) => ({ value: c.id, label: c.name }))]}
            state={state}
          />
          {suggestion ? (
            <p className="text-sm text-muted-foreground">
              Por edad le corresponde <strong className="text-foreground">{suggestion.name}</strong>.{" "}
              <button type="button" className="underline decoration-muted-foreground underline-offset-4 hover:decoration-foreground" onClick={() => setCategory(suggestion.id)}>
                Usar esta
              </button>
            </p>
          ) : null}
        </div>
        <SelectField
          name="levelId"
          label="Nivel"
          optional
          defaultValue={initial.levelId}
          options={[{ value: "", label: "Sin nivel" }, ...levels.filter((l) => l.active || l.id === initial.levelId).map((l) => ({ value: l.id, label: l.name }))]}
          state={state}
        />
      </div>
      <div className="grid gap-8 sm:grid-cols-2">
        <SelectField
          name="sex"
          label="Sexo"
          optional
          defaultValue={initial.sex}
          options={[{ value: "", label: "Sin indicar" }, ...SEXES.map((s) => ({ value: s, label: SEX_LABELS[s] }))]}
          state={state}
        />
        <div className="grid gap-2">
          <TextField
            name="municipality"
            label="Municipio"
            optional
            defaultValue={initial.municipality}
            list="municipalities"
            autoComplete="off"
            hint="Donde vive. Sirve para las estadísticas del club y del Cabildo."
            state={state}
          />
          <datalist id="municipalities">
            {LANZAROTE_MUNICIPALITIES.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>
      </div>
      <label className="flex max-w-2xl items-start gap-3">
        <input type="checkbox" name="adapted" defaultChecked={initial.adapted} className="mt-1 size-5 accent-foreground" />
        <span>
          <span className="font-medium">Deporte adaptado o inclusivo</span>
          <span className="block text-sm text-muted-foreground">Márcalo si practica con alguna adaptación por discapacidad. Solo cuenta para las estadísticas de inclusión.</span>
        </span>
      </label>
      <fieldset className="grid gap-8">
        <legend className="display mb-6 text-3xl">Contacto</legend>
        <div className="grid gap-8 sm:grid-cols-2">
          <TextField
            name="contactEmail"
            label="Correo"
            optional
            type="email"
            defaultValue={initial.contactEmail}
            hint="Del jugador o de la familia. Para que entren en la app, invítalos desde la ficha."
            state={state}
          />
          <TextField name="contactPhone" label="Teléfono" type="tel" optional defaultValue={initial.contactPhone} state={state} />
        </div>
      </fieldset>
      <div>
        <SubmitButton pendingLabel="Guardando…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

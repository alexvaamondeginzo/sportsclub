"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { loadSportCategories, saveCategory, saveLevel, setCatalogActive } from "../actions";

export function CategoryForm({
  slug,
  category,
}: {
  slug: string;
  category?: { id: string; name: string; min_age: number | null; max_age: number | null; active: boolean };
}) {
  const [state, action] = useActionState(saveCategory, null);
  return (
    <div className={category ? "grid gap-3 border-b border-border py-5" : "grid gap-3"}>
      <form
        action={action}
        className="grid gap-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
        noValidate
        key={category ? `${category.id}-${category.name}-${category.min_age}-${category.max_age}` : undefined}
      >
        <input type="hidden" name="slug" value={slug} />
        {category ? <input type="hidden" name="id" value={category.id} /> : null}
        <TextField name="name" label="Nombre" defaultValue={category?.name ?? ""} placeholder="Ej.: Sub-13" required state={state} />
        <TextField name="minAge" label="Edad mínima" type="number" min={0} max={120} defaultValue={category?.min_age ?? ""} state={state} />
        <TextField name="maxAge" label="Edad máxima" type="number" min={0} max={120} defaultValue={category?.max_age ?? ""} state={state} />
        <div className="flex gap-2">
          <SubmitButton variant={category ? "outline" : "default"} pendingLabel="Guardando…">
            {category ? "Guardar" : "Añadir categoría"}
          </SubmitButton>
        </div>
      </form>
      {category ? (
        <form action={setCatalogActive} className="flex items-center gap-3">
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="id" value={category.id} />
          <input type="hidden" name="kind" value="category" />
          <input type="hidden" name="active" value={category.active ? "false" : "true"} />
          {!category.active ? <span className="text-sm text-muted-foreground">Archivada: no se ofrece en las fichas nuevas.</span> : null}
          <SubmitButton variant="ghost" size="sm">
            {category.active ? "Archivar" : "Recuperar"}
          </SubmitButton>
        </form>
      ) : null}
      <FormMessage state={state} />
    </div>
  );
}

export function LevelForm({ slug, level }: { slug: string; level?: { id: string; name: string; active: boolean } }) {
  const [state, action] = useActionState(saveLevel, null);
  return (
    <div className={level ? "grid gap-3 border-b border-border py-5" : "grid gap-3"}>
      <form action={action} className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" noValidate key={level ? `${level.id}-${level.name}` : undefined}>
        <input type="hidden" name="slug" value={slug} />
        {level ? <input type="hidden" name="id" value={level.id} /> : null}
        <TextField name="name" label="Nombre" defaultValue={level?.name ?? ""} placeholder="Ej.: Iniciación" required state={state} />
        <SubmitButton variant={level ? "outline" : "default"} pendingLabel="Guardando…">
          {level ? "Guardar" : "Añadir nivel"}
        </SubmitButton>
      </form>
      {level ? (
        <form action={setCatalogActive} className="flex items-center gap-3">
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="id" value={level.id} />
          <input type="hidden" name="kind" value="level" />
          <input type="hidden" name="active" value={level.active ? "false" : "true"} />
          {!level.active ? <span className="text-sm text-muted-foreground">Archivado.</span> : null}
          <SubmitButton variant="ghost" size="sm">
            {level.active ? "Archivar" : "Recuperar"}
          </SubmitButton>
        </form>
      ) : null}
      <FormMessage state={state} />
    </div>
  );
}

export function LoadSportCategories({ slug, sportLabel }: { slug: string; sportLabel: string }) {
  const [state, action] = useActionState(loadSportCategories, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-4">
      <input type="hidden" name="slug" value={slug} />
      <SubmitButton variant="outline" pendingLabel="Cargando…">
        Cargar categorías de {sportLabel.toLowerCase()}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

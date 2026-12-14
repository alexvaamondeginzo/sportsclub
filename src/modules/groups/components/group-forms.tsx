"use client";

import { useActionState, useMemo, useState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { addCoach, addToRoster, saveGroup } from "../actions";

export function GroupForm({
  slug,
  groupId,
  name,
  categoryId,
  categories,
  submitLabel,
  term = "grupo",
}: {
  slug: string;
  groupId?: string;
  name: string;
  categoryId: string;
  categories: { id: string; name: string }[];
  submitLabel: string;
  /** The club's word for a group, in lower case: «equipo» in team sports. */
  term?: string;
}) {
  const [state, action] = useActionState(saveGroup, null);
  return (
    <form action={action} className="grid max-w-3xl gap-7 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {groupId ? <input type="hidden" name="groupId" value={groupId} /> : null}
      <TextField name="name" label={`Nombre del ${term}`} defaultValue={name} placeholder="Ej.: Infantil A, martes y jueves" required state={state} />
      <SelectField
        name="categoryId"
        label="Categoría"
        defaultValue={categoryId}
        options={[{ value: "", label: "Varias" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
      />
      <SubmitButton pendingLabel="Guardando…">{submitLabel}</SubmitButton>
      <div className="sm:col-span-3">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

type Candidate = { id: string; name: string; categoryId: string | null; categoryName: string | null };

/** Pick players to add; those of the group's category are listed first and pre-filtered. */
export function AddPlayers({
  slug,
  groupId,
  candidates,
  groupCategoryId,
}: {
  slug: string;
  groupId: string;
  candidates: Candidate[];
  groupCategoryId: string | null;
}) {
  const [state, action] = useActionState(addToRoster, null);
  const [onlyCategory, setOnlyCategory] = useState(!!groupCategoryId);
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return candidates.filter(
      (c) => (!onlyCategory || c.categoryId === groupCategoryId) && words.every((w) => c.name.toLowerCase().includes(w)),
    );
  }, [candidates, onlyCategory, groupCategoryId, q]);

  if (candidates.length === 0) return <p className="text-muted-foreground">Todos los jugadores activos que puedes ver ya están en este grupo.</p>;

  return (
    <form action={action} className="grid gap-6">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="groupId" value={groupId} />
      <div className="flex flex-wrap items-end gap-6">
        <label className="grid min-w-60 flex-1 gap-1">
          <span className="text-sm text-muted-foreground">Buscar</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} className="field h-11 text-base" placeholder="Nombre o apellidos" />
        </label>
        {groupCategoryId ? (
          <label className="flex items-center gap-3 pb-3">
            <input type="checkbox" checked={onlyCategory} onChange={(e) => setOnlyCategory(e.target.checked)} className="size-5 accent-foreground" />
            Solo de la categoría del grupo
          </label>
        ) : null}
      </div>
      <ul className="grid max-h-96 overflow-y-auto border-t border-border sm:grid-cols-2">
        {list.map((c) => (
          <li key={c.id} className="border-b border-border">
            <label className="flex cursor-pointer items-center gap-4 py-3 pr-4 hover:bg-muted/60">
              <input type="checkbox" name="playerIds" value={c.id} className="size-5 accent-foreground" />
              <span className="min-w-0">
                <span className="block truncate">{c.name}</span>
                <span className="block text-sm text-muted-foreground">{c.categoryName ?? "Sin categoría"}</span>
              </span>
            </label>
          </li>
        ))}
        {list.length === 0 ? <li className="py-4 text-muted-foreground">Ningún jugador coincide.</li> : null}
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Añadiendo…">Añadir al grupo</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function AddCoach({ slug, groupId, staff }: { slug: string; groupId: string; staff: { memberId: string; label: string }[] }) {
  const [state, action] = useActionState(addCoach, null);
  if (staff.length === 0) return <p className="text-muted-foreground">Todo el equipo técnico ya está en este grupo, o aún no hay entrenadores en el club.</p>;
  return (
    <form action={action} className="grid max-w-3xl gap-6 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="groupId" value={groupId} />
      <SelectField name="memberId" label="Persona del equipo técnico" options={staff.map((s) => ({ value: s.memberId, label: s.label }))} />
      <label className="flex items-center gap-3 pb-3">
        <input type="checkbox" name="lead" value="true" className="size-5 accent-foreground" />
        Responsable del grupo
      </label>
      <SubmitButton variant="outline" pendingLabel="Añadiendo…">
        Añadir
      </SubmitButton>
      <div className="sm:col-span-3">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

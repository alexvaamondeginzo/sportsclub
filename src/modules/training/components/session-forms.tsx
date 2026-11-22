"use client";

import { cap } from "@/core/sports";
import { useActionState, useState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { cancelSession, deleteSession, restoreSession, saveSession } from "../actions";

type Option = { value: string; label: string };

export function SessionForm({
  slug,
  sessionId,
  groups,
  initial,
  courts,
  coaches,
  submitLabel,
  place = "pista",
  group = "Grupo",
}: {
  slug: string;
  sessionId?: string;
  groups: Option[];
  initial: { groupId: string; day: string; startTime: string; endTime: string; courtId: string; coachId: string; notes: string };
  courts: Option[];
  coaches: Option[];
  submitLabel: string;
  /** The sport's words: «pista»/«campo», «Grupo»/«Equipo». */
  place?: string;
  group?: string;
}) {
  const [state, action] = useActionState(saveSession, null);
  return (
    <form action={action} className="grid max-w-4xl gap-7" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {sessionId ? <input type="hidden" name="sessionId" value={sessionId} /> : null}
      <FormMessage state={state} />
      {sessionId ? (
        <input type="hidden" name="groupId" value={initial.groupId} />
      ) : (
        <SelectField name="groupId" label={group} defaultValue={initial.groupId} options={groups} state={state} />
      )}
      <div className="grid gap-7 sm:grid-cols-3">
        <TextField name="day" label="Día" type="date" defaultValue={initial.day} required state={state} />
        <TextField name="startTime" label="Empieza" type="time" defaultValue={initial.startTime} required state={state} />
        <TextField name="endTime" label="Termina" type="time" defaultValue={initial.endTime} required state={state} />
      </div>
      <div className="grid gap-7 sm:grid-cols-2">
        <SelectField name="courtId" label={cap(place)} defaultValue={initial.courtId} options={[{ value: "", label: `Sin ${place} asignad${place === "pista" ? "a" : "o"}` }, ...courts]} />
        <SelectField name="coachId" label="Entrenador de esta sesión" defaultValue={initial.coachId} options={[{ value: "", label: "Los del grupo" }, ...coaches]} />
      </div>
      <TextField name="notes" label="Nota para el equipo técnico" defaultValue={initial.notes} placeholder="Opcional" state={state} />
      <div>
        <SubmitButton pendingLabel="Guardando…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

export function SessionStatusControls({ slug, sessionId, status, extra }: { slug: string; sessionId: string; status: string; extra: boolean }) {
  const [cState, cancel] = useActionState(cancelSession, null);
  const [rState, restore] = useActionState(restoreSession, null);
  const [dState, del] = useActionState(deleteSession, null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <div className="grid max-w-3xl gap-8">
      {status === "scheduled" ? (
        <form action={cancel} className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" noValidate>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="sessionId" value={sessionId} />
          <TextField name="reason" label="Motivo de la cancelación" placeholder="Ej.: pista ocupada por un torneo" required state={cState} />
          <SubmitButton variant="destructive" pendingLabel="Cancelando…">
            Cancelar sesión
          </SubmitButton>
        </form>
      ) : null}
      {status === "cancelled" ? (
        <form action={restore}>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="sessionId" value={sessionId} />
          <SubmitButton variant="outline" pendingLabel="Recuperando…">
            Recuperar sesión
          </SubmitButton>
        </form>
      ) : null}
      <FormMessage state={cState ?? rState} />
      {extra ? (
        <div className="grid gap-3">
          {confirmDelete ? (
            <form action={del} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="sessionId" value={sessionId} />
              <span>Se borra la sesión con sus respuestas y su lista.</span>
              <SubmitButton variant="destructive" size="sm" pendingLabel="Borrando…">
                Sí, borrar
              </SubmitButton>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                No
              </Button>
            </form>
          ) : (
            <div>
              <Button type="button" variant="ghost" onClick={() => setConfirmDelete(true)}>
                Borrar sesión extra
              </Button>
            </div>
          )}
          <FormMessage state={dState} />
        </div>
      ) : null}
    </div>
  );
}

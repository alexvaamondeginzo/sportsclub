"use client";

import { useActionState, useState } from "react";
import { FormMessage, SelectField, SubmitButton } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { PLAYER_STATUS_LABELS, PLAYER_STATUSES, type PlayerStatus } from "../catalog";
import { deletePlayer, setPlayerStatus } from "../actions";

export function PlayerStatusControl({ slug, playerId, status, name }: { slug: string; playerId: string; status: PlayerStatus; name: string }) {
  const [state, action] = useActionState(setPlayerStatus, null);
  const [delState, del] = useActionState(deletePlayer, null);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="grid gap-8">
      <form action={action} className="grid max-w-xl gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="playerId" value={playerId} />
        <SelectField name="status" label="Estado" defaultValue={status} options={PLAYER_STATUSES.map((s) => ({ value: s, label: PLAYER_STATUS_LABELS[s] }))} />
        <SubmitButton variant="outline" pendingLabel="Guardando…">
          Guardar estado
        </SubmitButton>
      </form>
      <FormMessage state={state} />
      <p className="max-w-2xl text-sm text-muted-foreground">
        «Baja» guarda la fecha de hoy y conserva la ficha y su historial. Eliminar la ficha es definitivo: úsalo solo si se creó por error o si la familia
        pide que se borren sus datos.
      </p>
      <div className="grid gap-3 rounded-2xl p-6 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--destructive)_45%,transparent)]">
        {confirming ? (
          <form action={del} className="grid gap-3">
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="playerId" value={playerId} />
            <p className="display text-3xl">¿Eliminar la ficha de {name}?</p>
            <p className="text-sm text-muted-foreground">Se borran la ficha, sus grupos, tutores vinculados y consentimientos. No se puede deshacer.</p>
            <div className="flex flex-wrap gap-2">
              <SubmitButton variant="destructive" pendingLabel="Eliminando…">
                Sí, eliminar la ficha
              </SubmitButton>
              <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
                Cancelar
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="display text-2xl">Eliminar ficha</p>
            <Button type="button" variant="destructive" onClick={() => setConfirming(true)}>
              Eliminar ficha
            </Button>
          </div>
        )}
        <FormMessage state={delState} />
      </div>
    </div>
  );
}

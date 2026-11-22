"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addPlayerNote, confirmPlayer } from "../actions";

/** «A prueba» → «Confirmar alta». */
export function ConfirmPlayer({ slug, playerId, name }: { slug: string; playerId: string; name: string }) {
  const [state, action] = useActionState(confirmPlayer, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="panel flex flex-wrap items-center justify-between gap-4 p-6">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
      <div>
        <p className="display text-2xl">{name} está a prueba</p>
        <p className="text-sm text-muted-foreground">Sale en las listas de su grupo. Hasta confirmar el alta no se le cobran cuotas ni se invita a su familia en bloque.</p>
      </div>
      <SubmitButton pendingLabel="Confirmando…">Confirmar alta</SubmitButton>
      <div className="w-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

/** A new coach's observation. */
export function PlayerNoteForm({ slug, playerId }: { slug: string; playerId: string }) {
  const [state, action] = useActionState(addPlayerNote, null);
  const error = state && !state.ok ? state.fieldErrors?.body?.[0] : undefined;
  return (
    <form action={action} className="grid max-w-3xl gap-3" key={state?.ok ? "sent" : "draft"}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
      <Label htmlFor="note-body">Nueva observación</Label>
      <Textarea id="note-body" name="body" rows={3} maxLength={1000} placeholder="Ej.: Mejora mucho el saque. Trabajar el revés." aria-invalid={error ? true : undefined} />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton variant="outline" pendingLabel="Guardando…">
          Guardar observación
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

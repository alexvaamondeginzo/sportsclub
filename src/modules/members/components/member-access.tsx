"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { removeMember, setMemberStatus } from "../actions";

/** Suspend / reactivate, and remove with an in-page confirmation step. */
export function MemberAccess({
  slug,
  userId,
  name,
  status,
}: {
  slug: string;
  userId: string;
  name: string;
  status: "active" | "suspended";
}) {
  const [statusState, statusAction] = useActionState(setMemberStatus, null);
  const [removeState, removeAction] = useActionState(removeMember, null);
  const [confirming, setConfirming] = useState(false);
  const suspended = status === "suspended";

  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <FormMessage state={statusState} />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="display text-2xl">{suspended ? "Acceso suspendido" : "Acceso activo"}</p>
            <p className="text-sm text-muted-foreground">
              {suspended
                ? "No puede entrar en el club. Sus datos y roles se conservan."
                : "Si lo suspendes, deja de poder entrar al momento. Podrás reactivarlo cuando quieras."}
            </p>
          </div>
          <form action={statusAction}>
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="userId" value={userId} />
            <input type="hidden" name="status" value={suspended ? "active" : "suspended"} />
            <SubmitButton variant="outline" pendingLabel="Guardando…">
              {suspended ? "Reactivar acceso" : "Suspender acceso"}
            </SubmitButton>
          </form>
        </div>
      </div>

      <div className="grid gap-3 rounded-2xl p-6 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--destructive)_45%,transparent)]">
        <FormMessage state={removeState} />
        {confirming ? (
          <form action={removeAction} className="grid gap-3">
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="userId" value={userId} />
            <p className="display text-3xl">¿Quitar a {name} del club?</p>
            <p className="text-sm text-muted-foreground">
              Perderá todos sus roles y el acceso. Para volver tendría que recibir una invitación nueva. Queda constancia en
              el registro de actividad.
            </p>
            <div className="flex flex-wrap gap-2">
              <SubmitButton variant="destructive" pendingLabel="Quitando…">
                Sí, quitar del club
              </SubmitButton>
              <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
                Cancelar
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="display text-2xl">Quitar del club</p>
              <p className="text-sm text-muted-foreground">Definitivo: pierde todos sus roles.</p>
            </div>
            <Button type="button" variant="destructive" onClick={() => setConfirming(true)}>
              Quitar del club
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

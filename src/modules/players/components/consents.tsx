"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { CONSENTS, CONSENT_VERSION, type ConsentKind } from "../catalog";
import { grantConsent, revokeConsent } from "../actions";

export type ConsentState = {
  id: string;
  method: "app" | "paper" | "online";
  grantedAt: string; // already formatted
  grantedBy: string | null;
  version: string;
} | null;

/**
 * One consent: its state, and the actions this person may take.
 * Families accept in the app; staff record a signed paper form; either
 * may withdraw it.
 */
export function ConsentRow({
  slug,
  playerId,
  kind,
  current,
  canAccept,
  canRecordPaper,
}: {
  slug: string;
  playerId: string;
  kind: ConsentKind;
  current: ConsentState;
  canAccept: boolean;
  canRecordPaper: boolean;
}) {
  const [grantState, grant] = useActionState(grantConsent, null);
  const [revokeState, revoke] = useActionState(revokeConsent, null);
  const [confirm, setConfirm] = useState(false);
  const c = CONSENTS[kind];
  const hidden = (
    <>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
    </>
  );

  return (
    <li className="grid gap-4 border-b border-border py-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <p className="display text-3xl">
            {c.title}
            {c.required ? <span className="ml-3 align-middle text-base text-muted-foreground">Necesario</span> : null}
          </p>
          <p className="mt-1 text-muted-foreground">{c.summary}</p>
        </div>
        <p className={current ? "display text-xl" : "display text-xl text-muted-foreground"}>
          {current ? (current.method === "paper" ? "Firmado en papel" : current.method === "online" ? "Aceptado en la inscripción online" : "Aceptado en la app") : "Pendiente"}
        </p>
      </div>

      {current ? (
        <p className="text-sm text-muted-foreground">
          {current.method === "paper" ? "Registrado" : "Aceptado"} el {current.grantedAt}
          {current.grantedBy ? ` por ${current.grantedBy}` : ""} · texto {current.version}
        </p>
      ) : null}

      <details className="group max-w-3xl text-sm text-foreground/80">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Leer el texto completo</summary>
        <p className="mt-3 leading-relaxed">{c.text}</p>
        <p className="mt-2 text-muted-foreground">Versión {CONSENT_VERSION}</p>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        {!current && canAccept ? (
          <form action={grant}>
            {hidden}
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="method" value="app" />
            <SubmitButton size="sm" pendingLabel="Guardando…">
              Acepto
            </SubmitButton>
          </form>
        ) : null}
        {!current && canRecordPaper ? (
          <form action={grant}>
            {hidden}
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="method" value="paper" />
            <SubmitButton variant="outline" size="sm" pendingLabel="Guardando…">
              Registrar firmado en papel
            </SubmitButton>
          </form>
        ) : null}
        {current && (canAccept || canRecordPaper) ? (
          confirm ? (
            <form action={revoke} className="flex flex-wrap items-center gap-3">
              {hidden}
              <input type="hidden" name="consentId" value={current.id} />
              <span className="text-sm">Se guarda que se retiró hoy; el historial se conserva.</span>
              <SubmitButton variant="destructive" size="sm" pendingLabel="Retirando…">
                Sí, retirar
              </SubmitButton>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirm(false)}>
                Cancelar
              </Button>
            </form>
          ) : (
            <Button type="button" variant="ghost" size="sm" onClick={() => setConfirm(true)}>
              Retirar consentimiento
            </Button>
          )
        ) : null}
      </div>
      <FormMessage state={revokeState ?? grantState} />
    </li>
  );
}

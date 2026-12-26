"use client";

import { useActionState, useState } from "react";
import { CopyField } from "@/components/forms/copy-field";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { RELATIONSHIP_LABELS, RELATIONSHIPS, type Relationship } from "../catalog";
import { cancelFamilyInvitation, inviteFamily, renewFamilyInvitation, unlinkGuardian, updateGuardian } from "../actions";

const check = "size-5 accent-foreground";

export function FamilyInviteForm({ slug, playerId, canInvitePlayer }: { slug: string; playerId: string; canInvitePlayer: boolean }) {
  const [state, action] = useActionState(inviteFamily, null);
  const [role, setRole] = useState<"guardian" | "player">("guardian");
  return (
    <div className="grid gap-6">
      <form action={action} className="grid gap-7" noValidate>
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="playerId" value={playerId} />
        <div className="grid gap-7 sm:grid-cols-2">
          <TextField name="email" label="Correo electrónico" type="email" autoComplete="off" required state={state} />
          <SelectField
            name="role"
            label="Invitar como"
            value={role}
            onChange={(e) => setRole(e.target.value as "guardian" | "player")}
            options={[
              { value: "guardian", label: "Tutor (madre, padre o tutor legal)" },
              ...(canInvitePlayer ? [{ value: "player", label: "El propio jugador (mayor de edad)" }] : []),
            ]}
          />
        </div>
        {role === "guardian" ? (
          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
            <SelectField
              name="relationship"
              label="Parentesco"
              defaultValue="legal_guardian"
              options={RELATIONSHIPS.map((r) => ({ value: r, label: RELATIONSHIP_LABELS[r] }))}
            />
            <label className="flex items-center gap-3 pb-3">
              <input type="checkbox" name="canManage" defaultChecked className={check} />
              <span>Puede gestionar</span>
            </label>
            <label className="flex items-center gap-3 pb-3">
              <input type="checkbox" name="receivesComms" defaultChecked className={check} />
              <span>Recibe avisos</span>
            </label>
          </div>
        ) : null}
        <p className="text-sm text-muted-foreground">
          «Puede gestionar» le permite firmar consentimientos y responder a convocatorias. Sin marcarlo, solo consulta.
        </p>
        <div>
          <SubmitButton pendingLabel="Creando…">Crear invitación</SubmitButton>
        </div>
      </form>
      <FormMessage state={state} />
      {state?.ok && state.data ? (
        <>
          <CopyField label="Enlace de invitación" value={state.data.inviteUrl} />
          <p className="text-sm text-muted-foreground">
            Envíale este enlace a {state.data.email}. Solo se muestra ahora y caduca en 7 días. Al aceptarlo queda vinculado a este jugador.
          </p>
        </>
      ) : null}
    </div>
  );
}

export function GuardianRow({
  slug,
  playerId,
  userId,
  name,
  email,
  phone,
  relationship,
  canManage,
  receivesComms,
  editable,
}: {
  slug: string;
  playerId: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  relationship: Relationship | null;
  canManage: boolean;
  receivesComms: boolean;
  editable: boolean;
}) {
  const [state, action] = useActionState(updateGuardian, null);
  const [unlinkState, unlinkAction] = useActionState(unlinkGuardian, null);
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-6">
      <div className="min-w-[min(100%,16rem)] flex-1">
        <p className="display text-3xl">{name || email}</p>
        <p className="mt-1 text-muted-foreground">
          {relationship ? RELATIONSHIP_LABELS[relationship] : "Tutor"}, {email}
          {phone ? `, ${phone}` : ""}
        </p>
      </div>
      {editable ? (
        <div className="grid gap-3">
          <form action={action} className="flex flex-wrap items-center gap-5">
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="playerId" value={playerId} />
            <input type="hidden" name="userId" value={userId} />
            <label className="flex items-center gap-3">
              <input type="checkbox" name="canManage" defaultChecked={canManage} className={check} />
              Puede gestionar
            </label>
            <label className="flex items-center gap-3">
              <input type="checkbox" name="receivesComms" defaultChecked={receivesComms} className={check} />
              Recibe avisos
            </label>
            <SubmitButton variant="outline" size="sm" pendingLabel="Guardando…">
              Guardar
            </SubmitButton>
            {confirming ? null : (
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(true)}>
                Desvincular
              </Button>
            )}
          </form>
          {confirming ? (
            <form action={unlinkAction} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="playerId" value={playerId} />
              <input type="hidden" name="userId" value={userId} />
              <span className="text-sm">Dejará de ver a este jugador. Su cuenta sigue en el club.</span>
              <SubmitButton variant="destructive" size="sm" pendingLabel="Desvinculando…">
                Sí, desvincular
              </SubmitButton>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                Cancelar
              </Button>
            </form>
          ) : null}
          <FormMessage state={unlinkState ?? state} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {canManage ? "Puede gestionar" : "Solo consulta"}, {receivesComms ? "Recibe avisos" : "No recibe avisos"}
        </p>
      )}
    </li>
  );
}

export function PendingFamilyInvitation({
  slug,
  playerId,
  invitationId,
  email,
  detail,
}: {
  slug: string;
  playerId: string;
  invitationId: string;
  email: string;
  detail: string;
}) {
  const [state, action] = useActionState(renewFamilyInvitation, null);
  return (
    <li className="grid gap-3 border-b border-border py-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-medium">{email}</p>
          <p className="text-sm text-muted-foreground">{detail}</p>
        </div>
        <form action={action}>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="playerId" value={playerId} />
          <input type="hidden" name="invitationId" value={invitationId} />
          <SubmitButton variant="outline" size="sm" pendingLabel="Creando…">
            Nuevo enlace
          </SubmitButton>
        </form>
        <form action={cancelFamilyInvitation}>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="playerId" value={playerId} />
          <input type="hidden" name="invitationId" value={invitationId} />
          <Button type="submit" variant="ghost" size="sm">
            Anular
          </Button>
        </form>
      </div>
      {state ? <FormMessage state={state} /> : null}
      {state?.ok && state.data ? <CopyField label={`Enlace nuevo para ${email}`} value={state.data.inviteUrl} /> : null}
    </li>
  );
}

"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { ROLE_LABELS, STAFF_ROLES, type Role } from "@/core/auth/roles";
import { setMemberRoles } from "../actions";

const ROLE_HELP: Record<(typeof STAFF_ROLES)[number], string> = {
  admin: "Todo el club: ajustes, miembros, permisos y registro de actividad.",
  coach: "Sus grupos: jugadores, sesiones, asistencia y avisos.",
  assistant: "Apoyo en sus grupos: ver jugadores y pasar lista.",
};

export function MemberRolesForm({
  slug,
  userId,
  roles,
  otherRoles,
  disabled,
}: {
  slug: string;
  userId: string;
  roles: Role[];
  /** Family roles, shown but not editable here. */
  otherRoles: Role[];
  disabled: boolean;
}) {
  const [state, action] = useActionState(setMemberRoles, null);
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="userId" value={userId} />
      <FormMessage state={state} />
      <fieldset className="grid gap-2" disabled={disabled}>
        <legend className="sr-only">Roles</legend>
        {STAFF_ROLES.map((r) => (
          <label
            key={r}
            className="flex cursor-pointer items-start gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-white/[0.04] has-[:checked]:bg-brand/10 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
          >
            <input
              type="checkbox"
              name="roles"
              value={r}
              defaultChecked={roles.includes(r)}
              className="mt-1 size-4 accent-[var(--brand-fill)]"
            />
            <span>
              <span className="block font-medium">{ROLE_LABELS[r]}</span>
              <span className="block text-sm text-muted-foreground">{ROLE_HELP[r]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {otherRoles.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          También es {otherRoles.map((r) => ROLE_LABELS[r].toLowerCase()).join(" y ")}; eso se gestiona desde la ficha del jugador.
        </p>
      ) : null}
      {disabled ? null : (
        <div>
          <SubmitButton pendingLabel="Guardando…">Guardar roles</SubmitButton>
        </div>
      )}
    </form>
  );
}

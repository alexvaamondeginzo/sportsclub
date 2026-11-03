"use client";

import { useActionState } from "react";
import { CopyField } from "@/components/forms/copy-field";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { regenerateInvitation, revokeInvitation } from "../actions";

/** One pending invitation: get a new link (shown once) or cancel it. */
export function PendingInvitation({
  slug,
  invitationId,
  email,
  detail,
}: {
  slug: string;
  invitationId: string;
  email: string;
  detail: string;
}) {
  const [state, action] = useActionState(regenerateInvitation, null);
  return (
    <li className="grid gap-3 rounded-lg px-4 py-4 transition-colors hover:bg-white/[0.04]">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{email}</p>
          <p className="text-sm text-muted-foreground">{detail}</p>
        </div>
        <form action={action}>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="invitationId" value={invitationId} />
          <SubmitButton variant="outline" size="sm" pendingLabel="Creando…">
            Nuevo enlace
          </SubmitButton>
        </form>
        <form action={revokeInvitation}>
          <input type="hidden" name="slug" value={slug} />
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

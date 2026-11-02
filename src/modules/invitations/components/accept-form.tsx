"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { acceptInvitation } from "../actions";

export function AcceptInvitationForm({ token, clubName }: { token: string; clubName: string }) {
  const [state, action] = useActionState(acceptInvitation, null);
  return (
    <form action={action} className="grid gap-4">
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <div>
        <SubmitButton pendingLabel="Uniéndote…">Unirme a {clubName}</SubmitButton>
      </div>
    </form>
  );
}

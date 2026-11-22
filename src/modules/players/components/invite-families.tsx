"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { inviteAllFamilies } from "../actions";

/**
 * "Invitar a las familias": one tap sends the invitation to every family
 * still missing. `families` comes from a dry run on the server.
 */
export function InviteFamilies({ slug, families, players }: { slug: string; families: number; players: number }) {
  const [state, action, pending] = useActionState(inviteAllFamilies, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="panel grid gap-4 p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <input type="hidden" name="slug" value={slug} />
      <div className="grid gap-1">
        <p className="font-medium">
          {players === 1 ? "1 jugador tiene correo" : `${players} jugadores tienen correo`} pero aún sin familia en la app.
        </p>
        <p className="text-sm text-muted-foreground">
          Mandamos {families === 1 ? "1 invitación" : `${families} invitaciones`}: los hermanos con el mismo correo van en una sola, y los
          mayores de 18 reciben la suya propia.
        </p>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Enviando…" : "Invitar a las familias"}
      </Button>
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

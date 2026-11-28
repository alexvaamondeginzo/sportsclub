"use client";

import { useActionState } from "react";
import { CopyField } from "@/components/forms/copy-field";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { removeCalendarFeed, renewCard, rotateCalendarFeed } from "../actions";

/** Creates (or replaces) the private calendar link and shows it once, with how to add it. */
export function CalendarLinkForm({ slug, hasFeed }: { slug: string; hasFeed: boolean }) {
  const [state, action] = useActionState(rotateCalendarFeed, null);
  const [removed, remove] = useActionState(removeCalendarFeed, null);
  const url = state?.ok ? state.data?.url : undefined;
  return (
    <div className="grid gap-4">
      <FormMessage state={state} />
      <FormMessage state={removed} />
      {url ? (
        <div className="grid gap-3">
          <CopyField label="Enlace de tu calendario" value={url} />
          <a href={url.replace(/^https?:/, "webcal:")} className="display text-lg underline underline-offset-4">
            Abrir en el calendario de este móvil
          </a>
          <ul className="grid list-disc gap-1 pl-5 text-sm text-muted-foreground">
            <li>Google Calendar: en el ordenador, «Otros calendarios» → «+» → «Desde URL» y pega el enlace.</li>
            <li>iPhone: toca «Abrir en el calendario de este móvil» y «Suscribirse».</li>
            <li>Outlook: «Agregar calendario» → «Suscribirse desde la web».</li>
          </ul>
          <p className="text-sm text-muted-foreground">
            Es personal: quien lo tenga ve los entrenamientos y partidos de tus jugadores. No lo compartas. Se actualiza solo.
          </p>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <form action={action}>
          <input type="hidden" name="slug" value={slug} />
          <SubmitButton variant={hasFeed && !url ? "outline" : "default"} pendingLabel="Creando…">
            {hasFeed || url ? "Crear un enlace nuevo" : "Crear mi enlace de calendario"}
          </SubmitButton>
        </form>
        {hasFeed && !url ? (
          <form action={remove}>
            <input type="hidden" name="slug" value={slug} />
            <SubmitButton variant="ghost" pendingLabel="Anulando…">
              Anular el enlace
            </SubmitButton>
          </form>
        ) : null}
      </div>
      {hasFeed && !url ? (
        <p className="text-sm text-muted-foreground">Ya tienes un enlace activo. Si creas uno nuevo, el anterior deja de funcionar.</p>
      ) : null}
    </div>
  );
}

export function RenewCardButton({ slug, playerId, issued }: { slug: string; playerId: string; issued: boolean }) {
  const [state, action] = useActionState(renewCard, null);
  return (
    <form action={action} className="grid gap-2">
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
      <div>
        <SubmitButton variant={issued ? "outline" : "default"} size={issued ? "sm" : "default"} pendingLabel="Un momento…">
          {issued ? "Renovar carnet (anula el QR anterior)" : "Crear el carnet"}
        </SubmitButton>
      </div>
    </form>
  );
}

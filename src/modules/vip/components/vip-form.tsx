"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import type { ActionResult } from "@/core/errors/result";
import { submitVipLead } from "../actions";

const SPORTS = ["Fútbol", "Fútbol sala", "Baloncesto", "Balonmano", "Voleibol", "Tenis", "Pádel", "Bádminton", "Atletismo", "Natación", "Lucha canaria", "Rugby", "Hockey", "Gimnasia", "Ciclismo", "Artes marciales"];

/** «MAGMA for VIP Clubs»: the few details the team needs to write back. */
export function VipForm() {
  // If the site was updated while the page was open, the old page can no longer
  // reach the server: say so plainly instead of showing the error page.
  const [state, action] = useActionState(async (prev: ActionResult | null, formData: FormData): Promise<ActionResult> => {
    try {
      return await submitVipLead(prev, formData);
    } catch {
      return { ok: false, error: "La página se ha actualizado mientras la tenías abierta. Recárgala y vuelve a enviarlo, por favor." };
    }
  }, null);
  const [consent, setConsent] = useState(false);

  if (state?.ok) {
    return (
      <div role="status" className="grid gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-8">
        <p className="display text-3xl text-primary">¡Recibido!</p>
        <p className="text-lg">{state.message}</p>
      </div>
    );
  }

  const consentError = state && !state.ok ? state.fieldErrors?.consent?.[0] : undefined;
  return (
    <form action={action} className="grid gap-5" noValidate aria-label="Cuéntanos un poco">
      {/* Bots fill every field; people never see this one. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Web
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <TextField name="clubName" label="Nombre del club" autoComplete="organization" required state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="sport" label="Deporte" list="vip-sports" required state={state} />
        <TextField name="city" label="Pueblo o ciudad" autoComplete="address-level2" required state={state} />
      </div>
      <datalist id="vip-sports">
        {SPORTS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <TextField name="contactName" label="Tu nombre" autoComplete="name" required state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="email" label="Correo" type="email" autoComplete="email" required state={state} />
        <TextField name="phone" label="WhatsApp" type="tel" autoComplete="tel" inputMode="tel" placeholder="600 000 000" hint="Te escribiremos por aquí." required state={state} />
      </div>
      <label className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
        <input
          type="checkbox"
          name="consent"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-primary"
          aria-invalid={consentError ? true : undefined}
          aria-describedby={consentError ? "vip-consent-error" : undefined}
        />
        <span>
          Vale, podéis usar estos datos solo para escribirme sobre la web del club.{" "}
          <Link href="/legal/privacidad" className="font-semibold text-foreground underline underline-offset-4">
            Ver privacidad
          </Link>
          {consentError ? (
            <span id="vip-consent-error" className="mt-1 block font-medium text-destructive">
              {consentError}
            </span>
          ) : null}
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton size="lg" pendingLabel="Enviando…">
          Quiero que me escribáis
        </SubmitButton>
        <FormMessage state={state && !state.ok ? state : null} />
      </div>
    </form>
  );
}

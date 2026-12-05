"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { SPORTS, SPORT_TERMS } from "@/core/sports";
import { signupClub } from "../actions";
import { slugify } from "../rules";
import { SIGNUP_TIMEZONES } from "../schemas";

export function SignupClubForm() {
  const [state, action] = useActionState(signupClub, null);
  const [slug, setSlug] = useState("");
  const [edited, setEdited] = useState(false);
  // Controlled: React clears uncontrolled fields after each attempt, and a refused one must keep them.
  const [sport, setSport] = useState("");
  const [timezone, setTimezone] = useState("Atlantic/Canary");
  const [terms, setTerms] = useState(false);
  return (
    <form action={action} className="grid gap-6" noValidate>
      <TextField
        name="name"
        label="Nombre del club"
        placeholder="Club Deportivo Tías"
        autoComplete="organization"
        required
        state={state}
        onChange={(e) => {
          if (!edited) setSlug(slugify(e.target.value));
        }}
      />
      <TextField
        name="slug"
        label="Dirección del club en MAGMA"
        hint={`magma…/club/${slug || "tu-club"} · solo minúsculas, números y guiones`}
        value={slug}
        onChange={(e) => {
          setEdited(true);
          setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
        }}
        required
        state={state}
      />
      <div className="grid gap-6 sm:grid-cols-2">
        <SelectField
          name="sport"
          label="Deporte"
          options={[{ value: "", label: "Elige uno" }, ...SPORTS.map((s) => ({ value: s, label: SPORT_TERMS[s].label }))]}
          value={sport}
          onChange={(e) => setSport(e.target.value)}
          state={state}
        />
        <SelectField
          name="timezone"
          label="Dónde está"
          options={SIGNUP_TIMEZONES.map((t) => ({ value: t.value, label: t.label }))}
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          state={state}
        />
      </div>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="terms" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-1 size-5 accent-foreground" />
        <span>
          Acepto las{" "}
          <Link href="/legal/terminos" target="_blank" className="underline underline-offset-4">
            condiciones de uso
          </Link>{" "}
          y la{" "}
          <Link href="/legal/privacidad" target="_blank" className="underline underline-offset-4">
            política de privacidad
          </Link>
          .
        </span>
      </label>
      {state && !state.ok && state.fieldErrors?.terms ? <p className="-mt-3 text-sm text-destructive">{state.fieldErrors.terms[0]}</p> : null}
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton size="lg" pendingLabel="Creando el club…">
          Crear mi club
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

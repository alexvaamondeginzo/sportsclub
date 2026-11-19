"use client";

import { useActionState, useId, useState } from "react";
import { Info } from "lucide-react";
import { initials } from "@/lib/text";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { isHexColor } from "@/core/branding/contrast";
import { brandPalette, siteBrandVars } from "@/core/branding/theme";
import { updateBranding } from "../actions";

type Initial = {
  displayName: string;
  primaryColor: string;
  secondaryColor: string;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  address: string | null;
};

export function BrandingForm({ slug, initial }: { slug: string; initial: Initial }) {
  const [state, action] = useActionState(updateBranding, null);
  const [primary, setPrimary] = useState(initial.primaryColor);
  const [secondary, setSecondary] = useState(initial.secondaryColor);
  const [name, setName] = useState(initial.displayName);

  return (
    <form action={action} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]" noValidate>
      <div className="grid content-start gap-7">
        <FormMessage state={state} />
        <input type="hidden" name="slug" value={slug} />
        <TextField
          name="displayName"
          label="Nombre comercial"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          state={state}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <ColorField name="primaryColor" label="Color principal" value={primary} onChange={setPrimary} adapt />
          <ColorField name="secondaryColor" label="Color secundario" value={secondary} onChange={setSecondary} />
        </div>
        <fieldset className="mt-3 grid gap-5">
          <legend className="display mb-6 text-3xl">Contacto</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="contactEmail" label="Correo" type="email" defaultValue={initial.contactEmail ?? ""} state={state} />
            <TextField name="contactPhone" label="Teléfono" type="tel" defaultValue={initial.contactPhone ?? ""} state={state} />
          </div>
          <TextField
            name="website"
            label="Web"
            type="url"
            placeholder="https://"
            defaultValue={initial.website ?? ""}
            state={state}
          />
          <TextField name="address" label="Dirección" defaultValue={initial.address ?? ""} state={state} />
        </fieldset>
        <div>
          <SubmitButton pendingLabel="Guardando…">Guardar cambios</SubmitButton>
        </div>
      </div>
      <Preview name={name} primary={primary} secondary={secondary} />
    </form>
  );
}

function ColorField({
  name,
  label,
  value,
  onChange,
  adapt = false,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  /** Tell the admin when the colour is lightened to read on the dark background. */
  adapt?: boolean;
}) {
  const id = useId();
  const valid = isHexColor(value);
  const shown = valid && adapt ? brandPalette({ primary: value }).fill : null;
  const lifted = shown !== null && shown !== value.toLowerCase();
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label}: selector`}
          value={valid ? value : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          className="h-12 w-14 cursor-pointer border-0 bg-transparent p-0"
        />
        <input
          id={id}
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          className="field h-12 w-full px-0 font-mono text-base text-foreground uppercase"
          aria-invalid={valid ? undefined : true}
        />
      </div>
      {lifted ? (
        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Sobre el fondo negro este color se verá un poco más claro (
            <span className="inline-block size-3 translate-y-0.5 rounded-sm" style={{ background: shown }} aria-hidden />{" "}
            <span className="font-mono uppercase">{shown}</span>) para que se distinga.
          </span>
        </p>
      ) : null}
      {!valid ? <p className="text-sm text-destructive">Usa el formato #RRGGBB.</p> : null}
    </div>
  );
}

function Preview({ name, primary, secondary }: { name: string; primary: string; secondary: string }) {
  const p = brandPalette({ primary, secondary });
  return (
    <div aria-label="Vista previa" className="h-fit lg:sticky lg:top-8">
      <p className="display mb-3 text-xl text-muted-foreground">Vista previa</p>
      {/* The top of the club's website and «Mi zona» when there is no cover photo. */}
      <div
        className="site-stage relative isolate flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-2xl p-6"
        style={siteBrandVars({ primary }) as React.CSSProperties}
      >
        <div aria-hidden className="site-art site-grain absolute inset-0 -z-20" />
        <div aria-hidden className="site-shade absolute inset-0 -z-10" />
        <p className="text-sm font-semibold tracking-[0.2em] text-white/85 uppercase">Hola</p>
        <p className="display mt-1 text-4xl break-words text-white">{name || "Nombre del club"}</p>
        <span className="mt-4 inline-flex w-fit rounded-full bg-[var(--site-brand)] px-4 py-2 text-sm font-semibold text-white">Prueba gratis</span>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <span
          aria-hidden
          className="display flex size-12 items-center justify-center rounded-xl text-xl"
          style={{ background: p.fill, color: p.fillForeground }}
        >
          {initials(name || "Club")}
        </span>
        <p className="text-sm text-muted-foreground">El color principal tiñe la portada, los botones y los detalles de la web. El distintivo aparece en la lista de clubes.</p>
      </div>
    </div>
  );
}

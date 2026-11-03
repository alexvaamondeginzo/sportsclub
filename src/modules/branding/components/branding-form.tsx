"use client";

import { useActionState, useId, useState } from "react";
import { Info } from "lucide-react";
import { CourtLines } from "@/components/brand/court-lines";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { isHexColor } from "@/core/branding/contrast";
import { brandPalette } from "@/core/branding/theme";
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
      <div className="panel grid gap-5 p-6 sm:p-8">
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
          <legend className="mb-5 font-display text-lg font-bold">Contacto</legend>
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
  const shown = valid && adapt ? brandPalette({ primary: value }).accent : null;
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
          className="field h-11 w-14 cursor-pointer rounded-lg p-1.5"
        />
        <input
          id={id}
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          className="field h-11 w-full rounded-lg px-3.5 font-mono text-sm text-foreground uppercase"
          aria-invalid={valid ? undefined : true}
        />
      </div>
      {lifted ? (
        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Sobre el fondo oscuro, los textos e iconos en este color se verán un poco más claros (
            <span className="inline-block size-3 translate-y-0.5 rounded-sm" style={{ background: shown }} aria-hidden />{" "}
            <span className="font-mono uppercase">{shown}</span>) para que se lean bien.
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
    <div aria-label="Vista previa" className="panel h-fit overflow-hidden lg:sticky lg:top-8">
      <div className="relative isolate overflow-hidden bg-black px-5 pt-16 pb-5">
        <div
          aria-hidden
          className="absolute inset-0 -z-10"
          style={{
            background: `radial-gradient(100% 130% at 0% 0%, color-mix(in srgb, ${p.secondary} 60%, transparent), transparent 65%), radial-gradient(80% 120% at 100% 100%, color-mix(in srgb, ${p.accent} 35%, transparent), transparent 70%)`,
          }}
        />
        <CourtLines className="absolute inset-0 -z-10 h-full w-full text-white/[0.08]" />
        <p className="text-xs text-foreground/80">Vista previa</p>
        <p className="display mt-1 truncate text-2xl">{name || "Nombre del club"}</p>
        <span aria-hidden className="mt-3 block h-1 w-10 rounded-full" style={{ background: p.accent }} />
      </div>
      <div className="grid gap-4 p-5">
        <p className="text-sm text-muted-foreground">Así se verán los botones y los elementos activos.</p>
        <div className="flex items-center gap-3">
          <span
            className="inline-flex h-10 w-fit items-center rounded-lg px-5 text-sm font-semibold"
            style={{ background: p.fill, color: p.fillForeground }}
          >
            Botón principal
          </span>
          <span className="figure text-3xl" style={{ color: p.accent }}>
            12
          </span>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useActionState, useState } from "react";
import { CopyField } from "@/components/forms/copy-field";
import { BackLink } from "@/components/layout/page-header";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { slugify } from "@/lib/text";
import { createClub, inviteClubAdmin } from "../actions";
import { TIMEZONES } from "../timezones";
import { SPORTS, SPORT_TERMS } from "@/core/sports";

export function CreateClubForm() {
  const [state, action] = useActionState(createClub, null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [formKey, setFormKey] = useState(0);

  if (state?.ok && state.data) {
    return (
      <div className="grid gap-4">
        <FormMessage state={state} />
        <CopyField label="Enlace de invitación para el primer administrador" value={state.data.inviteUrl} />
        <p className="text-sm text-muted-foreground">
          Este enlace solo se muestra ahora. Envíaselo a la persona invitada: tiene que registrarse o entrar con ese
          mismo correo. Caduca en 7 días; si se pierde, crea otro desde la ficha del club.
        </p>
        <div>
          <Button
            variant="outline"
            onClick={() => {
              setName("");
              setSlug("");
              setSlugTouched(false);
              setFormKey((k) => k + 1);
            }}
            asChild={false}
          >
            Dar de alta otro club
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form key={formKey} action={action} className="grid gap-7" noValidate>
      <FormMessage state={state} />
      <TextField
        name="name"
        label="Nombre del club"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          if (!slugTouched) setSlug(slugify(e.target.value));
        }}
        required
        state={state}
      />
      <TextField
        name="slug"
        label="Dirección"
        value={slug}
        onChange={(e) => {
          setSlugTouched(true);
          setSlug(e.target.value.toLowerCase());
        }}
        hint={<>La app del club estará en /club/{slug || "direccion-del-club"}</>}
        required
        state={state}
      />
      <TextField
        name="adminEmail"
        label="Correo del primer administrador"
        type="email"
        autoComplete="off"
        required
        state={state}
      />
      <SelectField
        name="sport"
        label="Deporte"
        options={[{ value: "", label: "Elige el deporte" }, ...SPORTS.map((s) => ({ value: s, label: SPORT_TERMS[s].label }))]}
        state={state}
      />
      <SelectField name="timezone" label="Zona horaria" options={TIMEZONES} defaultValue="Europe/Madrid" state={state} />
      <div>
        <SubmitButton pendingLabel="Creando…">Crear club</SubmitButton>
      </div>
    </form>
  );
}

export function InviteAdminForm({ clubId }: { clubId: string }) {
  const [state, action] = useActionState(inviteClubAdmin, null);
  return (
    <div className="grid gap-4">
      <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end" noValidate>
        <input type="hidden" name="clubId" value={clubId} />
        <TextField
          name="email"
          label="Correo del administrador"
          type="email"
          autoComplete="off"
          required
          state={state}
          className="flex-1"
        />
        <SubmitButton variant="outline" pendingLabel="Creando…">
          Crear invitación
        </SubmitButton>
      </form>
      <FormMessage state={state} />
      {state?.ok && state.data ? <CopyField label="Enlace de invitación" value={state.data.inviteUrl} /> : null}
    </div>
  );
}

export function BackToPlatform() {
  return <BackLink href="/platform">Todos los clubes</BackLink>;
}

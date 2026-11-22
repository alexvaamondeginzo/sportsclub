"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { ImageField } from "@/components/forms/image-field";
import { saveCoverPhoto } from "../actions";

/** The photo at the top of «Inicio» for everyone in the club. */
export function CoverPhotoForm({ slug, clubId, path, url }: { slug: string; clubId: string; path: string | null; url: string | null }) {
  const [state, action] = useActionState(saveCoverPhoto, null);
  return (
    <form action={action} className="grid max-w-3xl gap-6">
      <input type="hidden" name="slug" value={slug} />
      <ImageField
        clubId={clubId}
        name="heroPath"
        prefix="hero"
        label="Foto de portada"
        hint="Sale arriba en Inicio. Mejor apaisada: el pabellón, el campo o un entrenamiento."
        initialPath={path}
        initialUrl={url}
        max={2000}
        type="image/webp"
      />
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton variant="outline" pendingLabel="Guardando…">
          Guardar foto
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

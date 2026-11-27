"use client";

import { useRef, useState, useTransition } from "react";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { resizeImage } from "@/modules/branding/resize";
import { removePlayerPhoto, setPlayerPhoto } from "../actions";

/** Staff: the player's photo for the stickers (kept private; shown only with the family's consent). */
export function PlayerPhotoUploader({ slug, playerId, photoUrl, consented }: { slug: string; playerId: string; photoUrl: string | null; consented: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const shown = preview ?? photoUrl;

  function choose(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    start(async () => {
      try {
        const blob = await resizeImage(file, 600, "image/webp", 0.85);
        const fd = new FormData();
        fd.set("slug", slug);
        fd.set("playerId", playerId);
        fd.set("photo", new File([blob], "foto.webp", { type: "image/webp" }));
        const result = await setPlayerPhoto(fd);
        if (!result.ok) return setMessage({ ok: false, text: result.error });
        setPreview(URL.createObjectURL(blob));
        setMessage({ ok: true, text: result.message ?? "Foto guardada." });
      } catch {
        setMessage({ ok: false, text: "No hemos podido leer esa imagen. Prueba con otra." });
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="grid size-28 place-items-center overflow-hidden rounded-2xl bg-muted">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="Foto del jugador" className="h-full w-full object-cover" />
        ) : (
          <Camera className="size-8 text-muted-foreground" aria-hidden />
        )}
      </div>
      <div className="grid gap-3">
        <p className="max-w-xl text-sm text-muted-foreground">
          Para su cromo de MAGMA. La foto es privada: solo sale en los cromos si la familia da el consentimiento «Cromos de MAGMA»
          {consented ? " (ya lo ha dado)." : " (aún no lo ha dado)."}
        </p>
        <div className="flex flex-wrap gap-3">
          <input ref={input} id={`photo-${playerId}`} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} disabled={pending} />
          <label htmlFor={`photo-${playerId}`} className="sr-only">
            Foto del jugador
          </label>
          <Button type="button" variant="outline" onClick={() => input.current?.click()} disabled={pending}>
            {pending ? <Spinner /> : <Camera className="size-4" aria-hidden />}
            {pending ? "Subiendo…" : shown ? "Cambiar foto" : "Subir foto"}
          </Button>
          {photoUrl && !preview ? (
            <form action={removePlayerPhoto}>
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="playerId" value={playerId} />
              <Button type="submit" variant="ghost">
                Quitar foto
              </Button>
            </form>
          ) : null}
        </div>
        {message ? (
          <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-foreground" : "text-destructive"}>
            {message.text}
          </p>
        ) : null}
      </div>
    </div>
  );
}

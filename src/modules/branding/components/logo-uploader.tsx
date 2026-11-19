"use client";

import { useRef, useState, useTransition } from "react";
import { ImageUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { CLUB_ASSETS_BUCKET, LOGO_MAX_BYTES, LOGO_TYPES } from "@/core/branding/assets";
import { brandPalette } from "@/core/branding/theme";
import { createClient } from "@/core/db/browser";
import { initials } from "@/lib/text";
import { removeLogo, setLogo } from "../actions";
import { resizeImage } from "../resize";

const MAX_ORIGINAL = 10 * 1024 * 1024;

export function LogoUploader({
  slug,
  clubId,
  clubName,
  logoUrl,
  primary,
}: {
  slug: string;
  clubId: string;
  clubName: string;
  logoUrl: string | null;
  primary: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const shown = preview ?? logoUrl;
  const p = brandPalette({ primary });

  function choose(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    if (!(LOGO_TYPES as readonly string[]).includes(file.type)) {
      setMessage({ ok: false, text: "Usa una imagen PNG, JPG o WebP." });
      return;
    }
    if (file.size > MAX_ORIGINAL) {
      setMessage({ ok: false, text: "La imagen pesa más de 10 MB. Usa una más ligera." });
      return;
    }
    start(async () => {
      try {
        const blob = await resizeImage(file);
        if (blob.size > LOGO_MAX_BYTES) {
          setMessage({ ok: false, text: "El logotipo sigue pesando demasiado. Prueba con uno más sencillo." });
          return;
        }
        const path = `${clubId}/logo-${Date.now()}.png`;
        const supabase = createClient();
        const { error } = await supabase.storage.from(CLUB_ASSETS_BUCKET).upload(path, blob, { contentType: "image/png", cacheControl: "31536000", upsert: false });
        if (error) {
          setMessage({ ok: false, text: "No se ha podido subir la imagen. Vuelve a intentarlo." });
          return;
        }
        const result = await setLogo({ slug, path });
        if (!result.ok) {
          await supabase.storage.from(CLUB_ASSETS_BUCKET).remove([path]);
          setMessage({ ok: false, text: result.error });
          return;
        }
        setPreview(URL.createObjectURL(blob));
        setMessage({ ok: true, text: result.message ?? "Logotipo guardado." });
      } catch {
        setMessage({ ok: false, text: "No hemos podido leer esa imagen. Prueba con otra." });
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid content-start gap-5">
        <p className="max-w-2xl text-muted-foreground">
          PNG, JPG o WebP. Mejor con fondo transparente y en horizontal o cuadrado. Lo reducimos a 512 px y quitamos los datos ocultos de la foto.
          Si no hay logotipo, se usan las iniciales del club.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={input}
            type="file"
            accept={LOGO_TYPES.join(",")}
            className="sr-only"
            id="logo-file"
            onChange={(e) => choose(e.target.files?.[0])}
            disabled={pending}
          />
          <Button type="button" onClick={() => input.current?.click()} disabled={pending}>
            {pending ? <Spinner /> : <ImageUp className="size-4" aria-hidden />}
            {pending ? "Subiendo…" : shown ? "Cambiar logotipo" : "Subir logotipo"}
          </Button>
          <label htmlFor="logo-file" className="sr-only">
            Archivo del logotipo
          </label>
          {logoUrl && !preview ? (
            <form action={removeLogo}>
              <input type="hidden" name="slug" value={slug} />
              <Button type="submit" variant="ghost">
                Quitar logotipo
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

      <div aria-label="Vista previa del logotipo" className="grid content-start gap-4">
        <p className="display text-xl text-muted-foreground">Así se verá</p>
        <div className="flex items-center gap-5">
          {/* The club's header, as on its website. */}
          <div className="flex h-20 w-72 max-w-full items-center gap-3 rounded-xl border border-[#e3e3df] bg-white px-4 text-[#111]">
            {shown ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shown} alt="" className="size-11 shrink-0 object-contain" />
            ) : (
              <span className="display flex size-11 shrink-0 items-center justify-center rounded-xl text-lg text-white" style={{ background: p.fill }}>
                {initials(clubName)}
              </span>
            )}
            <span className="display truncate text-[1.4rem] uppercase">{clubName}</span>
          </div>
          <div className="grid justify-items-center gap-2">
            <span
              className="display flex size-20 items-center justify-center overflow-hidden rounded-[1.4rem] text-3xl shadow-lg"
              style={{ background: p.fill, color: p.fillForeground }}
            >
              {shown ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shown} alt="" className="size-[72%] object-contain" />
              ) : (
                initials(clubName)
              )}
            </span>
            <span className="max-w-24 truncate text-xs text-muted-foreground">{clubName}</span>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">En el menú del club y como icono al instalar la app en el móvil.</p>
      </div>
    </div>
  );
}

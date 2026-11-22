"use client";

import { useRef, useState, useTransition } from "react";
import { ImageUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { CLUB_ASSETS_BUCKET, LOGO_MAX_BYTES, LOGO_TYPES } from "@/core/branding/assets";
import { resizeImage } from "@/modules/branding/resize";

/** Uploads an image to the club's folder and keeps its path in a hidden input. */
export function ImageField({
  clubId,
  name,
  prefix,
  label,
  hint,
  initialPath,
  initialUrl,
  max,
  type,
}: {
  clubId: string;
  name: string;
  prefix: "hero";
  label: string;
  hint?: string;
  initialPath: string | null;
  initialUrl: string | null;
  max: number;
  type: "image/webp" | "image/png";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [path, setPath] = useState(initialPath ?? "");
  const [preview, setPreview] = useState(initialUrl);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inputId = `file-${name}`;

  function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!(LOGO_TYPES as readonly string[]).includes(file.type)) {
      setError("Usa una imagen PNG, JPG o WebP.");
      return;
    }
    start(async () => {
      try {
        // Storage takes files up to 1 MB: lower the quality, then the size, until it fits.
        let blob = await resizeImage(file, max, type, 0.82);
        for (const [size, quality] of [[max, 0.7], [Math.round(max * 0.8), 0.7], [Math.round(max * 0.65), 0.65]] as const) {
          if (blob.size <= LOGO_MAX_BYTES) break;
          blob = await resizeImage(file, size, type, quality);
        }
        if (blob.size > LOGO_MAX_BYTES) {
          setError("La imagen sigue pesando demasiado. Prueba con otra.");
          return;
        }
        const ext = type === "image/webp" ? "webp" : "png";
        const newPath = `${clubId}/${prefix}-${Date.now()}.${ext}`;
        const { error: upErr } = await (await import("@/core/db/browser")).createClient().storage.from(CLUB_ASSETS_BUCKET).upload(newPath, blob, { contentType: type, cacheControl: "31536000", upsert: false });
        if (upErr) {
          setError("No se ha podido subir la imagen. Vuelve a intentarlo.");
          return;
        }
        setPath(newPath);
        setPreview(URL.createObjectURL(blob));
      } catch {
        setError("No hemos podido leer esa imagen. Prueba con otra.");
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  }

  return (
    <div className="grid gap-3">
      <span className="text-sm font-medium">{label}</span>
      {hint ? <span className="-mt-2 text-sm text-muted-foreground">{hint}</span> : null}
      <input type="hidden" name={name} value={path} />
      <input type="hidden" name={`${name}Initial`} value={initialPath ?? ""} />
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="" className="max-h-48 w-auto max-w-full rounded-xl object-contain ring-1 ring-border" />
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <input ref={input} id={inputId} type="file" accept={LOGO_TYPES.join(",")} className="sr-only" onChange={(e) => choose(e.target.files?.[0])} disabled={pending} />
        <label htmlFor={inputId} className="sr-only">
          {label}
        </label>
        <Button type="button" variant="outline" onClick={() => input.current?.click()} disabled={pending}>
          {pending ? <Spinner /> : <ImageUp className="size-4" aria-hidden />}
          {pending ? "Subiendo…" : preview ? "Cambiar imagen" : "Subir imagen"}
        </Button>
        {preview ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setPath("");
              setPreview(null);
            }}
          >
            Quitar
          </Button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

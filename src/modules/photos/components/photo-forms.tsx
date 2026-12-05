"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { addVideo, refreshAlbum, requestRemoval, saveAlbum, saveTags, uploadAlbumPhoto } from "../actions";
import { PHOTO_MAX_BYTES, THUMB_MAX_BYTES } from "../schemas";

export function AlbumForm({
  slug,
  today,
  groups,
  album,
}: {
  slug: string;
  today: string;
  /** Teams the person can create albums for; "club" = the whole club. */
  groups?: { value: string; label: string }[];
  album?: { id: string; title: string; takenOn: string; description: string | null };
}) {
  const [state, action] = useActionState(saveAlbum, null);
  return (
    <form action={action} className="grid gap-5" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {album ? <input type="hidden" name="albumId" value={album.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <TextField name="title" label="Título" placeholder="Partido contra el Lugo" defaultValue={album?.title} required state={state} />
        <TextField name="takenOn" label="Fecha" type="date" defaultValue={album?.takenOn ?? today} max={today} required state={state} />
      </div>
      {groups ? <SelectField name="groupId" label="Equipo" options={groups} state={state} /> : null}
      <div className="grid gap-1">
        <Label htmlFor={`desc-${album?.id ?? "new"}`}>Descripción (opcional)</Label>
        <Textarea id={`desc-${album?.id ?? "new"}`} name="description" rows={2} maxLength={500} defaultValue={album?.description ?? ""} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Guardando…">{album ? "Guardar álbum" : "Crear álbum"}</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

type Resized = { blob: Blob; width: number; height: number };

/** Browser-only: a WebP of at most `max` px on its longest side, without the original's metadata (location, camera). */
async function toWebp(img: ImageBitmap | HTMLImageElement, max: number, quality: number): Promise<Resized> {
  const w0 = "naturalWidth" in img ? img.naturalWidth : img.width;
  const h0 = "naturalHeight" in img ? img.naturalHeight : img.height;
  const scale = Math.min(1, max / Math.max(w0, h0));
  const width = Math.max(1, Math.round(w0 * scale));
  const height = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, width, height);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b && b.type === "image/webp" ? resolve(b) : reject(new Error("encode"))), "image/webp", quality));
  return { blob, width, height };
}

async function load(file: File): Promise<ImageBitmap | HTMLImageElement> {
  // createImageBitmap applies the photo's EXIF orientation (phones store portraits rotated).
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      /* fall back below */
    }
  }
  const url = URL.createObjectURL(file);
  return await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("unreadable"));
    el.src = url;
  });
}

async function prepare(file: File): Promise<{ photo: Resized; thumb: Resized }> {
  const img = await load(file);
  let photo = await toWebp(img, 1600, 0.82);
  for (const [max, q] of [[1280, 0.74], [1024, 0.66]] as const) {
    if (photo.blob.size <= PHOTO_MAX_BYTES) break;
    photo = await toWebp(img, max, q);
  }
  let thumb = await toWebp(img, 480, 0.72);
  if (thumb.blob.size > THUMB_MAX_BYTES) thumb = await toWebp(img, 360, 0.6);
  if ("close" in img) img.close();
  if (photo.blob.size > PHOTO_MAX_BYTES || thumb.blob.size > THUMB_MAX_BYTES) throw new Error("too big");
  return { photo, thumb };
}

/** Coaches and the board: pick photos from the phone (or take them) and upload them one by one. */
export function PhotoUploader({ slug, albumId }: { slug: string; albumId: string }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  function choose(list: FileList | null) {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith("image/") || f.type === "");
    if (files.length === 0) return;
    setMessage(null);
    start(async () => {
      let ok = 0;
      const failed: string[] = [];
      setProgress({ done: 0, total: files.length });
      for (const [i, file] of files.entries()) {
        try {
          const { photo, thumb } = await prepare(file);
          const fd = new FormData();
          fd.set("slug", slug);
          fd.set("albumId", albumId);
          fd.set("width", String(photo.width));
          fd.set("height", String(photo.height));
          fd.set("photo", new File([photo.blob], "foto.webp", { type: "image/webp" }));
          fd.set("thumb", new File([thumb.blob], "mini.webp", { type: "image/webp" }));
          const result = await uploadAlbumPhoto(fd);
          if (result.ok) ok++;
          else {
            failed.push(file.name);
            if (/demasiadas|500 fotos|permiso|No puedes/.test(result.error)) {
              setMessage({ ok: false, text: result.error });
              break;
            }
          }
        } catch {
          failed.push(file.name);
        }
        setProgress({ done: i + 1, total: files.length });
      }
      await refreshAlbum(slug);
      router.refresh();
      setProgress(null);
      if (input.current) input.current.value = "";
      setMessage((m) =>
        m ?? (failed.length === 0
          ? { ok: true, text: ok === 1 ? "Foto subida." : `${ok} fotos subidas.` }
          : { ok: false, text: `${ok} subidas. No se han podido subir: ${failed.slice(0, 5).join(", ")}${failed.length > 5 ? "…" : ""}. Prueba otra vez con esas.` }),
      );
    });
  }

  return (
    <div className="grid gap-3">
      <input
        ref={input}
        id={`upload-${albumId}`}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={(e) => choose(e.target.files)}
        disabled={pending}
      />
      <label htmlFor={`upload-${albumId}`} className="sr-only">
        Fotos para el álbum
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="button" onClick={() => input.current?.click()} disabled={pending}>
          {pending ? <Spinner /> : <Camera className="size-4" aria-hidden />}
          {progress ? `Subiendo ${Math.min(progress.done + 1, progress.total)} de ${progress.total}…` : "Subir fotos"}
        </Button>
        <p className="text-sm text-muted-foreground">Desde el móvil puedes elegir varias a la vez. La app las reduce antes de subirlas y les quita la ubicación.</p>
      </div>
      {message ? (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-foreground" : "text-destructive"}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}

export function VideoForm({ slug, albumId }: { slug: string; albumId: string }) {
  const [state, action] = useActionState(addVideo, null);
  return (
    <form action={action} className="grid gap-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="albumId" value={albumId} />
      <TextField name="url" label="Enlace del vídeo" type="url" placeholder="https://youtu.be/…" required state={state} />
      <TextField name="caption" label="Título" optional placeholder="Resumen del partido" state={state} />
      <SubmitButton variant="outline" pendingLabel="Añadiendo…">
        Añadir vídeo
      </SubmitButton>
      <div className="sm:col-span-3">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function TagsForm({
  slug,
  albumId,
  itemId,
  players,
}: {
  slug: string;
  albumId: string;
  itemId: string;
  players: { id: string; name: string; consent: boolean; tagged: boolean }[];
}) {
  const [state, action] = useActionState(saveTags, null);
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="albumId" value={albumId} />
      <input type="hidden" name="itemId" value={itemId} />
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-lg">¿Quién sale?</legend>
        {players.length === 0 ? <p className="text-sm text-muted-foreground">Este equipo no tiene jugadores.</p> : null}
        <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {players.map((p) => (
            <label key={p.id} className="flex items-center gap-3">
              <input type="checkbox" name="players" value={p.id} defaultChecked={p.tagged} disabled={!p.consent} className="size-5 accent-foreground" />
              <span className={p.consent ? "" : "text-muted-foreground"}>
                {p.name}
                {p.consent ? "" : " · sin consentimiento de imagen"}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="text-sm text-muted-foreground">
        Solo se puede etiquetar a quien tiene el consentimiento de imagen. Si la familia lo retira, las fotos donde sale se ocultan solas.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton variant="outline" size="sm" pendingLabel="Guardando…">
          Guardar etiquetas
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function RemovalForm({ slug, albumId, itemId, kids }: { slug: string; albumId: string; itemId: string; kids: { id: string; name: string }[] }) {
  const [state, action] = useActionState(requestRemoval, null);
  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="albumId" value={albumId} />
      <input type="hidden" name="itemId" value={itemId} />
      {kids.length === 1 ? (
        <input type="hidden" name="playerId" value={kids[0].id} />
      ) : (
        <SelectField name="playerId" label="¿Quién sale?" options={kids.map((c) => ({ value: c.id, label: c.name }))} state={state} />
      )}
      <TextField name="reason" label="Motivo" optional placeholder="Preferimos que no salga" state={state} />
      <p className="text-sm text-muted-foreground">La foto deja de verse en el momento y el club decide si la borra.</p>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton variant="outline" pendingLabel="Enviando…">
          Pedir que se retire
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

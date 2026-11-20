"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { ImageUp } from "lucide-react";
import { FormMessage, SelectField, SubmitButton, TextField, useKeptValue } from "@/components/forms/form-controls";
import { FormSection, StickySubmit } from "@/components/forms/form-section";
import type { ActionResult } from "@/core/errors/result";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { CLUB_ASSETS_BUCKET, LOGO_MAX_BYTES, LOGO_TYPES } from "@/core/branding/assets";
import { resizeImage } from "@/modules/branding/resize";
import { savePost, saveGroupPlaces, saveSiteSettings, saveSponsor, setRequestStatus } from "../actions";
import { TRIAL_STATUS_LABELS, TRIAL_STATUSES } from "../statuses";
import { SECTION_KEYS, SECTION_LABELS, type SectionKey } from "../sections";

type State = ActionResult<unknown> | null;

/** Checkbox that keeps what the person chose when the save fails (React resets forms after each submit). */
function Check({ name, label, hint, defaultChecked, value, state }: { name: string; label: string; hint?: string; defaultChecked?: boolean; value?: string; state: State }) {
  const [kept, setKept] = useKeptValue(defaultChecked ? "1" : "", state);
  const box = useRef<HTMLInputElement>(null);
  // React's form reset changes the box in the page without a re-render; put it back.
  useEffect(() => {
    if (box.current) box.current.checked = kept === "1";
  }, [state, kept]);
  return (
    <label className="flex items-start gap-4">
      <input ref={box} type="checkbox" name={name} value={value} checked={kept === "1"} onChange={(e) => setKept(e.target.checked ? "1" : "")} className="mt-1 size-5 shrink-0 accent-foreground" />
      <span>
        <span className="block text-lg">{label}</span>
        {hint ? <span className="block text-sm text-muted-foreground">{hint}</span> : null}
      </span>
    </label>
  );
}

function Area({ name, label, defaultValue, rows = 5, maxLength, hint, state }: { name: string; label: string; defaultValue?: string | null; rows?: number; maxLength: number; hint?: string; state: State }) {
  const [kept, setKept] = useKeptValue(defaultValue, state);
  const errors = state && !state.ok ? state.fieldErrors?.[name] : undefined;
  return (
    <div className="grid gap-1">
      <Label htmlFor={`f-${name}`}>{label}</Label>
      <Textarea
        id={`f-${name}`}
        name={name}
        rows={rows}
        maxLength={maxLength}
        value={kept}
        onChange={(e) => setKept(e.target.value)}
        aria-invalid={errors ? true : undefined}
        aria-describedby={errors ? `f-${name}-error` : undefined}
      />
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      {errors ? (
        <p id={`f-${name}-error`} className="text-sm text-destructive">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

export type SiteFormInitial = {
  published: boolean;
  tagline: string | null;
  heroTitle: string | null;
  heroSubtitle: string | null;
  about: string | null;
  aboutEn: string | null;
  foundedYear: number | null;
  sections: SectionKey[];
  instagram: string | null;
  tiktok: string | null;
  facebook: string | null;
  youtube: string | null;
  english: boolean;
  trialsEnabled: boolean;
  heroPath: string | null;
  heroUrl: string | null;
};

export function SiteSettingsForm({ slug, clubId, initial }: { slug: string; clubId: string; initial: SiteFormInitial }) {
  const [state, action] = useActionState(saveSiteSettings, null);
  return (
    <form action={action} className="grid max-w-4xl" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <p className="mb-4 text-muted-foreground">Toca cada bloque para abrirlo o cerrarlo. Lo marcado como «opcional» puede quedar vacío.</p>
      <FormSection title="Publicación" description="Si la web se ve, si recibe solicitudes y en qué idiomas" defaultOpen>
        <Check state={state} name="published" label="Web publicada" hint="Mientras no esté publicada, la dirección muestra una página sencilla con el contacto del club." defaultChecked={initial.published} />
        <Check state={state} name="trialsEnabled" label="Recibir solicitudes de prueba gratis" hint="Formulario en la página de escuela; llegan a «Solicitudes»." defaultChecked={initial.trialsEnabled} />
        <Check state={state} name="english" label="Mostrar también en inglés" hint="Los textos fijos ya están traducidos; las noticias, si escribes su versión en inglés." defaultChecked={initial.english} />
      </FormSection>

      <FormSection title="Portada" description="Foto, título y textos de arriba del todo" defaultOpen open={hasErrors(state, ["heroTitle", "heroSubtitle", "tagline", "foundedYear"])}>
        <ImageField
          clubId={clubId}
          name="heroPath"
          prefix="hero"
          label="Foto de portada (opcional)"
          hint="Una foto horizontal de vuestro deporte en acción, a ser posible de más de 2000 px de ancho. Sin foto, la portada usa el color del club. Usad solo fotos vuestras y con permiso de quien sale."
          initialPath={initial.heroPath}
          initialUrl={initial.heroUrl}
          max={2400}
          type="image/webp"
        />
        <TextField name="heroTitle" label="Título grande" optional placeholder="Si lo dejas vacío, el nombre del club" defaultValue={initial.heroTitle ?? ""} maxLength={90} state={state} />
        <TextField name="heroSubtitle" label="Texto de la portada" optional placeholder="Fútbol base en el norte de la isla desde 1994" defaultValue={initial.heroSubtitle ?? ""} maxLength={240} state={state} />
        <div className="grid gap-6 sm:grid-cols-2">
          <TextField name="tagline" label="Lema corto" optional placeholder="Escuela y equipos federados" defaultValue={initial.tagline ?? ""} maxLength={120} state={state} />
          <TextField name="foundedYear" label="Año de fundación" optional inputMode="numeric" maxLength={4} defaultValue={initial.foundedYear ?? ""} state={state} />
        </div>
      </FormSection>

      <FormSection title="Secciones de la portada" description="Qué bloques salen en la página principal y en qué orden">
        <p className="text-muted-foreground">Las que marques salen en este orden. Las secciones sin contenido (por ejemplo, sin patrocinadores) no se muestran.</p>
        {SECTION_KEYS.map((k) => (
          <Check state={state} key={k} name="sections" value={k} label={SECTION_LABELS[k]} defaultChecked={initial.sections.includes(k)} />
        ))}
      </FormSection>

      <FormSection title="El club" description="Quiénes sois, en español y en inglés" open={hasErrors(state, ["about", "aboutEn"])}>
        <Area state={state} name="about" label="Quiénes somos" defaultValue={initial.about} maxLength={4000} rows={6} hint="Deja una línea en blanco entre párrafos." />
        <Area state={state} name="aboutEn" label="Quiénes somos, en inglés (opcional)" defaultValue={initial.aboutEn} maxLength={4000} rows={4} />
      </FormSection>

      <FormSection title="Redes sociales" description="Instagram, TikTok, Facebook y YouTube" open={hasErrors(state, ["instagram", "tiktok", "facebook", "youtube"])}>
        <div className="grid gap-6 sm:grid-cols-2">
          <TextField name="instagram" label="Instagram (usuario)" optional placeholder="club.ejemplo" defaultValue={initial.instagram ?? ""} state={state} />
          <TextField name="tiktok" label="TikTok (usuario)" optional placeholder="club.ejemplo" defaultValue={initial.tiktok ?? ""} state={state} />
          <TextField name="facebook" label="Facebook (enlace)" optional placeholder="https://www.facebook.com/…" defaultValue={initial.facebook ?? ""} state={state} />
          <TextField name="youtube" label="YouTube (enlace)" optional placeholder="https://www.youtube.com/@…" defaultValue={initial.youtube ?? ""} state={state} />
        </div>
      </FormSection>

      <StickySubmit>
        <SubmitButton size="lg" pendingLabel="Guardando…">
          Guardar la web
        </SubmitButton>
        <FormMessage state={state} />
      </StickySubmit>
    </form>
  );
}

/** True when the last save failed on one of these fields (its block opens to show the error). */
function hasErrors(state: ActionResult<unknown> | null, names: string[]) {
  return !!state && !state.ok && names.some((n) => state.fieldErrors?.[n]);
}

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
  prefix: "news" | "sponsor" | "hero";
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

export type PostInitial = {
  id: string;
  title: string;
  excerpt: string | null;
  body: string;
  titleEn: string | null;
  bodyEn: string | null;
  coverPath: string | null;
  coverUrl: string | null;
  published: boolean;
};

export function PostForm({ slug, clubId, initial }: { slug: string; clubId: string; initial?: PostInitial }) {
  const [state, action] = useActionState(savePost, null);
  // A new post's form clears after saving, ready for the next one; the saved post is in the list.
  const postId = initial?.id;
  const [publish, setPublish] = useKeptValue(initial && !initial.published ? "draft" : "now", state);
  const radios = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    radios.current?.querySelectorAll<HTMLInputElement>("input[type=radio]").forEach((r) => (r.checked = r.value === publish));
  }, [state, publish]);
  return (
    <form action={action} className="grid max-w-4xl gap-8" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {postId ? <input type="hidden" name="postId" value={postId} /> : null}
      <TextField name="title" label="Título" defaultValue={initial?.title} required maxLength={140} state={state} />
      <TextField name="excerpt" label="Entradilla (opcional)" hint="Una o dos frases que salen en la portada y al compartir el enlace." defaultValue={initial?.excerpt ?? ""} maxLength={300} state={state} />
      <Area state={state} name="body" label="Texto" defaultValue={initial?.body} maxLength={20000} rows={12} hint="Deja una línea en blanco entre párrafos. Nunca pongas datos personales de menores sin autorización de su familia." />
      <ImageField clubId={clubId} name="coverPath" prefix="news" label="Foto de portada (opcional)" initialPath={initial?.coverPath ?? null} initialUrl={initial?.coverUrl ?? null} max={1600} type="image/webp" />
      <details className="grid gap-6">
        <summary className="cursor-pointer text-lg font-medium">Versión en inglés (opcional)</summary>
        <div className="mt-6 grid gap-6">
          <TextField name="titleEn" label="Título en inglés" defaultValue={initial?.titleEn ?? ""} maxLength={140} state={state} />
          <Area state={state} name="bodyEn" label="Texto en inglés" defaultValue={initial?.bodyEn} maxLength={20000} rows={8} />
        </div>
      </details>
      <fieldset ref={radios} className="grid gap-3">
        <legend className="mb-2 text-lg font-medium">Estado</legend>
        <label className="flex items-center gap-3">
          <input type="radio" name="publish" value="now" checked={publish === "now"} onChange={() => setPublish("now")} className="size-5 accent-foreground" />
          Publicada en la web
        </label>
        <label className="flex items-center gap-3">
          <input type="radio" name="publish" value="draft" checked={publish === "draft"} onChange={() => setPublish("draft")} className="size-5 accent-foreground" />
          Borrador (solo la ve el club)
        </label>
      </fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton size="lg" pendingLabel="Guardando…">
          Guardar noticia
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

const TIERS = [
  { value: "main", label: "Principal" },
  { value: "gold", label: "Oro" },
  { value: "partner", label: "Colaborador" },
];

export function SponsorForm({
  slug,
  clubId,
  initial,
}: {
  slug: string;
  clubId: string;
  initial?: { id: string; name: string; url: string | null; tier: string; logoPath: string | null; logoUrl: string | null };
}) {
  const [state, action] = useActionState(saveSponsor, null);
  return (
    <form action={action} className="grid gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {initial ? <input type="hidden" name="sponsorId" value={initial.id} /> : null}
      <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)]">
        <TextField name="name" label="Nombre" defaultValue={initial?.name} required maxLength={80} state={state} />
        <TextField name="url" label="Web (opcional)" placeholder="https://…" defaultValue={initial?.url ?? ""} state={state} />
        <SelectField name="tier" label="Nivel" defaultValue={initial?.tier ?? "partner"} options={TIERS} state={state} />
      </div>
      <ImageField
        clubId={clubId}
        name="logoPath"
        prefix="sponsor"
        label="Logotipo (opcional)"
        initialPath={initial?.logoPath ?? null}
        initialUrl={initial?.logoUrl ?? null}
        max={480}
        type="image/png"
      />
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Guardando…">{initial ? "Guardar" : "Añadir patrocinador"}</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function RequestStatusForm({ slug, requestId, status, notes }: { slug: string; requestId: string; status: string; notes: string | null }) {
  const [state, action] = useActionState(setRequestStatus, null);
  return (
    <form action={action} className="grid gap-4 md:grid-cols-[14rem_minmax(0,1fr)_auto] md:items-end">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="requestId" value={requestId} />
      <SelectField name="status" label="Estado" defaultValue={status} options={TRIAL_STATUSES.map((s) => ({ value: s, label: TRIAL_STATUS_LABELS[s] }))} />
      <TextField name="notes" label="Notas internas" defaultValue={notes ?? ""} maxLength={2000} state={state} />
      <SubmitButton variant="outline" pendingLabel="Guardando…">
        Guardar
      </SubmitButton>
      <div className="md:col-span-3">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function GroupPlacesForm({ slug, groupId, capacity, showOnSite, enrolled }: { slug: string; groupId: string; capacity: number | null; showOnSite: boolean; enrolled: number }) {
  const [state, action] = useActionState(saveGroupPlaces, null);
  return (
    <form action={action} className="grid max-w-3xl gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="groupId" value={groupId} />
      <div className="grid gap-6 sm:grid-cols-2 sm:items-end">
        <TextField
          name="capacity"
          label="Plazas del grupo"
          inputMode="numeric"
          maxLength={3}
          defaultValue={capacity ?? ""}
          hint={`Ahora hay ${enrolled} ${enrolled === 1 ? "jugador" : "jugadores"}. Vacío = sin límite.`}
          state={state}
        />
        <Check state={state} name="showOnSite" label="Mostrar en la web del club" defaultChecked={showOnSite} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton variant="outline" pendingLabel="Guardando…">
          Guardar plazas
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { z } from "zod";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { ConfirmButton } from "@/components/forms/confirm-button";
import { SubmitButton } from "@/components/forms/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { myPlayers } from "@/modules/families/queries";
import { deleteAlbum, deleteItem, restoreItem } from "@/modules/photos/actions";
import { requirePhotos, signAlbumPhotos } from "@/modules/photos/access";
import { AlbumForm, PhotoUploader, RemovalForm, TagsForm, VideoForm } from "@/modules/photos/components/photo-forms";
import { thumbPath, videoSource } from "@/modules/photos/paths";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Álbum" };

const HIDDEN: Record<string, string> = {
  consent: "Oculta: una familia ha retirado el consentimiento de imagen de alguien etiquetado.",
  request: "Oculta: una familia ha pedido que se retire.",
};

export default function AlbumPage(props: PageProps<"/club/[club]/fotos/[albumId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Album {...props} />
    </Suspense>
  );
}

async function Album({ params, searchParams }: PageProps<"/club/[club]/fotos/[albumId]">) {
  const { club, albumId } = await params;
  const sp = await searchParams;
  if (!z.uuid().safeParse(albumId).success) notFound();
  const { ctx } = await requirePhotos(club);
  const supabase = await createClient();
  const { data: album } = await supabase
    .from("photo_albums")
    .select("id, group_id, title, description, taken_on")
    .eq("id", albumId)
    .eq("club_id", ctx.clubId)
    .maybeSingle();
  if (!album) notFound();
  const [{ data: albums }, { data: items }, { data: group }] = await Promise.all([
    supabase.rpc("club_albums", { p_club: ctx.clubId }),
    supabase.from("album_items").select("id, kind, path, url, caption, width, height, hidden, hidden_reason, created_at").eq("album_id", album.id).order("created_at"),
    album.group_id ? supabase.from("groups").select("name").eq("id", album.group_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const manage = (albums ?? []).find((a) => a.id === album.id)?.can_manage ?? false;
  const photos = (items ?? []).filter((i) => i.kind === "photo" && i.path);
  const videos = (items ?? []).filter((i) => i.kind === "video" && i.url);
  const selectedId = typeof sp.foto === "string" ? sp.foto : null;
  const selectedIndex = photos.findIndex((p) => p.id === selectedId);
  const selected = selectedIndex >= 0 ? photos[selectedIndex] : null;

  const [urls, { data: tags }, taggable, kids] = await Promise.all([
    signAlbumPhotos([...photos.map((p) => thumbPath(p.path!)), ...(selected ? [selected.path!] : [])]),
    selected ? supabase.from("photo_tags").select("player_id").eq("item_id", selected.id) : Promise.resolve({ data: [] }),
    selected && manage ? supabase.rpc("album_players", { p_album: album.id }).then((r) => r.data ?? []) : Promise.resolve([]),
    selected && !manage ? familyKids(ctx.clubId, album.group_id) : Promise.resolve([]),
  ]);
  const tagged = new Set((tags ?? []).map((t) => t.player_id));
  const { data: taggedPlayers } = tagged.size ? await supabase.from("players").select("id, first_name, last_name").in("id", [...tagged]) : { data: [] };
  const base = `/club/${ctx.slug}/fotos/${album.id}`;
  const hidden = { slug: ctx.slug, albumId: album.id };
  const prev = selectedIndex > 0 ? photos[selectedIndex - 1] : null;
  const next = selectedIndex >= 0 && selectedIndex < photos.length - 1 ? photos[selectedIndex + 1] : null;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/fotos`}>Fotos</BackLink>
        <PageHeader
          title={album.title}
          meta={`${group?.name ?? "Todo el club"}, ${formatDate(`${album.taken_on}T12:00:00Z`, ctx.timezone)}${album.description ? `, ${album.description}` : ""}`}
        />
      </div>

      {sp.retirada === "1" ? (
        <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_var(--foreground)]">
          Hecho: la foto ya no se ve y el club revisará tu petición.
        </p>
      ) : null}

      {selected ? (
        <section id="visor" aria-label="Foto" className="grid scroll-mt-24 gap-5">
          <div className="relative grid place-items-center overflow-hidden rounded-2xl bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={urls.get(selected.path!)}
              alt={selected.caption ?? `Foto ${selectedIndex + 1} de ${photos.length}`}
              width={selected.width ?? undefined}
              height={selected.height ?? undefined}
              className="max-h-[78vh] w-auto object-contain"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-muted-foreground">
              {selected.caption ? <span className="text-foreground">{selected.caption}, </span> : null}
              {selectedIndex + 1} de {photos.length}
              {(taggedPlayers ?? []).length > 0 ? `, Salen: ${(taggedPlayers ?? []).map((p) => `${p.first_name} ${p.last_name}`).join(", ")}` : ""}
            </p>
            <nav aria-label="Pasar fotos" className="flex items-center gap-2">
              {prev ? (
                <Link href={`${base}?foto=${prev.id}#visor`} className="grid size-11 place-items-center rounded-full border border-border hover:bg-muted" aria-label="Foto anterior">
                  <ChevronLeft className="size-5" aria-hidden />
                </Link>
              ) : null}
              {next ? (
                <Link href={`${base}?foto=${next.id}#visor`} className="grid size-11 place-items-center rounded-full border border-border hover:bg-muted" aria-label="Foto siguiente">
                  <ChevronRight className="size-5" aria-hidden />
                </Link>
              ) : null}
              <a href={urls.get(selected.path!)} download className="ml-2 text-sm underline-offset-4 hover:underline">
                Descargar
              </a>
              <Link href={base} className="ml-2 text-sm underline-offset-4 hover:underline" scroll={false}>
                Cerrar
              </Link>
            </nav>
          </div>
          {selected.hidden ? <p className="text-destructive">{HIDDEN[selected.hidden_reason ?? ""]}</p> : null}
          {manage ? (
            <div className="grid gap-6 border-t border-border pt-6">
              <TagsForm
                key={selected.id}
                slug={ctx.slug}
                albumId={album.id}
                itemId={selected.id}
                players={taggable.map((p) => ({ id: p.player_id, name: `${p.first_name} ${p.last_name}`, consent: p.has_consent, tagged: tagged.has(p.player_id) }))}
              />
              <div className="flex flex-wrap gap-3">
                {selected.hidden ? (
                  <form action={restoreItem}>
                    <input type="hidden" name="slug" value={hidden.slug} />
                    <input type="hidden" name="albumId" value={hidden.albumId} />
                    <input type="hidden" name="itemId" value={selected.id} />
                    <SubmitButton variant="outline" size="sm">
                      Volver a mostrarla
                    </SubmitButton>
                  </form>
                ) : null}
                <form action={deleteItem}>
                  <input type="hidden" name="slug" value={hidden.slug} />
                  <input type="hidden" name="albumId" value={hidden.albumId} />
                  <input type="hidden" name="itemId" value={selected.id} />
                  <ConfirmButton variant="ghost" question="Desaparece del álbum para todos.">
                Borrar la foto
              </ConfirmButton>
                </form>
              </div>
            </div>
          ) : kids.length > 0 ? (
            <details className="border-t border-border pt-6">
              <summary className="cursor-pointer text-lg">¿Sale tu hijo o hija y prefieres que no?</summary>
              <div className="mt-5">
                <RemovalForm slug={ctx.slug} albumId={album.id} itemId={selected.id} kids={kids} />
              </div>
            </details>
          ) : null}
        </section>
      ) : null}

      {manage ? (
        <section aria-labelledby="t-add" className="grid gap-6">
          <SectionTitle id="t-add">Añadir</SectionTitle>
          <PhotoUploader slug={ctx.slug} albumId={album.id} />
          <VideoForm slug={ctx.slug} albumId={album.id} />
        </section>
      ) : null}

      <section aria-labelledby="t-photos" className="grid gap-6">
        <SectionTitle id="t-photos" action={<span className="text-muted-foreground">{photos.length}</span>}>
          Fotos
        </SectionTitle>
        {photos.length === 0 ? (
          <p className="text-muted-foreground">{manage ? "Sube las primeras fotos del álbum." : "Este álbum todavía no tiene fotos."}</p>
        ) : (
          <ul className="grid grid-cols-3 gap-1 sm:grid-cols-4 sm:gap-2 lg:grid-cols-6">
            {photos.map((p, i) => (
              <li key={p.id} className="relative">
                <Link
                  href={`${base}?foto=${p.id}#visor`}
                  aria-label={p.caption ?? `Foto ${i + 1}`}
                  aria-current={p.id === selected?.id ? "true" : undefined}
                  className={cn("block aspect-square overflow-hidden rounded-lg bg-muted", p.id === selected?.id && "ring-2 ring-foreground")}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={urls.get(thumbPath(p.path!))} alt="" loading="lazy" className={cn("h-full w-full object-cover", p.hidden && "opacity-40")} />
                </Link>
                {p.hidden ? <span className="pointer-events-none absolute bottom-1 left-1 rounded bg-background/90 px-1.5 text-xs">Oculta</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {videos.length > 0 ? (
        <section aria-labelledby="t-videos" className="grid gap-6">
          <SectionTitle id="t-videos">Vídeos</SectionTitle>
          <ul className="border-t border-border">
            {videos.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-4">
                <a href={v.url!} target="_blank" rel="noopener noreferrer nofollow" className="flex min-w-0 items-center gap-4 hover:underline">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-muted">
                    <Play className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-lg">{v.caption ?? "Vídeo"}</span>
                    <span className="text-sm text-muted-foreground">En {videoSource(v.url!)}</span>
                  </span>
                </a>
                {manage ? (
                  <form action={deleteItem}>
                    <input type="hidden" name="slug" value={hidden.slug} />
                    <input type="hidden" name="albumId" value={hidden.albumId} />
                    <input type="hidden" name="itemId" value={v.id} />
                    <SubmitButton variant="ghost" size="sm" aria-label={`Quitar el vídeo ${v.caption ?? ""}`.trim()}>
                      Quitar
                    </SubmitButton>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {manage ? (
        <details className="panel p-6 sm:p-8">
          <summary className="cursor-pointer text-lg">Editar el álbum</summary>
          <div className="mt-6 grid gap-8">
            <AlbumForm
              slug={ctx.slug}
              today={localDate(new Date(), ctx.timezone)}
              album={{ id: album.id, title: album.title, takenOn: album.taken_on, description: album.description }}
            />
            <form action={deleteAlbum} className="border-t border-border pt-6">
              <input type="hidden" name="slug" value={hidden.slug} />
              <input type="hidden" name="albumId" value={hidden.albumId} />
              <SubmitButton variant="ghost" size="sm">
                Borrar el álbum con todas sus fotos
              </SubmitButton>
            </form>
          </div>
        </details>
      ) : null}
    </div>
  );
}

/** The children this family manages that belong to the album's team (all of them in a club album). */
async function familyKids(clubId: string, groupId: string | null): Promise<{ id: string; name: string }[]> {
  const mine = (await myPlayers(clubId)).filter((p) => p.canManage);
  if (!mine.length) return [];
  let ids = new Set(mine.map((p) => p.id));
  if (groupId) {
    const supabase = await createClient();
    const { data } = await supabase.from("group_players").select("player_id").eq("group_id", groupId).in("player_id", [...ids]);
    ids = new Set((data ?? []).map((r) => r.player_id));
  }
  return mine.filter((p) => ids.has(p.id)).map((p) => ({ id: p.id, name: `${p.first_name} ${p.last_name}` }));
}

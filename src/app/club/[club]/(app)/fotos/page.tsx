import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Camera } from "lucide-react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { albumGroups, requirePhotos, signAlbumPhotos } from "@/modules/photos/access";
import { AlbumForm } from "@/modules/photos/components/photo-forms";
import { thumbPath } from "@/modules/photos/paths";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Fotos" };

export default function PhotosPage(props: PageProps<"/club/[club]/fotos">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Photos params={props.params} />
    </Suspense>
  );
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

async function Photos({ params }: { params: PageProps<"/club/[club]/fotos">["params"] }) {
  const { club } = await params;
  const { ctx, manage, board } = await requirePhotos(club);
  const supabase = await createClient();
  const [{ data: albums }, { data: queue }, groups] = await Promise.all([
    supabase.rpc("club_albums", { p_club: ctx.clubId }),
    manage ? supabase.rpc("photo_removal_queue", { p_club: ctx.clubId }) : Promise.resolve({ data: [] }),
    manage ? albumGroups(ctx, board) : Promise.resolve([]),
  ]);
  const list = albums ?? [];
  const covers = await signAlbumPhotos(list.flatMap((a) => (a.cover_path ? [thumbPath(a.cover_path)] : [])));
  const options = [...(board ? [{ value: "club", label: "Todo el club" }] : []), ...groups.map((g) => ({ value: g.id, label: g.name }))];
  const base = `/club/${ctx.slug}/fotos`;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <PageHeader
        title="Fotos"
        description={
          manage
            ? "Álbumes de fotos y vídeos de cada equipo. Los ven sus jugadores y familias; los del club, todo el club. Nada es público."
            : "Las fotos y vídeos de tus equipos y del club. Solo los ve la gente del club."
        }
      />

      {(queue ?? []).length > 0 ? (
        <section aria-labelledby="t-queue" className="grid gap-5">
          <SectionTitle id="t-queue" action={<span className="figure text-3xl text-destructive">{(queue ?? []).length}</span>}>
            Peticiones de retirada
          </SectionTitle>
          <p className="max-w-3xl text-muted-foreground">Estas fotos ya no se ven. Decide si las borras o si vuelven a mostrarse.</p>
          <ul className="border-t border-border">
            {(queue ?? []).map((r) => (
              <li key={r.request_id}>
                <Link href={`${base}/${r.album_id}?foto=${r.item_id}#visor`} className="grid gap-1 border-b border-border py-4 hover:bg-muted/60">
                  <span className="text-lg">
                    {r.player_name} · {r.album_title}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Pedido el {formatDate(r.created_at, ctx.timezone)}
                    {r.reason ? ` · «${r.reason}»` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {manage && options.length > 0 ? (
        <details className="panel p-6 sm:p-8">
          <summary className="cursor-pointer text-xl">Nuevo álbum</summary>
          <div className="mt-6">
            <AlbumForm slug={ctx.slug} today={localDate(new Date(), ctx.timezone)} groups={options} />
          </div>
        </details>
      ) : null}

      <section aria-labelledby="t-albums" className="grid gap-6">
        <SectionTitle id="t-albums">Álbumes</SectionTitle>
        {list.length === 0 ? (
          <p className="text-lg text-muted-foreground">
            {manage ? "Todavía no hay álbumes. Crea el primero y sube las fotos desde el móvil." : "Todavía no hay fotos de tus equipos."}
          </p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((a) => {
              const cover = a.cover_path ? covers.get(thumbPath(a.cover_path)) : undefined;
              return (
                <li key={a.id}>
                  <Link href={`${base}/${a.id}`} className="group grid gap-3">
                    <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-2xl bg-muted">
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={cover} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                      ) : (
                        <Camera className="size-10 text-muted-foreground" aria-hidden />
                      )}
                    </div>
                    <span className="grid gap-1">
                      <span className="display text-2xl group-hover:underline">{a.title}</span>
                      <span className="text-sm text-muted-foreground">
                        {a.group_name ?? "Todo el club"} · {formatDate(`${a.taken_on}T12:00:00Z`, ctx.timezone)} · {count(Number(a.photos), "foto", "fotos")}
                        {Number(a.videos) > 0 ? ` · ${count(Number(a.videos), "vídeo", "vídeos")}` : ""}
                        {Number(a.hidden) > 0 ? ` · ${count(Number(a.hidden), "oculta", "ocultas")}` : ""}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { PendingButton } from "@/components/forms/form-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { deletePost } from "@/modules/site/actions";
import { requireSite } from "@/modules/site/access";
import { WebTabs } from "@/modules/site/components/web-tabs";

export const metadata: Metadata = { title: "Noticias de la web" };

export default function WebNewsPage(props: PageProps<"/club/[club]/gestion/web/noticias">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <WebNews params={props.params} />
    </Suspense>
  );
}

const dateFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "Atlantic/Canary" });

async function WebNews({ params }: { params: PageProps<"/club/[club]/gestion/web/noticias">["params"] }) {
  const { club } = await params;
  const { ctx, supabase, site, newRequests } = await requireSite(club);
  const { data } = await supabase
    .from("site_posts")
    .select("id, slug, title, published_at, created_at")
    .eq("club_id", ctx.clubId)
    .order("published_at", { ascending: false, nullsFirst: true })
    .order("created_at", { ascending: false })
    .limit(200);
  const posts = data ?? [];
  const base = `/club/${ctx.slug}/gestion/web/noticias`;
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      <PageHeader title="Noticias" description="Crónicas, avisos públicos y novedades que salen en la web del club.">
        <Button asChild size="lg">
          <Link href={`${base}/new`}>Nueva noticia</Link>
        </Button>
      </PageHeader>
      <WebTabs slug={ctx.slug} current="news" published={!!site?.published} newRequests={newRequests} />
      {posts.length === 0 ? (
        <p className="text-lg text-muted-foreground">Aún no hay noticias. La primera puede ser la presentación de la temporada.</p>
      ) : (
        <ul className="grid divide-y divide-border border-y border-border">
          {posts.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5">
              <div className="min-w-0 flex-1">
                <Link href={`${base}/${p.id}`} className="text-xl font-medium underline-offset-4 hover:underline">
                  {p.title}
                </Link>
                <p className="text-sm text-muted-foreground">{p.published_at ? `Publicada el ${dateFmt.format(new Date(p.published_at))}` : `Borrador · ${dateFmt.format(new Date(p.created_at))}`}</p>
              </div>
              {p.published_at ? <Badge>Publicada</Badge> : <Badge variant="outline">Borrador</Badge>}
              {p.published_at && site?.published ? (
                <a href={`/club/${ctx.slug}/noticias/${p.slug}`} target="_blank" rel="noopener" className="text-sm underline underline-offset-4">
                  Ver
                </a>
              ) : null}
              <form action={deletePost}>
                <input type="hidden" name="slug" value={ctx.slug} />
                <input type="hidden" name="postId" value={p.id} />
                <PendingButton type="submit" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" aria-label={`Borrar «${p.title}»`}>
                  Borrar
                </PendingButton>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

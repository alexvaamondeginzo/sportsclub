import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { clubAssetUrl } from "@/core/branding/assets";
import { requireSite } from "@/modules/site/access";
import { PostForm } from "@/modules/site/components/admin-forms";

export const metadata: Metadata = { title: "Editar noticia" };

export default function EditPostPage(props: PageProps<"/club/[club]/gestion/web/noticias/[postId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <EditPost params={props.params} />
    </Suspense>
  );
}

async function EditPost({ params }: { params: PageProps<"/club/[club]/gestion/web/noticias/[postId]">["params"] }) {
  const { club, postId } = await params;
  if (!z.uuid().safeParse(postId).success) notFound();
  const { ctx, supabase } = await requireSite(club);
  const { data: p } = await supabase.from("site_posts").select("*").eq("id", postId).eq("club_id", ctx.clubId).maybeSingle();
  if (!p) notFound();
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-10">
      <BackLink href={`/club/${ctx.slug}/gestion/web/noticias`}>Noticias</BackLink>
      <PageHeader title="Editar noticia" />
      <PostForm
        slug={ctx.slug}
        clubId={ctx.clubId}
        initial={{
          id: p.id,
          title: p.title,
          excerpt: p.excerpt,
          body: p.body,
          titleEn: p.title_en,
          bodyEn: p.body_en,
          coverPath: p.cover_path,
          coverUrl: clubAssetUrl(p.cover_path),
          published: !!p.published_at,
        }}
      />
    </div>
  );
}

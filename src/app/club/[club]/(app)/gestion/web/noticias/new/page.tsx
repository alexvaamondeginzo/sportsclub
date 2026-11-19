import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSite } from "@/modules/site/access";
import { PostForm } from "@/modules/site/components/admin-forms";

export const metadata: Metadata = { title: "Nueva noticia" };

export default function NewPostPage(props: PageProps<"/club/[club]/gestion/web/noticias/new">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <NewPost params={props.params} />
    </Suspense>
  );
}

async function NewPost({ params }: { params: PageProps<"/club/[club]/gestion/web/noticias/new">["params"] }) {
  const { club } = await params;
  const { ctx } = await requireSite(club);
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-10">
      <BackLink href={`/club/${ctx.slug}/gestion/web/noticias`}>Noticias</BackLink>
      <PageHeader title="Nueva noticia" />
      <PostForm slug={ctx.slug} clubId={ctx.clubId} />
    </div>
  );
}

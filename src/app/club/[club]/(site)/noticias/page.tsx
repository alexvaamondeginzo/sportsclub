import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { clubMetadata } from "@/modules/branding/metadata";
import { getPublicClub } from "@/modules/branding/public";
import { NewsSection } from "@/modules/site/components/sections";
import { SiteFrame } from "@/modules/site/components/site-frame";
import { loadSite } from "@/modules/site/load";
import { getPublishedPosts, getSiteSettings } from "@/modules/site/public";

export async function generateMetadata(props: PageProps<"/club/[club]/noticias">): Promise<Metadata> {
  const { club } = await props.params;
  const brand = await getPublicClub({ slug: club });
  if (!brand) return { title: "Club no encontrado" };
  const site = await getSiteSettings(brand.clubId);
  return { ...clubMetadata(brand, { index: !!site?.published }), title: `Noticias · ${brand.displayName}` };
}

export default function NewsPage(props: PageProps<"/club/[club]/noticias">) {
  return (
    <Suspense fallback={<Skeleton className="h-dvh w-full rounded-none" />}>
      <News params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function News({ params, searchParams }: Pick<PageProps<"/club/[club]/noticias">, "params" | "searchParams">) {
  const { club } = await params;
  const { brand, site, lang, signedIn, member } = await loadSite(club, (await searchParams).lang, { requirePublished: true });
  const posts = await getPublishedPosts(brand.clubId, 30);
  return (
    <SiteFrame brand={brand} site={site} lang={lang} current="news" path={`/club/${brand.slug}/noticias`} signedIn={signedIn} member={member}>
      <main className="pt-10">
        <NewsSection slug={brand.slug} posts={posts} lang={lang} heading="h1" />
      </main>
    </SiteFrame>
  );
}

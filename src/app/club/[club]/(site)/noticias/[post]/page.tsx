import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { clubMetadata } from "@/modules/branding/metadata";
import { getPublicClub } from "@/modules/branding/public";
import { formatDay } from "@/modules/site/components/sections";
import { SiteFrame } from "@/modules/site/components/site-frame";
import { dict, withLang } from "@/modules/site/i18n";
import { loadSite } from "@/modules/site/load";
import { getPost, getSiteSettings } from "@/modules/site/public";
import { paragraphs } from "@/modules/site/sections";

export async function generateMetadata(props: PageProps<"/club/[club]/noticias/[post]">): Promise<Metadata> {
  const { club, post: slug } = await props.params;
  const brand = await getPublicClub({ slug: club });
  if (!brand) return { title: "Club no encontrado" };
  const [site, post] = await Promise.all([getSiteSettings(brand.clubId), getPost(brand.clubId, slug)]);
  if (!site?.published || !post) return { title: "Noticia no encontrada" };
  const base = clubMetadata(brand, { index: true });
  return {
    ...base,
    title: `${post.title} · ${brand.displayName}`,
    description: post.excerpt ?? undefined,
    openGraph: {
      ...base.openGraph,
      type: "article",
      title: post.title,
      description: post.excerpt ?? undefined,
      url: `/club/${brand.slug}/noticias/${post.slug}`,
      publishedTime: post.publishedAt,
      ...(post.coverUrl ? { images: [{ url: post.coverUrl, alt: post.title }] } : {}),
    },
    twitter: { card: post.coverUrl ? "summary_large_image" : "summary" },
  };
}

export default function PostPage(props: PageProps<"/club/[club]/noticias/[post]">) {
  return (
    <Suspense fallback={<Skeleton className="h-dvh w-full rounded-none" />}>
      <PostView params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function PostView({ params, searchParams }: Pick<PageProps<"/club/[club]/noticias/[post]">, "params" | "searchParams">) {
  const { club, post: slug } = await params;
  const { brand, site, lang, signedIn, member } = await loadSite(club, (await searchParams).lang, { requirePublished: true });
  const post = await getPost(brand.clubId, slug);
  if (!post) notFound();
  const t = dict(lang);
  const english = lang === "en" && post.titleEn && post.bodyEn;
  const title = english ? post.titleEn! : post.title;
  const body = english ? post.bodyEn! : post.body;
  return (
    <SiteFrame brand={brand} site={site} lang={lang} current="news" path={`/club/${brand.slug}/noticias/${post.slug}`} signedIn={signedIn} member={member}>
      <main className="mx-auto max-w-[860px] px-5 pt-10 pb-12 md:px-8">
        <Link href={withLang(`/club/${brand.slug}/noticias`, lang)} className="font-semibold underline-offset-4 hover:underline">
          ← {t.backToNews}
        </Link>
        <article className="site-card mt-6 overflow-hidden">
          {post.coverUrl ? (
            <div className="relative h-[clamp(220px,45vw,440px)]">
              <Image src={post.coverUrl} alt="" fill preload sizes="(min-width: 1240px) 1100px, 100vw" className="object-cover" />
            </div>
          ) : null}
          <div className="grid gap-5 p-7 md:p-12">
            <time dateTime={post.publishedAt} className="site-eyebrow">
              {formatDay(post.publishedAt, lang, { day: "numeric", month: "long", year: "numeric" })}
            </time>
            <h1 className="text-[clamp(2.4rem,6vw,4rem)] leading-[0.92]">{title}</h1>
            {post.excerpt && !english ? <p className="text-xl leading-relaxed text-[#3d3d3d]">{post.excerpt}</p> : null}
            <div className="grid gap-5 text-lg leading-[1.75] text-[#2a2a2a]">
              {paragraphs(body).map((lines, i) => (
                <p key={i}>
                  {lines.map((l, j) => (
                    <span key={j}>
                      {j > 0 ? <br /> : null}
                      {l}
                    </span>
                  ))}
                </p>
              ))}
            </div>
          </div>
        </article>
      </main>
    </SiteFrame>
  );
}

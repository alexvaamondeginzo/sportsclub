import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { clubMetadata } from "@/modules/branding/metadata";
import { getPublicClub } from "@/modules/branding/public";
import { SchoolSection } from "@/modules/site/components/sections";
import { SiteFrame } from "@/modules/site/components/site-frame";
import { TrialForm } from "@/modules/site/components/trial-form";
import { dict } from "@/modules/site/i18n";
import { loadSite } from "@/modules/site/load";
import { getSchoolGroups, getSiteSettings } from "@/modules/site/public";

export async function generateMetadata(props: PageProps<"/club/[club]/escuela">): Promise<Metadata> {
  const { club } = await props.params;
  const brand = await getPublicClub({ slug: club });
  if (!brand) return { title: "Club no encontrado" };
  const site = await getSiteSettings(brand.clubId);
  return { ...clubMetadata(brand, { index: !!site?.published }), title: `Escuela · ${brand.displayName}` };
}

export default function SchoolPage(props: PageProps<"/club/[club]/escuela">) {
  return (
    <Suspense fallback={<Skeleton className="h-dvh w-full rounded-none" />}>
      <School params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function School({ params, searchParams }: Pick<PageProps<"/club/[club]/escuela">, "params" | "searchParams">) {
  const { club } = await params;
  const sp = await searchParams;
  const { brand, site, lang, signedIn, member } = await loadSite(club, sp.lang, { requirePublished: true });
  const groups = await getSchoolGroups(brand.clubId);
  const t = dict(lang);
  const preselect = typeof sp.grupo === "string" && groups.some((g) => g.id === sp.grupo) ? sp.grupo : undefined;
  const options = groups.map((g) => ({
    id: g.id,
    label: `${g.name}${g.category ? ` · ${g.category}` : ""}${g.freePlaces === 0 ? ` (${lang === "en" ? "waiting list" : "lista de espera"})` : ""}`,
  }));
  return (
    <SiteFrame brand={brand} site={site} lang={lang} current="school" path={`/club/${brand.slug}/escuela`} signedIn={signedIn} member={member}>
      <main>
        <h1 className="sr-only">
          {t.school} · {brand.displayName}
        </h1>
        <SchoolSection slug={brand.slug} site={site!} groups={groups} lang={lang} />
        <section id="prueba" aria-labelledby="t-trial" className="mx-auto max-w-[900px] scroll-mt-6 px-5 py-14 md:px-8">
          <div className="site-card p-7 md:p-10">
            <h2 id="t-trial" className="mb-6 text-[clamp(2.2rem,5vw,3rem)] leading-[0.95]">
              {t.formTitle}
            </h2>
            {site?.trialsEnabled ? <TrialForm slug={brand.slug} lang={lang} groups={options} preselect={preselect} /> : <p className="text-[#5c5c5c]">{t.formClosed}</p>}
          </div>
        </section>
      </main>
    </SiteFrame>
  );
}

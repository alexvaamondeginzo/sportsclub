import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/auth-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { createAdminClient } from "@/core/db/admin";
import { getPublicClub } from "@/modules/branding/public";
import { RegistrationForm } from "@/modules/registration/components/registration-form";
import { TEXTS, isLang } from "@/modules/registration/i18n";

export async function generateMetadata(props: PageProps<"/inscripcion/[club]">): Promise<Metadata> {
  const { club } = await props.params;
  const sp = await props.searchParams;
  const brand = await getPublicClub({ slug: club });
  const t = TEXTS[isLang(sp.lang) ? sp.lang : "es"];
  return { title: brand ? t.htmlTitle(brand.displayName) : "Inscripción", robots: { index: false, follow: false } };
}

export default function RegistrationPage(props: PageProps<"/inscripcion/[club]">) {
  return (
    <Suspense
      fallback={
        <AuthShell title="…">
          <Skeleton className="h-96 w-full" />
        </AuthShell>
      }
    >
      <Registration params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

type Form = { club_id: string; name: string; note: string | null; groups: { id: string; name: string }[] } | null;

async function Registration({
  params,
  searchParams,
}: {
  params: PageProps<"/inscripcion/[club]">["params"];
  searchParams: PageProps<"/inscripcion/[club]">["searchParams"];
}) {
  await connection();
  const { club } = await params;
  const sp = await searchParams;
  const lang = isLang(sp.lang) ? sp.lang : "es";
  const t = TEXTS[lang];
  const brand = await getPublicClub({ slug: club });
  const { data } = brand ? await createAdminClient().rpc("registration_form", { p_slug: brand.slug }) : { data: null };
  const form = data as Form;
  const authClub = brand
    ? { displayName: brand.displayName, logoUrl: brand.logoUrl, primaryColor: brand.primaryColor, secondaryColor: brand.secondaryColor, whiteLabel: brand.whiteLabel }
    : null;
  const other = lang === "es" ? "en" : "es";
  const switcher = brand ? (
    <Link href={`/inscripcion/${brand.slug}?lang=${other}`} hrefLang={other} lang={other} className="display text-lg underline underline-offset-4">
      {t.switchLang}
    </Link>
  ) : null;

  if (!brand || !form) {
    return (
      <AuthShell club={authClub} title={brand ? t.title(brand.displayName) : "Inscripción"} description={brand ? t.closed(brand.displayName) : undefined}>
        {switcher}
      </AuthShell>
    );
  }
  return (
    <AuthShell club={authClub} title={t.title(form.name)} description={t.intro}>
      <div className="grid gap-8">
        {switcher}
        {form.note ? <p className="panel p-5 whitespace-pre-line">{form.note}</p> : null}
        <RegistrationForm slug={brand.slug} lang={lang} groups={form.groups} />
      </div>
    </AuthShell>
  );
}

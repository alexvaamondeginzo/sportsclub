import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublicClub } from "@/modules/branding/public";
import { SiteFrame } from "@/modules/site/components/site-frame";
import { loadSite } from "@/modules/site/load";

export async function generateMetadata(props: PageProps<"/club/[club]/privacidad">): Promise<Metadata> {
  const { club } = await props.params;
  const brand = await getPublicClub({ slug: club });
  return { title: brand ? `Privacidad · ${brand.displayName}` : "Club no encontrado", robots: { index: false } };
}

export default function ClubPrivacyPage(props: PageProps<"/club/[club]/privacidad">) {
  return (
    <Suspense fallback={<Skeleton className="h-dvh w-full rounded-none" />}>
      <Privacy params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

/**
 * Who handles the data people send from this website (the trial form):
 * the club is the controller, SportsClub its processor. The texts are in
 * Spanish; they are a starting point the club should review.
 */
async function Privacy({ params, searchParams }: Pick<PageProps<"/club/[club]/privacidad">, "params" | "searchParams">) {
  const { club } = await params;
  const { brand, site, lang, signedIn, member } = await loadSite(club, (await searchParams).lang, { requirePublished: true });
  const controller = brand.legalName ?? brand.displayName;
  const contact = brand.contactEmail;
  return (
    <SiteFrame brand={brand} site={site} lang={lang} current="privacy" path={`/club/${brand.slug}/privacidad`} signedIn={signedIn} member={member}>
      <main className="mx-auto max-w-[860px] px-5 pt-10 pb-12 md:px-8">
        <article lang="es" className="site-card grid gap-5 p-7 text-lg leading-relaxed text-[#2a2a2a] md:p-12">
          <h1 className="text-[clamp(2.4rem,6vw,3.6rem)] leading-[0.92] text-[#111]">Privacidad de esta web</h1>
          <p>
            <strong>Responsable:</strong> {controller}
            {contact ? (
              <>
                {" "}
                · <a href={`mailto:${contact}`} className="underline underline-offset-4">{contact}</a>
              </>
            ) : null}
            .
          </p>
          <p>
            <strong>Qué datos y para qué:</strong> los que envías en la solicitud de prueba (nombre y año de nacimiento del deportista, nombre de la
            persona responsable, correo, teléfono y mensaje), solo para contactarte, proponerte un entrenamiento de prueba y, si el grupo está
            completo, avisarte cuando haya plaza. La base legal es tu consentimiento, que puedes retirar cuando quieras.
          </p>
          <p>
            <strong>Quién más interviene:</strong> SportsClub, la plataforma que usa el club, trata los datos por encargo del club y con un
            contrato. No se ceden a nadie más ni se usan para publicidad.
          </p>
          <p>
            <strong>Cuánto tiempo:</strong> hasta un año después de cerrar tu solicitud, y nunca más de dos años.
          </p>
          <p>
            <strong>Tus derechos:</strong> puedes pedir al club el acceso, la rectificación o la supresión de tus datos
            {contact ? <> escribiendo a <a href={`mailto:${contact}`} className="underline underline-offset-4">{contact}</a></> : null}, y reclamar ante la
            Agencia Española de Protección de Datos (<a href="https://www.aepd.es" className="underline underline-offset-4">aepd.es</a>).
          </p>
          <p>
            Esta web solo usa las cookies técnicas imprescindibles. Más información en la{" "}
            <Link href="/legal/privacidad" className="underline underline-offset-4">
              política de privacidad de SportsClub
            </Link>
            .
          </p>
        </article>
      </main>
    </SiteFrame>
  );
}

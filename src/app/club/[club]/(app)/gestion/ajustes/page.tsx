import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireClubPermission } from "@/core/tenant/context";
import { clubAssetUrl } from "@/core/branding/assets";
import { BrandingForm } from "@/modules/branding/components/branding-form";
import { LogoUploader } from "@/modules/branding/components/logo-uploader";
import { CoverPhotoForm } from "@/modules/branding/components/cover-photo-form";
import { SportForm } from "@/modules/branding/components/sport-form";
import { getCoverPhoto } from "@/modules/site/public";

export const metadata: Metadata = { title: "Ajustes del club" };

export default function SettingsPage(props: PageProps<"/club/[club]/gestion/ajustes">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Settings params={props.params} />
    </Suspense>
  );
}

async function Settings({ params }: { params: PageProps<"/club/[club]/gestion/ajustes">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "club.manage");
  const cover = await getCoverPhoto(ctx.clubId);
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <PageHeader
        title="Ajustes del club"
        description="Deporte, logotipo, foto de portada, nombre, colores y datos de contacto. Se aplican a toda la aplicación de tu club y a la app instalada en el móvil."
      />
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline" className="h-auto min-h-12 max-w-full py-3 whitespace-normal">
          <Link href={`/club/${ctx.slug}/gestion/ajustes/catalog`}>Catálogos: categorías, niveles, sedes y {ctx.terms.places}</Link>
        </Button>
        <Button asChild variant="outline" className="h-auto min-h-12 max-w-full py-3 whitespace-normal">
          <Link href={`/club/${ctx.slug}/gestion/memoria`}>Memoria de temporada</Link>
        </Button>
        <Button asChild variant="outline" className="h-auto min-h-12 max-w-full py-3 whitespace-normal">
          <Link href={`/club/${ctx.slug}/proteccion`}>Protección de menores</Link>
        </Button>
        <Button asChild variant="outline" className="h-auto min-h-12 max-w-full py-3 whitespace-normal">
          <Link href={`/club/${ctx.slug}/gestion/instituciones`}>Instituciones (Cabildo, ayuntamiento)</Link>
        </Button>
        <Button asChild variant="outline" className="h-auto min-h-12 max-w-full py-3 whitespace-normal">
          <Link href={`/club/${ctx.slug}/escolares`}>Juegos Escolares</Link>
        </Button>
        <Button asChild variant="outline" className="h-auto min-h-12 max-w-full py-3 whitespace-normal">
          <Link href={`/club/${ctx.slug}/gestion/inscripciones`}>Inscripción online</Link>
        </Button>
      </div>
      <section aria-labelledby="t-sport" className="grid gap-8">
        <SectionTitle id="t-sport">Deporte</SectionTitle>
        <p className="-mt-4 max-w-2xl text-muted-foreground">
          Cambia las palabras de la app: {ctx.terms.place}, {ctx.terms.groups.toLowerCase()}… Más adelante también decidirá si tenéis partidos o torneos.
        </p>
        <SportForm slug={ctx.slug} sport={ctx.sport} />
      </section>
      <section aria-labelledby="t-logo" className="grid gap-8">
        <SectionTitle id="t-logo">Logotipo</SectionTitle>
        <LogoUploader
          slug={ctx.slug}
          clubId={ctx.clubId}
          clubName={ctx.branding.displayName}
          logoUrl={clubAssetUrl(ctx.branding.logoPath)}
          primary={ctx.branding.primaryColor}
        />
      </section>
      <section aria-labelledby="t-portada" className="grid gap-8">
        <SectionTitle id="t-portada">Foto de portada</SectionTitle>
        <CoverPhotoForm slug={ctx.slug} clubId={ctx.clubId} path={cover.path} url={cover.url} />
      </section>
      <BrandingForm
        slug={ctx.slug}
        initial={{
          displayName: ctx.branding.displayName,
          primaryColor: ctx.branding.primaryColor,
          secondaryColor: ctx.branding.secondaryColor,
          contactEmail: ctx.branding.contactEmail,
          contactPhone: ctx.branding.contactPhone,
          website: ctx.branding.website,
          address: ctx.branding.address,
        }}
      />
    </div>
  );
}

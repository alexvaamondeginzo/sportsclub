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

/** The settings, one tab at a time; the first is the one most clubs come for. */
const TABS = [
  { id: "marca", label: "Nombre y colores" },
  { id: "imagen", label: "Escudo y portada" },
  { id: "deporte", label: "Deporte" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function SettingsPage(props: PageProps<"/club/[club]/gestion/ajustes">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Settings params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Settings({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/gestion/ajustes">["params"];
  searchParams: PageProps<"/club/[club]/gestion/ajustes">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireClubPermission(club, "club.manage");
  const tab: Tab = TABS.find((t) => t.id === sp.seccion)?.id ?? "marca";
  const cover = tab === "imagen" ? await getCoverPhoto(ctx.clubId) : null;
  const base = `/club/${ctx.slug}`;
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      <PageHeader title="Ajustes del club">
        <Button asChild variant="outline">
          <Link href={`${base}/gestion/ajustes/catalog`}>Catálogos</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`${base}/gestion/inscripciones`}>Inscripción online</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`${base}/gestion/memoria`}>Memoria de temporada</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`${base}/proteccion`}>Protección de menores</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`${base}/gestion/instituciones`}>Instituciones</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`${base}/escolares`}>Juegos Escolares</Link>
        </Button>
      </PageHeader>

      <nav aria-label="Apartados de los ajustes" className="flex flex-wrap gap-2 border-b border-border pb-6">
        {TABS.map((t) => (
          <Link key={t.id} href={`${base}/gestion/ajustes?seccion=${t.id}`} aria-current={t.id === tab ? "page" : undefined} className="chip">
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "marca" ? (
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
      ) : null}

      {tab === "imagen" && cover ? (
        <>
          <section aria-labelledby="t-logo" className="grid gap-8">
            <SectionTitle id="t-logo">Escudo</SectionTitle>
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
        </>
      ) : null}

      {tab === "deporte" ? (
        <section aria-labelledby="t-sport" className="grid gap-8">
          <SectionTitle id="t-sport">Deporte</SectionTitle>
          <SportForm slug={ctx.slug} sport={ctx.sport} />
        </section>
      ) : null}
    </div>
  );
}

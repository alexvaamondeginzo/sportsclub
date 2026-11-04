import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireClubPermission } from "@/core/tenant/context";
import { BrandingForm } from "@/modules/branding/components/branding-form";

export const metadata: Metadata = { title: "Ajustes del club" };

export default function SettingsPage(props: PageProps<"/c/[club]/settings">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Settings params={props.params} />
    </Suspense>
  );
}

async function Settings({ params }: { params: PageProps<"/c/[club]/settings">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "club.manage");
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <PageHeader
        title="Ajustes del club"
        description="Nombre, colores y datos de contacto. Los colores se aplican a toda la aplicación de tu club. El logotipo y la portada llegarán más adelante."
      />
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link href={`/c/${ctx.slug}/settings/catalog`}>Catálogos: categorías, niveles, sedes y pistas</Link>
        </Button>
      </div>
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

import type { Metadata } from "next";
import { Suspense } from "react";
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
    <div className="grid gap-8">
      <header>
        <h1 className="text-2xl font-semibold">Ajustes del club</h1>
        <p className="mt-1 text-muted-foreground">
          Nombre, colores y datos de contacto. Los colores se aplican a toda la aplicación de tu club. El logotipo y la
          portada llegarán más adelante.
        </p>
      </header>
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

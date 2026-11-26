import { Suspense } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireInstitution } from "@/modules/institutions/access";
import { INSTITUTION_KIND_LABELS } from "@/modules/institutions/catalog";
import { InstitutionNav } from "@/modules/institutions/components/institution-nav";

export default function InstitutionLayout({ children, params }: LayoutProps<"/institucion/[slug]">) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-10 w-64" />}>
      <Shell params={params}>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children, params }: { children: React.ReactNode; params: LayoutProps<"/institucion/[slug]">["params"] }) {
  const { slug } = await params;
  const ctx = await requireInstitution(slug);
  const b = `/institucion/${ctx.slug}`;
  return (
    <>
      <AppHeader email={ctx.email}>
        <span className="display hidden rounded-md bg-primary px-2.5 py-1.5 text-base leading-none text-primary-foreground sm:inline">
          {INSTITUTION_KIND_LABELS[ctx.kind]}
        </span>
      </AppHeader>
      <div className="mx-auto max-w-[1400px] px-5 pt-8 md:px-12 print:hidden">
        <p className="display text-2xl">{ctx.name}</p>
        <div className="mt-4">
          <InstitutionNav
            items={[
              { href: b, label: "Panel", exact: true },
              { href: `${b}/instalaciones`, label: "Instalaciones" },
              { href: `${b}/escolares`, label: "Juegos Escolares" },
              { href: `${b}/centros`, label: "Centros" },
              { href: `${b}/equipo`, label: "Equipo" },
            ]}
          />
        </div>
      </div>
      <main className="mx-auto grid max-w-[1400px] gap-16 px-5 pt-12 pb-24 md:px-12 print:pt-0">{children}</main>
    </>
  );
}

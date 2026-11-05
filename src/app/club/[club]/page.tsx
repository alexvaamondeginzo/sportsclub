import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { CourtScene } from "@/components/brand/court-scene";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/core/auth/session";
import { BrandStyleTag } from "@/core/branding/brand-style-tag";
import { initials } from "@/lib/text";
import { clubMetadata } from "@/modules/branding/metadata";
import { getPublicClub } from "@/modules/branding/public";

export async function generateMetadata(props: PageProps<"/club/[club]">): Promise<Metadata> {
  const { club } = await props.params;
  const brand = await getPublicClub({ slug: club });
  return brand ? { ...clubMetadata(brand, { index: true }), title: { absolute: brand.displayName } } : { title: "Club no encontrado" };
}

export default function PublicClubPage(props: PageProps<"/club/[club]">) {
  return (
    <Suspense fallback={<Skeleton className="h-dvh w-full" />}>
      <PublicClub params={props.params} />
    </Suspense>
  );
}

/**
 * The club's public page, the link to share with families: brand,
 * contact and the way in. Nothing about members, players or money.
 */
async function PublicClub({ params }: { params: PageProps<"/club/[club]">["params"] }) {
  const { club } = await params;
  const brand = await getPublicClub({ slug: club });
  if (!brand) notFound();
  const user = await getSessionUser();
  const appHref = `/c/${brand.slug}`;
  const enter = user ? appHref : `/login?next=${encodeURIComponent(appHref)}`;
  const contact = [
    brand.address ? { icon: MapPin, label: brand.address, href: `https://www.openstreetmap.org/search?query=${encodeURIComponent(brand.address)}` } : null,
    brand.contactPhone ? { icon: Phone, label: brand.contactPhone, href: `tel:${brand.contactPhone.replace(/[^\d+]/g, "")}` } : null,
    brand.contactEmail ? { icon: Mail, label: brand.contactEmail, href: `mailto:${brand.contactEmail}` } : null,
    brand.website ? { icon: Globe, label: brand.website.replace(/^https:\/\//, "").replace(/\/$/, ""), href: brand.website } : null,
  ].filter((c): c is NonNullable<typeof c> => c !== null);

  return (
    <div className="min-h-dvh bg-black">
      <BrandStyleTag brand={{ primary: brand.primaryColor, secondary: brand.secondaryColor }} />
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-6 px-5 py-6 md:px-12">
        <span className="flex min-w-0 items-center gap-4">
          {brand.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logoUrl} alt="" className="max-h-14 max-w-32 object-contain" />
          ) : (
            <span aria-hidden className="display text-4xl">
              {initials(brand.displayName)}
            </span>
          )}
          <span className="display truncate text-2xl max-sm:sr-only">{brand.displayName}</span>
        </span>
        <Button asChild variant="outline">
          <Link href={enter}>{user ? "Ir a la app" : "Entrar"}</Link>
        </Button>
      </header>

      <main>
        <section className="relative isolate flex min-h-[560px] items-end overflow-hidden md:min-h-[min(760px,86vh)]">
          <CourtScene />
          <div className="w-full px-5 pt-36 pb-14 md:px-12 md:pb-28">
            <div className="mx-auto max-w-[1400px]">
              <h1 className="max-w-5xl text-[clamp(3.5rem,10vw,9rem)] leading-[0.9] break-words">{brand.displayName}</h1>
              <p className="mt-6 max-w-2xl text-xl text-white/85">Entrenamientos, avisos y pagos del club, en una sola app.</p>
              <div className="mt-10 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href={enter}>{user ? "Ir a la app del club" : "Entrar"}</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="t-contact" className="mx-auto grid max-w-[1400px] gap-12 px-5 py-20 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:px-12">
          <div className="grid content-start gap-5">
            <h2 id="t-contact" className="text-[clamp(2.5rem,5vw,4rem)]">
              Contacto
            </h2>
            {contact.length === 0 ? <p className="text-muted-foreground">El club todavía no ha publicado sus datos de contacto.</p> : null}
            <ul className="border-t border-white/15">
              {contact.map((c) => (
                <li key={c.label} className="border-b border-white/15">
                  <a href={c.href} className="flex items-center gap-4 py-5 text-lg hover:text-white/70" rel="noopener noreferrer">
                    <c.icon className="size-5 shrink-0 text-white/60" aria-hidden strokeWidth={1.5} />
                    <span className="min-w-0 break-words">{c.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="panel grid content-start gap-4 p-8">
            <p className="display text-3xl">¿Eres familia o jugador del club?</p>
            <p className="text-muted-foreground">
              El club te envía una invitación por correo. Ábrela, crea tu cuenta y ya podrás ver los entrenamientos, avisar si no vas y consultar tus
              pagos.
            </p>
            <p className="text-muted-foreground">
              En el móvil, abre el menú del navegador y elige «Añadir a pantalla de inicio» para tener la app del club con su icono.
            </p>
          </div>
        </section>
      </main>

      {!brand.whiteLabel ? (
        <footer className="px-5 pb-10 text-xs text-white/60 md:px-12">
          Con <span className="font-medium text-white/50">SportsClub</span>
        </footer>
      ) : null}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { VipForm } from "@/modules/vip/components/vip-form";

export const metadata: Metadata = {
  title: "Página web a medida para clubes deportivos",
  description: "Una web hecha para tu club, con tu escudo y tus colores. La hacemos contigo, desde Lanzarote y para clubes de toda Canarias.",
};

/**
 * MAGMA for VIP clubs: a website made entirely to measure. The club
 * leaves its details and the team writes to them. It used to be the right
 * half of the home; now it has its own page, reached from the glass bar.
 */
export default function VipPage() {
  return (
    <div className="studio-light flex min-h-dvh flex-col px-5 pt-3 pb-6 sm:pt-5">
      <header className="flex justify-center">
        <div className="glass-bar flex h-14 max-w-full items-center gap-x-5 rounded-full py-2 pr-2 pl-6 text-[0.95rem] font-medium">
          <Wordmark className="w-[4.5rem]" />
          <Link href="/login" className="display flex h-10 items-center rounded-full bg-foreground px-5 text-base whitespace-nowrap text-background hover:opacity-90">
            Entrar
          </Link>
        </div>
      </header>
      <main id="vip" className="mx-auto w-full max-w-[40rem] flex-1 py-16 md:py-24">
        <h1 className="text-center text-[clamp(3.25rem,11vw,7.5rem)] leading-[0.88]">Tu propia web, a medida</h1>
        <p className="mx-auto mt-6 max-w-md text-center text-lg text-muted-foreground">
          Hecha para tu club, con tu escudo y tus colores. La hacemos contigo, pensando en tu deporte y en tu gente, y hablamos por WhatsApp como con
          cualquiera del club.
        </p>
        <div className="mt-16 border-t border-border pt-10">
          <h2 className="display text-3xl">Cuéntanos un poco</h2>
          <p className="mt-2 mb-8 text-muted-foreground">Con esto nos basta para escribirte. Sin compromiso.</p>
          <VipForm />
        </div>
      </main>
      <footer className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 text-xs text-muted-foreground">
        <span>Hecho en Lanzarote, para los clubes de Canarias</span>
        <span>by avg</span>
      </footer>
    </div>
  );
}

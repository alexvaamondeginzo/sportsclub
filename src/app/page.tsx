import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { VipForm } from "@/modules/vip/components/vip-form";
import { VipSide } from "@/modules/vip/components/vip-side";

/**
 * Public home, in two halves. Left: GNZ, the subscription platform (sign
 * in or create an account). Right: GNZ for VIP Clubs, for clubs that want
 * a website made entirely to measure; they leave their details and the
 * team writes to them. On a computer each side scrolls on its own (the
 * mouse over the right side moves only that side) and the right side stays
 * quiet until you scroll it; on a phone it comes after the sign-in block.
 * Plain, friendly words: these are small clubs, not corporations.
 */
export default function Home() {
  return (
    <main className="grid min-h-dvh lg:h-dvh lg:grid-cols-[3fr_2fr] lg:overflow-hidden">
      <section className="no-scrollbar flex min-h-dvh flex-col px-6 py-8 md:px-12 lg:min-h-0 lg:overflow-y-auto">
        <Wordmark href={null} animate className="w-[8.5rem]" />
        <div className="flex flex-1 flex-col justify-center py-16">
          <h1 className="max-w-3xl text-[clamp(3.5rem,7vw,7rem)]">La gestión de tu club, en un solo sitio.</h1>
          <p className="mt-8 max-w-md text-xl text-muted-foreground">Jugadores, entrenamientos, asistencia y cuotas, con la imagen de tu club.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/login">Entrar</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/signup">Crear cuenta</Link>
            </Button>
          </div>

        </div>
        <footer className="flex gap-6 border-t border-border pt-5 text-sm text-muted-foreground">
          <span>GNZ for clubs · en desarrollo</span>
          <Link href="/status" className="underline-offset-4 hover:underline">
            Estado del servicio
          </Link>
        </footer>
      </section>

      <VipSide>
        <h2 id="vip-title" className="max-w-xl text-[clamp(2.5rem,4vw,4rem)] leading-[0.95]">
          Diferénciate: tu propia web, 100 % a medida.
        </h2>
        <p className="mt-6 max-w-md text-lg text-muted-foreground">Hecha para tu club, con tu escudo y tus colores. Sin plantillas y sin líos.</p>
        <ul className="mt-10 grid max-w-md gap-4 text-lg">
          <li>Es la web de tu club: tu escudo, tus colores, tu nombre.</li>
          <li>La hacemos contigo, pensando en tu deporte y en tu gente.</li>
          <li>Hablamos por WhatsApp, como con cualquiera del club.</li>
        </ul>
        <div className="mt-16 max-w-xl">
          <h3 className="display text-3xl">Cuéntanos un poco</h3>
          <p className="mt-2 mb-8 text-muted-foreground">Con esto nos basta para escribirte. Sin compromiso.</p>
          <VipForm />
        </div>
      </VipSide>
    </main>
  );
}

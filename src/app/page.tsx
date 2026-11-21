import Link from "next/link";
import { ArrowDown, Check } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { VipForm } from "@/modules/vip/components/vip-form";

/**
 * Public home, in two halves. Left: GNZ, the subscription platform (sign
 * in or create an account). Right: GNZ for VIP Clubs, for clubs that want
 * a website made entirely to measure; they leave their details and the
 * team writes to them. On a computer each half scrolls on its own (the
 * mouse over the right side moves only that side); on a phone the VIP part
 * comes after the sign-in block.
 */
export default function Home() {
  return (
    <main className="grid min-h-dvh lg:h-dvh lg:grid-cols-2 lg:overflow-hidden">
      <section className="flex min-h-dvh flex-col px-6 py-8 md:px-12 lg:min-h-0 lg:overflow-y-auto">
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
          <a href="#vip" className="mt-12 inline-flex items-center gap-2 text-muted-foreground underline-offset-4 hover:underline lg:hidden">
            ¿Quieres una web a medida para tu club? <ArrowDown className="size-4" aria-hidden />
          </a>
        </div>
        <footer className="flex gap-6 border-t border-border pt-5 text-sm text-muted-foreground">
          <span>GNZ for clubs · en desarrollo</span>
          <Link href="/status" className="underline-offset-4 hover:underline">
            Estado del servicio
          </Link>
        </footer>
      </section>

      <section
        id="vip"
        aria-labelledby="vip-title"
        className="relative isolate overflow-hidden border-t border-primary/20 bg-[#1a060b] lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:border-t-0 lg:border-l"
      >
        {/* A warm gold light in the corner, so this half feels like the premium side. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_50%_at_85%_0%,rgba(210,187,145,0.18),transparent_70%)]" />
        <div className="flex flex-col justify-center px-6 py-16 md:px-12 lg:min-h-dvh">
          <p className="text-sm font-semibold tracking-[0.25em] text-primary uppercase">GNZ for VIP Clubs</p>
          <h2 id="vip-title" className="mt-6 max-w-2xl text-[clamp(3rem,5.5vw,5.5rem)] leading-[0.9]">
            Diferénciate: tu propia web, <span className="text-primary">100 % a medida.</span>
          </h2>
          <p className="mt-8 max-w-lg text-xl text-muted-foreground">Web y app hechas a medida, con la identidad de tu club de principio a fin.</p>
          <a href="#vip-form" className="mt-12 inline-flex w-fit items-center gap-3 text-primary">
            <span className="flex size-11 items-center justify-center rounded-full border border-primary/50 motion-safe:animate-bounce">
              <ArrowDown className="size-5" aria-hidden />
            </span>
            Desliza para contarnos de tu club
          </a>
        </div>

        <div className="px-6 pb-20 md:px-12">
          <ul className="grid gap-4 border-t border-primary/20 pt-10 sm:grid-cols-3">
            {[
              ["Tu marca, sin la nuestra", "Tu dominio, tus colores y tu logo. Sin «hecho con GNZ»."],
              ["Diseño solo para ti", "Pensado con el club, para tu deporte y tu forma de trabajar."],
              ["Trato directo", "Hablas con las personas que lo construyen, por WhatsApp."],
            ].map(([title, text]) => (
              <li key={title} className="grid gap-2">
                <Check className="size-5 text-primary" aria-hidden />
                <p className="display text-2xl">{title}</p>
                <p className="text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>

          <div id="vip-form" className="mt-16 max-w-2xl scroll-mt-8">
            <h3 className="display text-4xl">Cuéntanos de tu club</h3>
            <p className="mt-3 mb-8 text-muted-foreground">Solo lo necesario para escribirte. Te contestamos nosotros, en persona.</p>
            <VipForm />
          </div>
        </div>
      </section>
    </main>
  );
}

import Link from "next/link";
import { MagmaLogo } from "@/components/brand/magma-logo";
import { Wordmark } from "@/components/brand/wordmark";

/**
 * Public home: one glass bar, the MAGMA mark big over a warm glow, the title almost edge to
 * edge, and the small print in the corners. Plain, friendly words: these
 * are small clubs, not corporations.
 */
export default function Home() {
  return (
    <div className="studio-light flex min-h-dvh flex-col overflow-hidden px-5 pt-3 pb-6 sm:pt-5">
      <header className="flex justify-center">
        <div className="glass-bar flex h-14 max-w-full items-center gap-x-5 rounded-full py-2 pr-2 pl-6 text-[0.95rem] font-medium">
          <Wordmark href={null} animate className="w-[4.5rem]" />
          <nav className="flex items-center gap-x-5 text-[#d6d6da]">
            <Link href="/web-a-medida" className="hidden whitespace-nowrap hover:text-white md:inline">
              Web a medida para tu club
            </Link>
            <Link href="/status" className="hidden whitespace-nowrap hover:text-white sm:inline">
              Estado del servicio
            </Link>
          </nav>
          <Link href="/login" className="display flex h-10 items-center rounded-full bg-foreground px-5 text-base whitespace-nowrap text-background hover:opacity-90">
            Entrar
          </Link>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center pt-10 md:pt-14">
        <BrandMark />
        <h1 className="mt-10 w-full text-center text-[clamp(2.6rem,9.6vw,10.5rem)] leading-[0.86] md:mt-14">Gestión de clubes deportivos</h1>
        <p className="mt-6 max-w-xl text-center text-lg text-muted-foreground">
          Jugadores, entrenamientos, asistencia y cuotas, con la imagen de tu club.{" "}
          <Link href="/alta" className="text-foreground underline underline-offset-4">
            Da de alta tu club y pruébalo gratis
          </Link>
          .
        </p>
      </main>

      <footer className="mt-12 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 text-xs text-muted-foreground">
        <span>Hecho en Lanzarote, para los clubes de Canarias</span>
        <span>by avg</span>
      </footer>
    </div>
  );
}

/** The MAGMA mark (the orange G with its volcano) big, over a warm glow like lava. */
function BrandMark() {
  return (
    <div className="relative flex items-center justify-center">
      <div aria-hidden className="absolute size-[120%] rounded-full bg-[#ff6a1a]/25 blur-[80px]" />
      <MagmaLogo mark animate title="MAGMA" className="relative w-[9rem] md:w-[13rem]" />
    </div>
  );
}

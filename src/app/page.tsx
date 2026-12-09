import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";

/**
 * Public home: one glass bar, a phone with a club's screen centred under a
 * single soft light with its shadow on the floor, the title almost edge to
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
        <SamplePhone />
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
        <span className="text-right">
          Pantalla de ejemplo: Auria Bádminton Club
          <br />
          by avg
        </span>
      </footer>
    </div>
  );
}

/** A phone showing a club's home, lit from above with its shadow on the floor. */
function SamplePhone() {
  const rows: [string, string][] = [
    ["Entrenamiento Sub-15", "18:00"],
    ["Entrenamiento Absoluto", "20:00"],
    ["Cuota de diciembre", "Pagada"],
  ];
  return (
    <div aria-hidden className="site-rise relative">
      <div className="relative z-10 w-[13.5rem] rounded-[2.4rem] bg-[#1c1c1e] p-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_40px_60px_-30px_#000] md:w-[15rem]">
        <div className="overflow-hidden rounded-[2rem] bg-[#0b0b0c] px-4 pt-8 pb-6">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#0f6e5c] font-display text-xl text-white shadow-[0_14px_20px_-12px_#000]">AB</div>
          <p className="display mt-3 text-center text-2xl leading-none">Auria</p>
          <p className="mt-1 text-center text-[0.65rem] text-muted-foreground">Bádminton Club</p>
          <p className="mt-6 text-[0.7rem] text-muted-foreground">Hoy</p>
          <ul className="mt-1">
            {rows.map(([a, b]) => (
              <li key={a} className="flex justify-between gap-3 border-t border-border py-2 text-[0.72rem]">
                <span>{a}</span>
                <span className="text-muted-foreground">{b}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="absolute inset-x-[-15%] -bottom-6 h-10 rounded-[50%] bg-black/80 blur-xl" />
    </div>
  );
}

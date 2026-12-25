import type { Metadata } from "next";
import Link from "next/link";
import { MagmaLogo } from "@/components/brand/magma-logo";
import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { SPORTS, SPORT_TERMS } from "@/core/sports";

// Written with the words people search for. Search engines stay out until launch (see the root layout).
export const metadata: Metadata = {
  title: { absolute: "MAGMA, app de gestión de clubes deportivos en Canarias" },
  description: "Programa para gestionar tu club de fútbol, baloncesto, voleibol, pádel y más: asistencia, convocatorias, cuotas y avisos a las familias.",
};

const FEATURES = [
  ["Jugadores y familias", "La ficha de cada jugador, sus documentos y el contacto de emergencia. Cada familia entra con su cuenta."],
  ["Entrenamientos y asistencia", "Pones el horario una vez y pasas lista desde el móvil, aunque no haya cobertura."],
  ["Partidos y convocatorias", "Convocas, apuntas el partido en directo y guardas las estadísticas de cada jugador."],
  ["Cuotas y recibos", "Los recibos del mes, quién ha pagado, quién falta y la remesa para el banco."],
  ["Avisos y encuestas", "Escribes a todo el club o a un solo equipo, y ves quién lo ha leído."],
  ["Reservas y torneos", "Pistas y campos por horas, y torneos con sus cuadros y su clasificación."],
] as const;

const QUESTIONS = [
  ["¿Sirve para un club pequeño?", "Sí. Está pensada para clubes que salen adelante con gente que echa una mano en su tiempo libre."],
  ["¿Hay que instalar algo?", "No. Se abre en el navegador del móvil o del ordenador, y puedes ponerla en tu pantalla de inicio como una app más."],
  ["¿Qué ven las familias?", "Los entrenamientos, los partidos, los avisos y sus recibos. También avisan desde ahí si su hijo o hija no va."],
  ["¿Quién puede ver los datos de los jugadores?", "Cada persona entra con su cuenta y ve solo lo que le toca. El club decide a quién da acceso."],
] as const;

/**
 * Public home: one glass bar, the MAGMA mark big over a warm glow, the title almost edge to
 * edge. Below the first screen, what the app does, for which sports and the
 * usual questions. Plain, friendly words: these are small clubs, not
 * corporations.
 */
export default function Home() {
  return (
    <div className="studio-light overflow-hidden px-5 pt-3 pb-6 sm:pt-5">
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

      <main>
        <section className="flex flex-col md:min-h-[calc(100dvh-6rem)] items-center pt-10 pb-16 md:pt-14">
          <BrandMark />
          <h1 className="mt-10 w-full text-center text-[clamp(2.6rem,9.6vw,10.5rem)] leading-[0.86] md:mt-14">Gestión de clubes deportivos</h1>
          <p className="mt-6 max-w-xl text-center text-lg text-muted-foreground">
            Jugadores, entrenamientos, asistencia y cuotas, con la imagen de tu club.{" "}
            <Link href="/alta" className="text-foreground underline underline-offset-4">
              Da de alta tu club y pruébalo gratis
            </Link>
            .
          </p>
        </section>

        <section aria-labelledby="que-hace" className="mx-auto max-w-5xl border-t border-border py-16 md:py-24">
          <h2 id="que-hace" className="text-center text-[clamp(2.25rem,6vw,4.5rem)] leading-[0.9]">
            Todo lo de tu club, en un sitio
          </h2>
          <ul className="mt-12 grid gap-x-16 gap-y-10 md:mt-16 md:grid-cols-2">
            {FEATURES.map(([title, text]) => (
              <li key={title}>
                <h3 className="display text-3xl">{title}</h3>
                <p className="mt-2 text-lg text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="deportes" className="mx-auto max-w-5xl border-t border-border py-16 text-center md:py-24">
          <h2 id="deportes" className="text-[clamp(2.25rem,6vw,4.5rem)] leading-[0.9]">
            Adaptada a tu deporte
          </h2>
          <ul className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-3 md:mt-12">
            {SPORTS.map((s) => (
              <li key={s} className="display text-2xl text-muted-foreground md:text-3xl">
                {SPORT_TERMS[s].label}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="preguntas" className="mx-auto max-w-5xl border-t border-border py-16 md:py-24">
          <h2 id="preguntas" className="text-center text-[clamp(2.25rem,6vw,4.5rem)] leading-[0.9]">
            Preguntas y respuestas
          </h2>
          <dl className="mt-12 grid gap-x-16 gap-y-10 md:mt-16 md:grid-cols-2">
            {QUESTIONS.map(([question, answer]) => (
              <div key={question}>
                <dt className="text-xl font-semibold">{question}</dt>
                <dd className="mt-2 text-lg text-muted-foreground">{answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="empezar" className="mx-auto flex max-w-5xl flex-col items-center border-t border-border py-16 text-center md:py-24">
          <h2 id="empezar" className="text-[clamp(2.25rem,6vw,4.5rem)] leading-[0.9]">
            Pruébala con tu club
          </h2>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">Somos de aquí. Si te lías con algo, te ayudamos.</p>
          <Button asChild size="lg" className="mt-8">
            <Link href="/alta">Da de alta tu club</Link>
          </Button>
        </section>
      </main>

      <footer className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 text-xs text-muted-foreground">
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

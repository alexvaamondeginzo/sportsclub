import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";

/** Public home. The commercial site comes later; for now it leads to sign-in. */
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[1400px] flex-col px-6 py-8 md:px-12">
      <Wordmark href={null} animate className="w-[8.5rem]" />
      <div className="flex flex-1 flex-col justify-center py-16">
        <h1 className="max-w-4xl text-[clamp(3.75rem,10vw,8.5rem)]">La gestión de tu club, en un solo sitio.</h1>
        <p className="mt-8 max-w-md text-xl text-muted-foreground">
          Jugadores, entrenamientos, asistencia y cuotas, con la imagen de tu club.
        </p>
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
    </main>
  );
}

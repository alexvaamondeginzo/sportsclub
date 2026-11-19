import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ClubNotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6">
      <h1 className="text-[clamp(3rem,8vw,5.5rem)]">No encontramos esta página</h1>
      <p className="mt-5 text-lg text-muted-foreground">
        El club no existe o tu cuenta no tiene acceso a esta sección. Si crees que es un error, pide una invitación al
        administrador del club.
      </p>
      <div className="mt-10">
        <Button asChild variant="outline">
          <Link href="/clubs">Ir a tus clubes</Link>
        </Button>
      </div>
    </main>
  );
}

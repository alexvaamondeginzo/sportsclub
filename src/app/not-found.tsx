import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6">
      <h1 className="text-[clamp(3rem,8vw,5.5rem)]">No encontramos esta página</h1>
      <p className="mt-5 text-lg text-muted-foreground">Puede que la dirección esté mal escrita o que ya no exista.</p>
      <div className="mt-10">
        <Button asChild variant="outline">
          <Link href="/">Ir al inicio</Link>
        </Button>
      </div>
    </main>
  );
}

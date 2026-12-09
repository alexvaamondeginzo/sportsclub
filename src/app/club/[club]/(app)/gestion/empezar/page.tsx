import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireClubPermission } from "@/core/tenant/context";
import { cn } from "@/lib/utils";
import { setupSteps } from "@/modules/billing/setup";

export const metadata: Metadata = { title: "Primeros pasos" };

export default function StartPage(props: PageProps<"/club/[club]/gestion/empezar">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Start {...props} />
    </Suspense>
  );
}

async function Start({ params, searchParams }: PageProps<"/club/[club]/gestion/empezar">) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireClubPermission(club, "club.manage");
  const steps = await setupSteps(ctx);
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      <PageHeader
        title={sp.bienvenida === "1" ? `¡${ctx.branding.displayName} ya está en MAGMA!` : "Primeros pasos"}
        description={
          done === steps.length
            ? "El club está listo. Ya puedes usar MAGMA en el día a día."
            : `Llevas ${done} de ${steps.length}. Ve en orden: cada paso se marca solo cuando está hecho. No hace falta hacerlo todo hoy.`
        }
      />
      <div className="h-2 w-full max-w-3xl overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="Pasos hechos">
        <div className="h-full bg-primary transition-[width]" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="grid max-w-3xl border-t border-border">
        {steps.map((s, i) => (
          <li key={s.id}>
            <Link
              href={s.href}
              className={cn("grid grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-4 border-b border-border py-5 hover:bg-muted/60", s.id === next?.id && "bg-muted/40")}
            >
              <span
                className={cn(
                  "grid size-10 place-items-center rounded-full text-lg",
                  s.done ? "bg-primary text-primary-foreground" : "ring-1 ring-border text-muted-foreground",
                )}
                aria-hidden
              >
                {s.done ? <Check className="size-5" /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className={cn("display block text-2xl", s.done && "text-muted-foreground")}>
                  {s.title}
                  <span className="sr-only">{s.done ? " (hecho)" : " (pendiente)"}</span>
                </span>
                <span className="text-muted-foreground">{s.detail}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="max-w-3xl text-muted-foreground">
        ¿Prefieres que te lo montemos nosotros? Importamos tus jugadores, preparamos grupos, horarios y cuotas y te enseñamos a usarlo.{" "}
        <Link href="/web-a-medida" className="text-foreground underline underline-offset-4">
          Cuéntanos tu club
        </Link>
        .
      </p>
    </div>
  );
}

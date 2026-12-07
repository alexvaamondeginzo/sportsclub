import { Lock } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";

/** A section still in progress: a closed lock and «Próximamente» for everyone but the platform admins. */
export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <PageHeader title={title} />
      <section className="panel grid justify-items-center gap-5 px-8 py-16 text-center">
        <span className="flex size-20 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Lock aria-hidden className="size-9" strokeWidth={1.5} />
        </span>
        <p className="display text-4xl">Próximamente</p>
        <p className="max-w-md text-lg text-muted-foreground">Estamos preparando esta sección. Muy pronto podrás disfrutarla.</p>
      </section>
    </div>
  );
}

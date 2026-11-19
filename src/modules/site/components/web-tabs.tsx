import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "settings", label: "Ajustes", path: "" },
  { key: "news", label: "Noticias", path: "/noticias" },
  { key: "sponsors", label: "Patrocinadores", path: "/patrocinadores" },
  { key: "requests", label: "Solicitudes", path: "/solicitudes" },
] as const;

export type WebTab = (typeof TABS)[number]["key"];

/** Sub-navigation shared by the «Web del club» pages, plus a link to the public site. */
export function WebTabs({ slug, current, published, newRequests = 0 }: { slug: string; current: WebTab; published: boolean; newRequests?: number }) {
  return (
    <nav aria-label="Web del club" className="flex flex-wrap items-center gap-x-2 gap-y-3 border-b border-border pb-4">
      {TABS.map((t) => (
        <Link
          key={t.key}
          href={`/club/${slug}/gestion/web${t.path}`}
          aria-current={t.key === current ? "page" : undefined}
          className={cn(
            "display rounded-full px-4 py-2 text-lg text-muted-foreground hover:bg-muted hover:text-foreground",
            t.key === current && "bg-foreground text-background hover:bg-foreground hover:text-background",
          )}
        >
          {t.label}
          {t.key === "requests" && newRequests > 0 ? <span className="ml-2 rounded-full bg-emerald-400 px-2 text-sm text-background">{newRequests}</span> : null}
        </Link>
      ))}
      <a href={`/club/${slug}`} target="_blank" rel="noopener" className="ml-auto text-base text-foreground/80 underline-offset-4 hover:underline">
        {published ? "Ver la web publicada ↗" : "Ver la web (sin publicar) ↗"}
      </a>
    </nav>
  );
}

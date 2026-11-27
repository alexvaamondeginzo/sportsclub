import { Landmark } from "lucide-react";
import { cn } from "@/lib/utils";
import { KIND_ONE, RARITY, type Rarity } from "../catalog";

export type StickerView = {
  id: string;
  number: number;
  kind: string;
  title: string;
  subtitle: string | null;
  rarity: Rarity;
  color: string;
  photoUrl: string | null;
  logoUrl: string | null;
  copies: number;
  isNew?: boolean;
};

const initials = (s: string) => {
  const words = s.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words.slice(0, 2).map((w) => w[0]).join("") : (words[0] ?? "").slice(0, 2)).toUpperCase();
};

/** One sticker, drawn from a template: MAGMA frame in the rarity colour, the club colour behind. */
export function StickerCard({ s, className }: { s: StickerView; className?: string }) {
  const r = RARITY[s.rarity];
  const owned = s.copies > 0 || s.isNew !== undefined;
  if (!owned) {
    return (
      <div
        className={cn("grid aspect-[5/7] place-items-center rounded-2xl border-2 border-dashed border-border text-muted-foreground", className)}
        aria-label={`Cromo ${s.number}: aún no lo tienes`}
      >
        <span className="figure text-4xl opacity-60">{s.number}</span>
      </div>
    );
  }
  const image = s.photoUrl ?? s.logoUrl;
  return (
    <figure
      className={cn("sticker relative grid aspect-[5/7] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-2xl p-[3px]", s.rarity === "legendary" && "sticker-shine", className)}
      style={{ background: s.rarity === "legendary" ? `linear-gradient(135deg, #f5c542, #ff6a1a, #f5c542)` : r.color }}
      aria-label={`Cromo ${s.number}: ${s.title}, ${r.label.toLowerCase()}`}
    >
      <div className="col-span-full row-span-full grid grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-[calc(1rem-3px)] bg-[#0b0b0c]">
        <div className="flex items-center justify-between px-2.5 pt-2 text-[0.65rem] font-semibold tracking-wide uppercase">
          <span className="text-white/70">{KIND_ONE[s.kind] ?? s.kind}</span>
          <span className="figure text-sm" style={{ color: r.color }}>
            {s.number}
          </span>
        </div>
        <div className="relative m-2 grid place-items-center overflow-hidden rounded-xl" style={{ background: `linear-gradient(160deg, ${s.color}, #0b0b0c 90%)` }}>
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" className={cn("h-full w-full", s.photoUrl ? "object-cover" : "object-contain p-4")} />
          ) : (
            s.kind === "stadium" ? (
            <Landmark className="size-12 text-white/85" aria-hidden />
          ) : (
            <span className="display text-5xl text-white/90">{initials(s.title)}</span>
          )
          )}
          {s.isNew ? <span className="absolute top-1.5 right-1.5 rounded-full bg-primary px-2 py-0.5 text-[0.6rem] font-bold text-primary-foreground uppercase">Nuevo</span> : null}
        </div>
        <figcaption className="grid gap-0.5 px-2.5 pb-2.5">
          <span className="display truncate text-lg leading-tight text-white">{s.title}</span>
          <span className="flex items-center justify-between gap-2 text-[0.65rem] text-white/60">
            <span className="truncate">{s.subtitle ?? " "}</span>
            <span style={{ color: r.color }}>{r.label}</span>
          </span>
        </figcaption>
      </div>
      {s.copies > 1 ? (
        <span className="absolute -top-1 -right-1 grid size-7 place-items-center rounded-full bg-foreground text-xs font-bold text-background">×{s.copies}</span>
      ) : null}
    </figure>
  );
}

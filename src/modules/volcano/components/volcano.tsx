"use client";

import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { VolcanoIcon } from "./volcano-icon";

// The chat (and the AI SDK) only downloads when someone opens Volcano.
const Panel = dynamic(() => import("./volcano-panel").then((m) => m.VolcanoPanel), {
  ssr: false,
  loading: () => (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground">
      <SheetTitle className="sr-only">Volcano</SheetTitle>
      <SheetDescription className="sr-only">Cargando el asistente</SheetDescription>
      <Loader2 aria-hidden className="size-6 animate-spin text-[#ff6a1a]" />
      Abriendo Volcano…
    </div>
  ),
});

export type VolcanoProps = {
  /** Club slug, or null in the platform console. */
  club: string | null;
  /** Where Volcano is: the club's name or «MAGMA». */
  placeName: string;
  firstName: string | null;
  suggestions: string[];
  /** "bar": compact button for the club bar; "console": for the platform header. */
  variant?: "bar" | "console";
};

/**
 * Volcano: a small button at the top left of the bar that opens the chat
 * from the side. Conversations are saved for 30 days and only their owner
 * sees them.
 */
export function Volcano({ club, placeName, firstName, suggestions, variant = "bar" }: VolcanoProps) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label="Abrir Volcano, el asistente"
        className={cn(
          "group flex shrink-0 items-center gap-1.5 rounded-full border border-[#ff6a1a]/50 text-foreground transition-colors hover:border-[#ff6a1a] hover:bg-[#ff6a1a]/10 focus-visible:outline-2 focus-visible:outline-[#ff6a1a]",
          variant === "bar" ? "h-11 px-2.5 sm:pr-3.5" : "h-10 px-3",
        )}
      >
        <VolcanoIcon size={22} className="text-foreground" />
        <span className={cn("display text-[0.95rem] tracking-[0.06em] uppercase", variant === "bar" && "max-sm:sr-only")}>Volcano</span>
      </SheetTrigger>
      <SheetContent
        side="left"
        showCloseButton={false}
        className="site flex h-dvh w-full flex-col gap-0 border-r border-border bg-[#0b0b0c] p-0 text-foreground sm:max-w-md"
      >
        {open ? <Panel club={club} placeName={placeName} firstName={firstName} suggestions={suggestions} onClose={() => setOpen(false)} /> : null}
      </SheetContent>
    </Sheet>
  );
}

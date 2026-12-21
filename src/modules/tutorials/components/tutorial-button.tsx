"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { CirclePlay } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTutorialId } from "./tutorial-context";

// The viewer only loads when someone opens a tutorial.
const TutorialViewer = dynamic(() => import("./tutorial-viewer").then((m) => m.TutorialViewer), { ssr: false });

/** «Tutorial» chip: opens the step-by-step guide of the section being shown. Renders nothing where there is none. */
export function TutorialButton({ className }: { className?: string }) {
  const id = useTutorialId();
  const [open, setOpen] = useState(false);
  if (!id) return null;
  return (
    <>
      <button type="button" className={cn("chip", className)} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <CirclePlay aria-hidden className="size-[1.1em]" strokeWidth={2.25} />
        Tutorial
      </button>
      {open ? <TutorialViewer id={id} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

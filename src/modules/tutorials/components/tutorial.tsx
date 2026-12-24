"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { markTutorialSeen } from "@/modules/tutorials/actions";
import type { Tutorial } from "@/modules/tutorials/chapters";

// The viewer only loads when the tutorial opens.
const TutorialViewer = dynamic(() => import("./tutorial-viewer").then((m) => m.TutorialViewer), { ssr: false });

/** Opens the tutorial by itself. Rendered only for someone who has not seen it yet. */
export function FirstTimeTutorial({ tutorial }: { tutorial: Tutorial }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <TutorialViewer
      tutorial={tutorial}
      onClose={() => {
        setOpen(false);
        // Without a connection it is not saved, and it opens once more next time.
        markTutorialSeen().catch(() => {});
      }}
    />
  );
}

/** «Ver el tutorial», in «Mi cuenta»: to see it again at any time. */
export function OpenTutorial({ tutorial }: { tutorial: Tutorial }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)} aria-haspopup="dialog">
        Ver el tutorial
      </Button>
      {open ? <TutorialViewer tutorial={tutorial} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

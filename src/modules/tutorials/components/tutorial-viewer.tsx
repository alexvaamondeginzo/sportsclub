"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { Tutorial } from "@/modules/tutorials/routes";

/** The screenshots are of a 390×844 phone screen. */
const RATIO = 844 / 390;

/**
 * A section's tutorial, one step at a time: the screen with the part being
 * explained highlighted and numbered, and what that part is for. Arrows,
 * the keyboard (← →) or a swipe move between steps.
 */
export function TutorialViewer({ id, onClose }: { id: string; onClose: () => void }) {
  const [tutorial, setTutorial] = useState<Tutorial | null>(null);
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    let live = true;
    fetch(`/tutorials/${id}/tutorial.json`)
      .then((r) => (r.ok ? (r.json() as Promise<Tutorial>) : Promise.reject(new Error(String(r.status)))))
      .then((t) => live && setTutorial(t))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [id]);

  const total = tutorial?.steps.length ?? 0;
  const go = useCallback((to: number) => setStep(Math.max(0, Math.min(total - 1, to))), [total]);

  // The next picture is fetched while this step is read.
  useEffect(() => {
    const next = tutorial?.steps[step + 1];
    if (next) new Image().src = `/tutorials/${id}/${next.image}`;
  }, [tutorial, step, id]);

  const current = tutorial?.steps[step];
  const last = step === total - 1;

  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            "fixed inset-0 z-50 flex flex-col bg-background outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0",
            "md:inset-auto md:top-1/2 md:left-1/2 md:grid md:h-[min(90dvh,880px)] md:w-[min(94vw,1000px)] md:-translate-x-1/2 md:-translate-y-1/2",
            "md:grid-cols-[minmax(0,1fr)_26rem] md:grid-rows-[auto_minmax(0,1fr)_auto] md:overflow-hidden md:rounded-2xl md:border md:border-border md:shadow-2xl",
          )}
          // Focus the window itself, not the close button, so no focus ring shows on opening.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement | null)?.focus();
          }}
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(step + 1);
            if (e.key === "ArrowLeft") go(step - 1);
          }}
        >
          {/* Section, close and progress. */}
          <header className="grid gap-4 px-5 pt-4 pb-3 md:col-start-2 md:row-start-1 md:px-8 md:pt-8">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-muted-foreground">
                  Tutorial{tutorial ? ` · ${tutorial.profile}` : ""}
                </p>
                <DialogPrimitive.Title className="display mt-1 truncate text-[clamp(1.75rem,6vw,2.5rem)] leading-none">
                  {tutorial?.section ?? "Tutorial"}
                </DialogPrimitive.Title>
              </div>
              <DialogPrimitive.Close
                className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                aria-label="Cerrar el tutorial"
              >
                <X className="size-5" />
              </DialogPrimitive.Close>
            </div>
            {total > 0 ? (
              <div className="flex gap-1" aria-hidden>
                {tutorial!.steps.map((_, i) => (
                  <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors duration-300", i <= step ? "bg-primary" : "bg-foreground/15")} />
                ))}
              </div>
            ) : null}
          </header>

          {/* The screen. */}
          <div className="relative min-h-0 flex-1 bg-[#050506] md:col-start-1 md:row-span-3 md:row-start-1 md:flex md:items-center md:justify-center md:p-8">
            {current ? (
              <Screen id={id} step={current} number={step + 1} onSwipe={(d) => go(step + d)} />
            ) : (
              <div className="grid h-full place-items-center text-muted-foreground">
                {failed ? <p className="px-8 text-center">No se ha podido cargar el tutorial. Comprueba la conexión y vuelve a abrirlo.</p> : <Spinner />}
              </div>
            )}
          </div>

          {/* What this part is for. */}
          <div className="px-5 pt-5 md:col-start-2 md:row-start-2 md:overflow-y-auto md:px-8 md:pt-4" aria-live="polite">
            {current ? (
              <>
                <p className="flex items-center gap-3 text-sm font-semibold text-muted-foreground">
                  <span className="grid size-7 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{step + 1}</span>
                  {current.title}
                </p>
                <DialogPrimitive.Description className="mt-3 text-lg leading-snug text-foreground md:text-xl">{current.text}</DialogPrimitive.Description>
              </>
            ) : (
              <DialogPrimitive.Description className="sr-only">Guía paso a paso de este apartado.</DialogPrimitive.Description>
            )}
          </div>

          <nav className="flex items-center gap-3 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:col-start-2 md:row-start-3 md:px-8 md:pb-8" aria-label="Pasos del tutorial">
            <Button variant="outline" size="icon" onClick={() => go(step - 1)} disabled={!current || step === 0} aria-label="Paso anterior">
              <ChevronLeft className="size-5" />
            </Button>
            <span className="text-sm text-muted-foreground tabular-nums">{total ? `${step + 1} de ${total}` : ""}</span>
            {last ? (
              <Button className="ml-auto" onClick={onClose}>
                Terminar
              </Button>
            ) : (
              <Button className="ml-auto" onClick={() => go(step + 1)} disabled={!current}>
                Siguiente
                <ChevronRight className="size-5" />
              </Button>
            )}
          </nav>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/**
 * The screenshot inside a window. When the window is shorter than the
 * picture (phones), the picture slides so the highlighted part is in the
 * middle; on a large screen the whole picture fits.
 */
function Screen({ id, step, number, onSwipe }: { id: string; step: Tutorial["steps"][number]; number: number; onSwipe: (d: 1 | -1) => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const startX = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const imgH = size.w * RATIO;
  const box = step.box;
  const centre = box ? (box[1] + box[3] / 2) * imgH : 0;
  const offset = imgH > size.h ? Math.max(0, Math.min(imgH - size.h, centre - size.h / 2)) : 0;

  return (
    <div
      ref={frame}
      className="relative mx-auto h-full w-full touch-pan-y overflow-hidden md:aspect-[390/844] md:h-full md:w-auto md:max-w-full md:rounded-[2rem] md:ring-1 md:ring-white/10"
      onPointerDown={(e) => (startX.current = e.clientX)}
      onPointerUp={(e) => {
        if (startX.current === null) return;
        const dx = e.clientX - startX.current;
        startX.current = null;
        if (Math.abs(dx) > 50) onSwipe(dx < 0 ? 1 : -1);
      }}
    >
      <div className="absolute inset-x-0 top-0 transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ height: imgH, transform: `translateY(${-offset}px)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static screenshots served as they are */}
        <img key={step.image} src={`/tutorials/${id}/${step.image}`} alt="" className="absolute inset-0 size-full animate-in fade-in-0 duration-300 select-none" draggable={false} />
        {box ? (
          <>
            <div
              aria-hidden
              className="absolute rounded-[10px] shadow-[0_0_0_9999px_rgb(0_0_0/0.55)] ring-[3px] ring-primary transition-all duration-500 ease-out motion-reduce:transition-none"
              style={{ left: `${box[0] * 100}%`, top: `${box[1] * 100}%`, width: `${box[2] * 100}%`, height: `${box[3] * 100}%` }}
            />
            <span
              aria-hidden
              className="absolute grid size-7 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground shadow-md transition-all duration-500 ease-out motion-reduce:transition-none"
              style={{ left: `max(0.25rem, calc(${box[0] * 100}% - 0.875rem))`, top: `max(0.25rem, calc(${box[1] * 100}% - 0.875rem))` }}
            >
              {number}
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
}

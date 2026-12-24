"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Tutorial } from "@/modules/tutorials/chapters";
import { Practice } from "./practice";

const storageKey = (t: Tutorial) => `magma-tutorial-${t.profile}`;

/** The topics already finished on this device, to carry on where they left it. */
function readFinished(t: Tutorial): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(storageKey(t)) ?? "[]");
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * The app's tutorial: a list of short topics and, in each, one or two things
 * to try. Any topic can be opened in any order, and every step can be
 * skipped; finishing one goes on to the next that is left.
 */
export function TutorialViewer({ tutorial, onClose }: { tutorial: Tutorial; onClose: () => void }) {
  const { chapters, words } = tutorial;
  const [finished, setFinished] = useState<string[]>(() => readFinished(tutorial));
  const [at, setAt] = useState<{ chapter: number; scene: number } | null>(null);
  const [done, setDone] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const all = chapters.every((c) => finished.includes(c.id));

  // Each step starts from its top. (In braces: the newest browsers return a promise from scrollTo.)
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [at]);

  const goTo = (next: typeof at) => {
    setAt(next);
    setDone(false);
  };
  const nextLeft = (list: string[], from = -1) => {
    const order = chapters.map((_, i) => (from + 1 + i) % chapters.length);
    const i = order.find((k) => !list.includes(chapters[k].id));
    return i === undefined ? null : { chapter: i, scene: 0 };
  };
  const forward = () => {
    if (!at) return;
    const chapter = chapters[at.chapter];
    if (at.scene + 1 < chapter.scenes.length) return goTo({ ...at, scene: at.scene + 1 });
    const list = finished.includes(chapter.id) ? finished : [...finished, chapter.id];
    setFinished(list);
    try {
      localStorage.setItem(storageKey(tutorial), JSON.stringify(list));
    } catch {
      // Private browsing: the ticks last while this is open.
    }
    goTo(nextLeft(list, at.chapter));
  };

  const chapter = at ? chapters[at.chapter] : null;
  const scene = at && chapter ? chapter.scenes[at.scene] : null;

  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            "fixed inset-0 z-50 flex flex-col bg-background text-foreground outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0",
            "md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(92dvh,820px)] md:w-[min(94vw,34rem)] md:-translate-x-1/2 md:-translate-y-1/2 md:overflow-hidden md:rounded-2xl md:border md:border-border md:shadow-2xl",
          )}
          // Focus the window itself, not the first button, so no focus ring shows on opening.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement | null)?.focus();
          }}
          tabIndex={-1}
        >
          <header className="grid gap-4 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4 md:px-8 md:pt-6">
            <div className="flex min-h-10 items-center justify-between gap-4">
              {chapter ? (
                <button type="button" className="chip min-w-0" onClick={() => goTo(null)}>
                  <span aria-hidden className="-ml-0.5 text-[1.35em] leading-none">‹</span>
                  Temas
                </button>
              ) : (
                <span className="text-muted-foreground">Tutorial</span>
              )}
              {chapter ? <p className="min-w-0 flex-1 truncate text-right text-muted-foreground">{chapter.title}</p> : null}
              <DialogPrimitive.Close
                className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                aria-label="Cerrar el tutorial"
              >
                <X className="size-5" />
              </DialogPrimitive.Close>
            </div>
            <div className="flex gap-1" role="img" aria-label={`${finished.length} de ${chapters.length} temas hechos`}>
              {chapters.map((c, i) => (
                <span key={c.id} className={cn("h-1 flex-1 transition-colors duration-300", finished.includes(c.id) ? "bg-primary" : i === at?.chapter ? "bg-foreground/50" : "bg-foreground/15")} />
              ))}
            </div>
          </header>

          <div ref={body} className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 md:px-8">
            {scene && at ? (
              <div key={`${at.chapter}-${at.scene}`} className="grid animate-in gap-6 duration-300 fade-in-0 slide-in-from-right-4 motion-reduce:animate-none">
                <div className="grid gap-3">
                  <DialogPrimitive.Title className="display text-4xl leading-none">{scene.title}</DialogPrimitive.Title>
                  <DialogPrimitive.Description className="text-lg leading-snug text-muted-foreground">{scene.text}</DialogPrimitive.Description>
                  <p className="text-lg leading-snug font-semibold">
                    <span className="text-primary">Pruébalo: </span>
                    {scene.goal}
                  </p>
                </div>
                <Practice data={scene.practice} words={words} onDone={() => setDone(true)} />
              </div>
            ) : (
              <div className="grid gap-8">
                <div className="grid gap-3">
                  <DialogPrimitive.Title className="display text-[clamp(2.75rem,12vw,3.75rem)] leading-[0.9]">{all ? "Todo listo" : "Aprende la app probándola"}</DialogPrimitive.Title>
                  <DialogPrimitive.Description className="text-lg leading-snug text-muted-foreground">
                    {all ? "Puedes repetir cualquier tema cuando quieras. El tutorial está en «Mi cuenta»." : "Toca y prueba sin miedo: los datos son inventados y no cambias nada de tu club."}
                  </DialogPrimitive.Description>
                </div>
                <ol className="border-t border-border">
                  {chapters.map((c, i) => (
                    <li key={c.id} className="border-b border-border">
                      <button type="button" className="flex min-h-14 w-full items-center justify-between gap-4 text-left hover:text-primary" onClick={() => goTo({ chapter: i, scene: 0 })}>
                        <span className="display text-2xl">{c.title}</span>
                        {finished.includes(c.id) ? <Check aria-label="Hecho" className="size-5 shrink-0 text-primary" strokeWidth={3} /> : null}
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          <footer className="grid gap-4 border-t border-border px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-8 md:pb-6">
            {scene ? (
              <>
                <p role="status" className={cn("flex gap-3 leading-snug", !done && "sr-only")}>
                  {done ? (
                    <>
                      <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={3} />
                      {scene.done}
                    </>
                  ) : null}
                </p>
                <Button type="button" variant={done ? "default" : "ghost"} onClick={forward}>
                  {done ? "Siguiente" : "Saltar"}
                </Button>
              </>
            ) : all ? (
              <Button type="button" onClick={onClose}>
                Entrar en la app
              </Button>
            ) : (
              <div className="grid grid-cols-[auto_1fr] gap-2">
                <Button type="button" variant="ghost" onClick={onClose}>
                  Ahora no
                </Button>
                <Button type="button" onClick={() => goTo(nextLeft(finished))}>
                  {finished.length ? "Seguir" : "Empezar"}
                </Button>
              </div>
            )}
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

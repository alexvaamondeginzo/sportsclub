"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, CornerDownLeft, Search, User, Users, Zap } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { searchClub, type SearchHit } from "@/modules/search/actions";
import type { HeaderMember } from "./club-header";

type Option = { id: string; label: string; detail?: string; href: string; group: "actions" | "go" | "found"; kind?: SearchHit["kind"] };

/** Lower case, no accents: "Lucía" matches "lucia". */
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const GROUP_LABELS: Record<Option["group"], string> = { actions: "Acciones", go: "Ir a", found: "Jugadores y grupos" };

/**
 * Quick search for staff: Ctrl+K (⌘K on Mac) or the «Buscar» button.
 * Type a name to jump to a player or group, or what you want to do
 * («recibo», «aviso», «invitar»). Arrows to move, Enter to go.
 */
export function CommandPalette({ slug, member, dark }: { slug: string; member: HeaderMember; dark: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(0);
  const mac = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const canQuery = open && !!member.canSearch && query.trim().length >= 2;

  // Players and groups from the server, a moment after typing stops.
  useEffect(() => {
    if (!canQuery) return;
    let stale = false;
    const t = setTimeout(async () => {
      let hits: SearchHit[] = [];
      try {
        hits = await searchClub(slug, query.trim());
      } catch {
        hits = [];
      }
      if (stale) return;
      setFound(hits);
      setSearching(false);
      setActive(0);
    }, 200);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [canQuery, query, slug]);

  const options = useMemo<Option[]>(() => {
    const q = fold(query.trim());
    const match = (...texts: (string | undefined)[]) => !q || q.split(/\s+/).every((w) => texts.some((t) => t && fold(t).includes(w)));
    const actions = (member.actions ?? [])
      .filter((a) => match(a.label, a.keywords))
      .slice(0, q ? 6 : 5)
      .map((a, i) => ({ id: `a${i}`, label: a.label, href: a.href, group: "actions" as const }));
    const go = member.items
      .filter((i) => match(i.label, i.area === "admin" ? "gestión" : "mi zona"))
      .map((i) => ({ id: `g-${i.id}`, label: i.label, detail: i.area === "admin" ? "Gestión" : "Mi zona", href: i.href, group: "go" as const }));
    const hits = (canQuery ? found : []).map((h, i) => ({ id: `f${i}`, label: h.label, detail: h.detail, href: h.href, group: "found" as const, kind: h.kind }));
    // With a name typed, people first; otherwise, what you can do.
    return q ? [...hits, ...actions, ...go] : [...actions, ...go];
  }, [query, found, canQuery, member.actions, member.items]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = (o: Option | undefined) => {
    if (!o) return;
    setOpen(false);
    setQuery("");
    setSearching(false);
    router.push(o.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(options[active]);
    }
  };

  const optionId = (i: number) => `${listId}-o${i}`;
  let lastGroup: Option["group"] | null = null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-[0.95rem] lg:px-4",
          dark ? "border-white/35 hover:bg-white/10" : "border-[#cfcfca] hover:bg-[#f4f4f2]",
        )}
        aria-keyshortcuts="Control+K Meta+K"
      >
        <Search className="size-4" aria-hidden />
        <span className="max-lg:sr-only">Buscar</span>
        <kbd className={cn("hidden rounded border px-1.5 text-xs lg:inline", dark ? "border-white/30" : "border-[#d8d8d4] text-[#5c5c5c]")}>
          {mac ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>

      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) {
            setQuery("");
            setSearching(false);
          }
        }}
      >
        <DialogContent showCloseButton={false} className="top-[12vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">Buscar en el club</DialogTitle>
          <DialogDescription className="sr-only">Escribe un nombre o lo que quieres hacer. Flechas para moverte, Intro para ir.</DialogDescription>
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
                setSearching(!!member.canSearch && e.target.value.trim().length >= 2);
              }}
              onKeyDown={onKeyDown}
              placeholder={member.canSearch ? "Busca un jugador, un grupo o una acción…" : "¿Qué quieres hacer?"}
              className="h-14 w-full bg-transparent text-lg outline-none placeholder:text-muted-foreground"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={options[active] ? optionId(active) : undefined}
              aria-autocomplete="list"
              aria-label="Buscar"
            />
          </div>
          <ul ref={listRef} id={listId} role="listbox" aria-label="Resultados" className="max-h-[min(60vh,28rem)] overflow-y-auto p-2">
            {options.map((o, i) => {
              const header = o.group !== lastGroup ? GROUP_LABELS[o.group] : null;
              lastGroup = o.group;
              const Icon = o.group === "actions" ? Zap : o.kind === "group" ? Users : o.kind === "player" ? User : ArrowRight;
              return (
                <li key={o.id} role="presentation">
                  {header ? <p className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase" aria-hidden>{header}</p> : null}
                  <div
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === active}
                    data-index={i}
                    onMouseMove={() => setActive(i)}
                    onClick={() => go(o)}
                    className={cn("flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5", i === active && "bg-muted")}
                  >
                    <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{o.label}</span>
                    {o.detail ? <span className="shrink-0 text-sm text-muted-foreground">{o.detail}</span> : null}
                    {i === active ? <CornerDownLeft className="size-4 shrink-0 text-muted-foreground" aria-hidden /> : null}
                  </div>
                </li>
              );
            })}
            {options.length === 0 ? (
              <li role="presentation" className="px-3 py-8 text-center text-muted-foreground">
                {searching ? "Buscando…" : `Nada con «${query.trim()}».`}
              </li>
            ) : null}
          </ul>
          <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground" aria-live="polite">
            {searching ? "Buscando…" : "↑ ↓ para moverte · Intro para ir · Esc para cerrar"}
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

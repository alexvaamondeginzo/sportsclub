"use client";

import { useActionState, useRef, useState } from "react";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { saveBoard } from "../actions";
import type { Arrow, BoardData, Piece, Surface } from "../board";

const W = 160;
const H = 100;
type Tool = "move" | "arrow" | "erase";
const TOOLS: { key: Tool; label: string }[] = [
  { key: "move", label: "Mover" },
  { key: "arrow", label: "Flecha" },
  { key: "erase", label: "Borrar" },
];

const sx = (x: number) => (x * W) / 100;
const sy = (y: number) => (y * H) / 100;
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v * 10) / 10));

function SurfaceLines({ surface }: { surface: Surface }) {
  const line = { fill: "none", stroke: "currentColor", strokeWidth: 0.6, opacity: 0.55 } as const;
  return (
    <g aria-hidden>
      <rect x={2} y={2} width={W - 4} height={H - 4} rx={surface === "plain" ? 6 : 1} {...line} />
      {surface === "field" ? (
        <>
          <line x1={W / 2} y1={2} x2={W / 2} y2={H - 2} {...line} />
          <circle cx={W / 2} cy={H / 2} r={12} {...line} />
          <rect x={2} y={28} width={22} height={44} {...line} />
          <rect x={W - 24} y={28} width={22} height={44} {...line} />
          <rect x={2} y={40} width={8} height={20} {...line} />
          <rect x={W - 10} y={40} width={8} height={20} {...line} />
        </>
      ) : null}
      {surface === "court" ? (
        <>
          <line x1={W / 2} y1={2} x2={W / 2} y2={H - 2} {...line} />
          <circle cx={W / 2} cy={H / 2} r={9} {...line} />
          <rect x={2} y={36} width={30} height={28} {...line} />
          <rect x={W - 32} y={36} width={30} height={28} {...line} />
          <path d={`M 2 12 L 14 12 A 40 40 0 0 1 14 88 L 2 88`} {...line} />
          <path d={`M ${W - 2} 12 L ${W - 14} 12 A 40 40 0 0 0 ${W - 14} 88 L ${W - 2} 88`} {...line} />
        </>
      ) : null}
      {surface === "net" ? (
        <>
          <line x1={W / 2} y1={2} x2={W / 2} y2={H - 2} stroke="currentColor" strokeWidth={1.4} strokeDasharray="2 1.5" />
          <line x1={W / 2 - 30} y1={2} x2={W / 2 - 30} y2={H - 2} {...line} />
          <line x1={W / 2 + 30} y1={2} x2={W / 2 + 30} y2={H - 2} {...line} />
          <line x1={2} y1={H / 2} x2={W - 2} y2={H / 2} {...line} />
        </>
      ) : null}
      {surface === "plain" ? <circle cx={W / 2} cy={H / 2} r={42} {...line} /> : null}
    </g>
  );
}

export function TacticBoard({
  slug,
  boardId,
  name,
  initial,
  surface,
  starting,
}: {
  slug: string;
  boardId?: string;
  name: string;
  initial: BoardData;
  surface: Surface;
  /** The line-up «Empezar de cero» puts back. */
  starting: Piece[];
}) {
  const [state, action] = useActionState(saveBoard, null);
  const [pieces, setPieces] = useState<Piece[]>(initial.pieces);
  const [arrows, setArrows] = useState<Arrow[]>(initial.arrows);
  const [tool, setTool] = useState<Tool>("move");
  const [dashed, setDashed] = useState(false);
  const [drag, setDrag] = useState<string | null>(null);
  const [draft, setDraft] = useState<Arrow | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const point = (e: React.PointerEvent) => {
    const el = svg.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    return { x: clamp(((e.clientX - r.left) / r.width) * 100), y: clamp(((e.clientY - r.top) / r.height) * 100) };
  };
  const nextId = (prefix: string) => {
    for (let i = 1; i < 100; i++) if (!pieces.some((p) => p.id === `${prefix}${i}`)) return `${prefix}${i}`;
    return `${prefix}${Date.now() % 1000}`;
  };
  const add = (team: Piece["team"]) => {
    if (pieces.length >= 40) return;
    const prefix = team === "us" ? "u" : team === "them" ? "t" : "b";
    const count = pieces.filter((p) => p.team === team).length;
    setPieces([...pieces, { id: nextId(prefix), team, label: team === "ball" ? "" : String(count + 1), x: team === "us" ? 25 : team === "them" ? 75 : 50, y: 50 }]);
  };

  const onDown = (e: React.PointerEvent) => {
    if (tool !== "arrow" || arrows.length >= 40) return;
    const p = point(e);
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDraft({ x1: p.x, y1: p.y, x2: p.x, y2: p.y, dashed });
  };
  const onMove = (e: React.PointerEvent) => {
    const p = point(e);
    if (drag) setPieces((list) => list.map((x) => (x.id === drag ? { ...x, x: p.x, y: p.y } : x)));
    if (draft) setDraft({ ...draft, x2: p.x, y2: p.y });
  };
  const onUp = () => {
    if (draft && Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) > 3) setArrows([...arrows, draft]);
    setDraft(null);
    setDrag(null);
  };
  const keyMove = (id: string, e: React.KeyboardEvent) => {
    const d = { ArrowUp: [0, -2], ArrowDown: [0, 2], ArrowLeft: [-2, 0], ArrowRight: [2, 0] }[e.key];
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      setPieces(pieces.filter((p) => p.id !== id));
      return;
    }
    if (!d) return;
    e.preventDefault();
    setPieces(pieces.map((p) => (p.id === id ? { ...p, x: clamp(p.x + d[0]), y: clamp(p.y + d[1]) } : p)));
  };

  const arrowEl = (a: Arrow, i: number | null) => (
    <line
      key={i ?? "draft"}
      x1={sx(a.x1)}
      y1={sy(a.y1)}
      x2={sx(a.x2)}
      y2={sy(a.y2)}
      stroke="currentColor"
      strokeWidth={0.9}
      strokeDasharray={a.dashed ? "2.5 1.5" : undefined}
      markerEnd="url(#arrowhead)"
      className={cn(tool === "erase" && i !== null && "cursor-pointer hover:opacity-50")}
      onClick={() => tool === "erase" && i !== null && setArrows(arrows.filter((_, n) => n !== i))}
    />
  );

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Herramientas de la pizarra">
        {TOOLS.map((t) => (
          <Button key={t.key} type="button" size="sm" variant={tool === t.key ? "default" : "outline"} aria-pressed={tool === t.key} onClick={() => setTool(t.key)}>
            {t.label}
          </Button>
        ))}
        {tool === "arrow" ? (
          <label className="ml-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={dashed} onChange={(e) => setDashed(e.target.checked)} className="size-4 accent-primary" />
            Discontinua (pase)
          </label>
        ) : null}
        <span className="mx-2 h-6 w-px bg-border" aria-hidden />
        <Button type="button" size="sm" variant="outline" onClick={() => add("us")}>
          + Nuestro
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => add("them")}>
          + Rival
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => add("ball")}>
          + Balón
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setArrows([])}>
          Quitar flechas
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            setPieces(starting);
            setArrows([]);
          }}
        >
          Empezar de cero
        </Button>
      </div>

      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className={cn("w-full touch-none rounded-2xl bg-muted text-foreground select-none", tool === "arrow" && "cursor-crosshair")}
        role="img"
        aria-label={`Pizarra: ${pieces.filter((p) => p.team === "us").length} jugadores nuestros, ${pieces.filter((p) => p.team === "them").length} rivales y ${arrows.length} flechas`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={onUp}
      >
        <defs>
          <marker id="arrowhead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
          </marker>
        </defs>
        <SurfaceLines surface={surface} />
        {arrows.map((a, i) => arrowEl(a, i))}
        {draft ? arrowEl(draft, null) : null}
        {pieces.map((p) => (
          <g
            key={p.id}
            transform={`translate(${sx(p.x)} ${sy(p.y)})`}
            tabIndex={0}
            role="button"
            aria-label={`${p.team === "us" ? "Jugador" : p.team === "them" ? "Rival" : "Balón"} ${p.label}. Flechas para mover, Supr para quitar.`}
            className={cn("outline-none focus-visible:[&>circle]:stroke-[1.4]", tool === "move" ? "cursor-grab" : tool === "erase" ? "cursor-pointer" : "")}
            onKeyDown={(e) => keyMove(p.id, e)}
            onPointerDown={(e) => {
              if (tool === "arrow") return;
              e.stopPropagation();
              if (tool === "erase") {
                setPieces(pieces.filter((x) => x.id !== p.id));
                return;
              }
              (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
              setDrag(p.id);
            }}
          >
            {p.team === "ball" ? (
              <circle r={2.2} className="fill-background stroke-foreground" strokeWidth={0.7} />
            ) : (
              <>
                <circle r={4.2} className={p.team === "us" ? "fill-primary stroke-primary" : "fill-background stroke-foreground"} strokeWidth={0.8} />
                <text textAnchor="middle" dy="1.6" fontSize="4.4" fontWeight={700} className={p.team === "us" ? "fill-primary-foreground" : "fill-foreground"}>
                  {p.label}
                </text>
              </>
            )}
          </g>
        ))}
      </svg>

      <form action={action} className="flex flex-wrap items-end gap-4" noValidate>
        <input type="hidden" name="slug" value={slug} />
        {boardId ? <input type="hidden" name="boardId" value={boardId} /> : null}
        <input type="hidden" name="data" value={JSON.stringify({ pieces, arrows })} />
        <TextField name="name" label="Nombre de la jugada" defaultValue={name} maxLength={60} required state={state} className="min-w-64" />
        <SubmitButton pendingLabel="Guardando…">Guardar jugada</SubmitButton>
        <div className="basis-full">
          <FormMessage state={state} />
        </div>
      </form>
    </div>
  );
}

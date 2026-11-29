import { z } from "zod";
import type { SportFamily } from "@/core/sports";

const coord = z.number().min(0).max(100);
export const pieceSchema = z.object({
  id: z.string().regex(/^[a-z0-9]{1,12}$/),
  team: z.enum(["us", "them", "ball"]),
  label: z.string().max(3),
  x: coord,
  y: coord,
});
export const arrowSchema = z.object({ x1: coord, y1: coord, x2: coord, y2: coord, dashed: z.boolean().optional() });
export const boardDataSchema = z.object({
  pieces: z.array(pieceSchema).max(40),
  arrows: z.array(arrowSchema).max(40),
});
export type BoardData = z.infer<typeof boardDataSchema>;
export type Piece = z.infer<typeof pieceSchema>;
export type Arrow = z.infer<typeof arrowSchema>;

export const EMPTY_BOARD: BoardData = { pieces: [], arrows: [] };

/** Which surface is drawn: a field with areas, a court with keys, a net, or a plain mat. */
export type Surface = "field" | "court" | "net" | "plain";
export function surfaceFor(sport: string | null, family: SportFamily): Surface {
  if (sport === "baloncesto") return "court";
  if (sport === "voleibol" || family === "racket") return "net";
  if (family === "team" && sport !== "lucha_canaria") return "field";
  return "plain";
}

/** A starting line-up to begin from: n players per side, spread across the surface. */
export function startingPieces(n: number): Piece[] {
  const row = (team: "us" | "them", x: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `${team === "us" ? "u" : "t"}${i + 1}`, team, label: String(i + 1), x, y: Math.round(((i + 1) * 100) / (n + 1)) }));
  return [...row("us", 30), ...row("them", 70), { id: "b1", team: "ball", label: "", x: 50, y: 50 }];
}

export function playersPerSide(sport: string | null): number {
  switch (sport) {
    case "futbol":
      return 7;
    case "futbol_sala":
    case "baloncesto":
      return 5;
    case "voleibol":
      return 6;
    case "rugby":
      return 7;
    default:
      return 4;
  }
}

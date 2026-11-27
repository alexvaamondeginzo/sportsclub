/** The five weekly packs (same order as private.sticker_tier). */
export const TIERS = [
  { tier: 1, name: "Sobre Magma", share: "el 5 % mejor de la jornada", count: 6, color: "#ff6a1a" },
  { tier: 2, name: "Sobre Lava", share: "el 15 % siguiente", count: 5, color: "#e5534b" },
  { tier: 3, name: "Sobre Roca", share: "el 60 % central", count: 5, color: "#a1a1a6" },
  { tier: 4, name: "Sobre Ceniza", share: "el 15 % siguiente", count: 4, color: "#6e6e73" },
  { tier: 5, name: "Sobre Arena", share: "el 5 % final", count: 3, color: "#c9a66b" },
] as const;
export const tierInfo = (t: number) => TIERS.find((x) => x.tier === t) ?? TIERS[2];

export type Rarity = "common" | "rare" | "epic" | "legendary";
export const RARITY: Record<Rarity, { label: string; color: string }> = {
  common: { label: "Común", color: "#a1a1a6" },
  rare: { label: "Rara", color: "#ff6a1a" },
  epic: { label: "Épica", color: "#b07cff" },
  legendary: { label: "Legendaria", color: "#f5c542" },
};

export const KIND_ONE: Record<string, string> = { club: "Club", stadium: "Estadio", player: "Jugador", special: "Especial" };
export const KIND_LABELS: Record<string, string> = { club: "Clubes", stadium: "Estadios", player: "Jugadores", special: "Especiales" };

/** Monday 00:00 (Canary time) of the last closed jornada, as YYYY-MM-DD: the week the current pack belongs to. */
export function packWeekStart(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Atlantic/Canary", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(now);
  const p = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
  const day = new Date(`${p("year")}-${p("month")}-${p("day")}T12:00:00Z`);
  const dow = (day.getUTCDay() + 6) % 7; // Monday = 0
  day.setUTCDate(day.getUTCDate() - dow - 7);
  return day.toISOString().slice(0, 10);
}

export const PLAYER_PHOTOS_BUCKET = "player-photos";
export const playerPhotoPath = (clubId: string, playerId: string) => `${clubId}/${playerId}.webp`;

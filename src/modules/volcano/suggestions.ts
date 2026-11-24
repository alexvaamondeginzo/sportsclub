/**
 * Questions Volcano offers to start with, different for each profile,
 * sport and the club's sections. Pure (unit-tested).
 */

export type SuggestionInput = {
  roles: readonly string[];
  modules: ReadonlySet<string>;
  family: "team" | "racket" | "individual";
  place: string; // «campo», «pista», «piscina»…
  canSeeTreasury: boolean;
};

export function volcanoSuggestions(i: SuggestionInput): string[] {
  const admin = i.roles.includes("admin");
  const coach = i.roles.includes("coach");
  const out: string[] = [];
  const add = (cond: boolean, q: string) => {
    if (cond && !out.includes(q)) out.push(q);
  };
  const games = i.modules.has("competitions") && i.family === "team";
  const meets = i.modules.has("competitions") && i.family === "individual";

  if (admin) {
    add(i.canSeeTreasury, "¿Cómo vamos de cobros este mes? ¿Quién tiene recibos atrasados?");
    add(i.modules.has("training"), "¿Qué entrenamientos hay hoy y quién ha dicho que no viene?");
    add(games, "¿Cómo va la temporada? Victorias, empates y derrotas");
    add(true, "Ideas para conseguir patrocinadores para el club");
    add(true, "¿Qué seguro y licencias necesitan los jugadores federados?");
  }
  if (coach) {
    add(i.modules.has("training"), "¿Quién falta más a mis entrenamientos este mes?");
    add(games, "¿Cuándo es nuestro próximo partido y a qué hora quedamos?");
    add(meets, "¿Cuál es la próxima competición y quién tiene mejor marca?");
    add(true, "Dame un entrenamiento de 75 minutos para mi grupo");
  }
  if (!admin && !coach) {
    add(games, `¿Dónde es el próximo partido? Dime cómo llegar al ${i.place} y si lloverá`);
    add(meets, "¿Cuándo es la próxima competición y cuáles son mis mejores marcas?");
    add(i.modules.has("tournaments") && i.family === "racket", "¿Hay algún torneo abierto para apuntarse?");
    add(i.modules.has("training"), "¿Cuándo es el próximo entrenamiento?");
    add(i.modules.has("treasury"), "¿Tengo alguna cuota pendiente? ¿Cómo la pago?");
    add(i.modules.has("bookings"), "¿Hay pista libre mañana por la tarde?");
    add(true, "¿Qué es bueno comer antes de un partido?");
  }
  add(i.modules.has("comms"), "¿Tengo avisos sin leer?");
  return out.slice(0, 4);
}

export const PLATFORM_SUGGESTIONS = [
  "¿Cuántos clubes hay y en qué estado están?",
  "¿Qué clubes tienen invitaciones de administrador pendientes?",
  "Checklist para poner en marcha un club nuevo en MAGMA",
  "¿Qué obligaciones de protección de datos tiene un club con menores?",
];

import type { ModuleKey, Role } from "@/core/auth/roles";
import type { SportFamily } from "@/core/sports";

/**
 * The one tutorial of the app: a short tour of what matters most, shown the
 * first time someone reaches their club and, after that, from «Mi cuenta».
 * It changes with the profile (the club's board, a coach, or a player and
 * their family) and leaves out the sections the club has switched off.
 * The pictures are the ones in public/tutorials/ (see docs/DEMO.md).
 */
export type TutorialStep = {
  /** Picture path under /tutorials/. */
  image: string;
  title: string;
  text: string;
  /** The part of the screen the text is about, as fractions of the picture (x, y, width, height). */
  box: [number, number, number, number];
};

type Step = TutorialStep & {
  /** Only when the club has this module on. */
  module?: ModuleKey;
  /** Only in sports played by teams (matches with a call-up). */
  teamOnly?: boolean;
};

const DIRECTIVA: Step[] = [
  {
    image: "directiva-inicio/05.webp",
    title: "El menú",
    text: "Aquí tienes todos los apartados del club. Más abajo están tu cuenta y los ajustes del club.",
    box: [0.05, 0.14, 0.56, 0.625],
  },
  {
    image: "directiva-equipo/02.webp",
    title: "Invita a tu equipo",
    text: "En «Equipo», invita a entrenadores y directiva. Se crea un enlace que puedes enviar por WhatsApp o correo.",
    box: [0.0359, 0.3489, 0.9282, 0.0706],
  },
  {
    image: "directiva-jugadores/02.webp",
    title: "Los jugadores",
    text: "Añádelos uno a uno o impórtalos desde Excel. Al pulsar un nombre se abre su ficha, con sus datos y documentos.",
    box: [0.0359, 0.655, 0.9282, 0.165],
    module: "players",
  },
  {
    image: "directiva-jugadores/08.webp",
    title: "Las familias",
    text: "Desde la ficha del jugador, invita a su madre, padre o tutor para que lo siga todo desde la app.",
    box: [0.0393, 0.1339, 0.6171, 0.0391],
    module: "players",
  },
  {
    image: "directiva-entrenamientos/05.webp",
    title: "Equipos y horarios",
    text: "Crea los equipos con su entrenador y su horario. Los entrenamientos de cada semana salen solos.",
    box: [0.0436, 0.1331, 0.7436, 0.1023],
    module: "training",
  },
  {
    image: "directiva-entrenamientos/03.webp",
    title: "Pasar lista",
    text: "En cada entrenamiento se marca quién ha venido. Si la familia avisó de que no iba, ya aparece marcado.",
    box: [0.0385, 0.2358, 0.8838, 0.141],
    module: "training",
  },
  {
    image: "entrenador-partidos/02.webp",
    title: "Partidos",
    text: "Marca a los convocados y guarda. Cada familia lo ve en su app. Después, apunta el resultado.",
    box: [0.0359, 0.6327, 0.6, 0.0711],
    module: "competitions",
    teamOnly: true,
  },
  {
    image: "directiva-pagos/02.webp",
    title: "Pagos",
    text: "Controla las cuotas: qué se ha cobrado, qué falta y quién tiene recibos vencidos.",
    box: [0.0359, 0.1177, 0.4615, 0.0545],
    module: "treasury",
  },
  {
    image: "directiva-avisos/02.webp",
    title: "Avisos",
    text: "Escribe a todo el club, a un equipo o a quien elijas. Verás quién lo ha leído.",
    box: [0.0359, 0.1179, 0.9282, 0.11],
    module: "comms",
  },
];

const ENTRENADOR: Step[] = [
  {
    image: "entrenador-inicio/02.webp",
    title: "Tu día",
    text: "En Inicio ves tus entrenamientos de hoy y si te falta pasar alguna lista.",
    box: [0.0359, 0.38, 0.9282, 0.285],
    module: "training",
  },
  {
    image: "entrenador-entrenamientos/02.webp",
    title: "Pasar lista",
    text: "Marca quién ha venido. Si la familia avisó de que no iba, ya aparece marcado. Al guardar se suman tus horas.",
    box: [0.0385, 0.2358, 0.8838, 0.141],
    module: "training",
  },
  {
    image: "entrenador-jugadores/02.webp",
    title: "Tus jugadores",
    text: "En la ficha de cada jugador tienes su contacto de emergencia y sus datos de salud.",
    box: [0.0385, 0.1268, 0.5786, 0.0383],
    module: "players",
  },
  {
    image: "entrenador-partidos/02.webp",
    title: "Convocatoria",
    text: "Marca a los convocados y a los titulares y guarda. Cada familia lo ve en su app.",
    box: [0.0359, 0.6327, 0.6, 0.0711],
    module: "competitions",
    teamOnly: true,
  },
  {
    image: "entrenador-entrenamientos/06.webp",
    title: "Evaluaciones",
    text: "Puntúa a cada jugador y deja un comentario. La familia lo ve cuando lo publicas.",
    box: [0.0359, 0.609, 0.6342, 0.0711],
    module: "training",
  },
  {
    image: "entrenador-avisos/02.webp",
    title: "Avisos",
    text: "Escribe a tu equipo: el aviso llega a los jugadores y a sus familias.",
    box: [0.0359, 0.255, 0.7, 0.055],
    module: "comms",
  },
];

const FAMILIA: Step[] = [
  {
    image: "familia-inicio/02.webp",
    title: "Avisa si no vas",
    text: "En Inicio ves el próximo entrenamiento. Si no se puede ir, avisa aquí y el entrenador lo sabrá.",
    box: [0.1615, 0.3784, 0.3861, 0.0569],
    module: "training",
  },
  {
    image: "familia-misemana/03.webp",
    title: "Mi semana",
    text: "Todos los entrenamientos y partidos de la semana. También puedes pasarlos al calendario de tu móvil.",
    box: [0.0359, 0.6706, 0.7487, 0.0711],
  },
  {
    image: "familia-partidos/01.webp",
    title: "Partidos",
    text: "Los próximos partidos y los resultados. Al pulsar uno ves la hora, el lugar y la convocatoria.",
    box: [0.0376, 0.2567, 0.9265, 0.0632],
    module: "competitions",
    teamOnly: true,
  },
  {
    image: "familia-seguimiento/01.webp",
    title: "Seguimiento",
    text: "Las evaluaciones del entrenador, con su nota y su comentario.",
    box: [0.0368, 0.1836, 0.8479, 0.3697],
    module: "training",
  },
  {
    image: "familia-avisos/02.webp",
    title: "Avisos",
    text: "Los mensajes del club y del entrenador. Algunos llevan una encuesta para que respondas.",
    box: [0.0359, 0.48, 0.9282, 0.155],
    module: "comms",
  },
  {
    image: "general/familia-pagos.webp",
    title: "Pagos",
    text: "Lo que tienes pendiente con el club y los recibos ya pagados, con su justificante.",
    box: [0.0359, 0.305, 0.9282, 0.29],
    module: "treasury",
  },
];

/** The tutorial for this person in this club; with several roles, the one that covers the most. */
export function tutorialSteps(who: { roles: readonly Role[]; modules: ReadonlySet<ModuleKey>; terms: { family: SportFamily } }): TutorialStep[] {
  const all = who.roles.includes("admin") ? DIRECTIVA : who.roles.includes("coach") ? ENTRENADOR : FAMILIA;
  return all
    .filter((s) => (!s.module || who.modules.has(s.module)) && (!s.teamOnly || who.terms.family === "team"))
    .map(({ image, title, text, box }) => ({ image, title, text, box }));
}

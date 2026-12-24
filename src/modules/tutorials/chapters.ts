import type { ModuleKey, Role } from "@/core/auth/roles";
import type { Sport, SportTerms } from "@/core/sports";
import { criteriaFor } from "@/modules/coach/catalog";
import { scoreButtons } from "@/modules/coach/live";
import { sheetKind } from "@/modules/competitions/sport-rules";

/**
 * The one tutorial of the app: short topics, each learnt by doing it with
 * made-up data (nothing touches the club). It opens by itself the first time
 * someone reaches their club and, after that, from «Mi cuenta». The topics
 * change with the profile, use the words of the club's sport and leave out
 * the sections the club has switched off.
 */
export type Card = { name: string; text: string };
export type Row = { title: string; sub: string; right: string; detail: [string, string][] };

export type Practice =
  | { kind: "explore"; cards: Card[] }
  | { kind: "open"; rows: Row[]; target: number }
  | { kind: "search" | "invite" | "schedule" | "attendance" | "callup" | "live" | "payments" | "announce" | "evaluate" | "absence" | "vote" | "book" };

export type Scene = {
  title: string;
  text: string;
  /** What to do now, in one line. */
  goal: string;
  /** Said once it is done: what it is good for in the club. */
  done: string;
  practice: Practice;
};

export type Chapter = { id: string; title: string; scenes: Scene[] };

export type Tutorial = {
  profile: "directiva" | "entrenador" | "familia";
  chapters: Chapter[];
  /** The sport's own words and buttons. */
  words: { group: string; place: string; score: { label: string; points: number }[]; criteria: string[] };
};

type Who = { roles: readonly Role[]; modules: ReadonlySet<ModuleKey>; sport: Sport | null; terms: SportTerms };
type MaybeCard = Card & { module?: ModuleKey; when?: boolean };

export function tutorialFor(who: Who): Tutorial {
  const { terms, modules } = who;
  const has = (m: ModuleKey) => modules.has(m);
  const team = terms.family === "team";
  const matches = has("competitions") && team;
  const groups = terms.groups.toLowerCase();
  const cards = (list: MaybeCard[]): Card[] =>
    list.filter((c) => (!c.module || has(c.module)) && c.when !== false).map(({ name, text }) => ({ name, text }));

  const attendance: Scene = {
    title: "Pasar lista",
    text: "Se hace desde el móvil al empezar el entrenamiento. Si una familia ya avisó, el jugador aparece como justificado.",
    goal: "Rubén no ha venido: márcalo como ausente y guarda la lista.",
    done: "Lista guardada. La asistencia y las horas del entrenador se suman solas.",
    practice: { kind: "attendance" },
  };
  const callup: Scene = {
    title: "La convocatoria",
    text: "Elige quién va al partido y quién sale de titular.",
    goal: "Convoca a tres jugadores y guarda.",
    done: "Cada familia ve en su app si está convocada, con la hora y el lugar.",
    practice: { kind: "callup" },
  };
  const live: Scene = {
    title: "El partido en directo",
    text: "Durante el partido apuntas lo que pasa y el marcador se actualiza solo.",
    goal: `Pulsa «${scoreButtons(sheetKind(who.sport))[0].label}» y elige quién ha sido.`,
    done: "Al terminar, el resultado y las estadísticas de cada jugador quedan guardados.",
    practice: { kind: "live" },
  };
  const search: Scene = {
    title: "La ficha del jugador",
    text: "Busca por nombre o filtra por categoría. En la ficha está todo: datos, salud, documentos y contacto de emergencia.",
    goal: "Busca a Leo y abre su ficha.",
    done: "Así de rápido tienes a mano el teléfono de emergencia o una alergia.",
    practice: { kind: "search" },
  };
  const announce: Scene = {
    title: "Enviar un aviso",
    text: "Llega a la app de quien elijas. Al elegir jugadores, también les llega a sus familias.",
    goal: "Elige a quién va, añade una encuesta si quieres y envíalo.",
    done: "Ves quién lo ha leído y cuántos votos lleva cada opción, sin grupos de WhatsApp.",
    practice: { kind: "announce" },
  };
  const book: Scene = {
    title: `Reservar ${terms.place === "pista" || terms.place === "piscina" ? "una" : "un"} ${terms.place}`,
    text: "Ves de un vistazo qué horas están libres.",
    goal: "Toca una hora libre y confirma.",
    done: "Reservado. Si cambias de planes, la anulas desde la misma pantalla.",
    practice: { kind: "book" },
  };
  const chapter = (id: string, title: string, scenes: (Scene | false)[]): Chapter => ({ id, title, scenes: scenes.filter((s): s is Scene => s !== false) });

  const directiva = () => [
    chapter("jugadores", "Jugadores y familias", [
      has("players") && search,
      {
        title: "Dar acceso a la gente",
        text: "Cada persona entra con su cuenta y solo ve lo que le toca. Al equipo técnico lo invitas desde «Equipo», y a la familia, desde la ficha de su jugador.",
        goal: "Elige un perfil, mira qué verá y crea la invitación.",
        done: "Le mandas el enlace por WhatsApp o correo. Caduca a los 7 días.",
        practice: { kind: "invite" },
      },
    ]),
    chapter("entrenamientos", "Entrenamientos", [
      has("training") && {
        title: `${terms.groups} y horarios`,
        text: "Pones el horario una vez y la app crea los entrenamientos de cada semana.",
        goal: "Elige dos días para el Infantil A.",
        done: "Ya están en el calendario del entrenador y de las familias. Si apuntas un festivo, esos se cancelan solos.",
        practice: { kind: "schedule" },
      },
      has("training") && attendance,
    ]),
    chapter("partidos", "Partidos", [matches && callup, matches && live]),
    chapter("pagos", "Cuotas y pagos", [
      has("treasury") && {
        title: "Cobrar las cuotas",
        text: "Los recibos del mes se crean de una vez, cada uno con la cuota de su jugador.",
        goal: "Genera los recibos y registra un pago.",
        done: "Siempre sabes qué se ha cobrado y quién falta. También puedes preparar la remesa para el banco.",
        practice: { kind: "payments" },
      },
    ]),
    chapter("avisos", "Avisos y encuestas", [has("comms") && announce]),
    chapter("reservas", "Reservas", [has("bookings") && terms.family === "racket" && book]),
    chapter("mas", "Y mucho más", [
      {
        title: "Todo lo demás",
        text: "Cuando lo necesites, está en el menú.",
        goal: "Toca lo que te interese para ver qué hace.",
        done: "Ya conoces lo importante. Lo demás lo irás viendo con el uso.",
        practice: {
          kind: "explore",
          cards: cards([
            { name: "Panel del club", text: "Altas, bajas, deudas y documentos a punto de caducar, calculado solo." },
            { name: "Inscripción online", text: "Un enlace y un código QR para que la gente se apunte sin papeles.", module: "players" },
            { name: "Evaluaciones", text: "El entrenador puntúa a cada jugador y la familia lo ve cuando se publica.", module: "training" },
            { name: "Lesiones", text: "El lesionado sale como no disponible hasta que recibe el alta.", module: "training" },
            { name: "Marcas", text: "La mejor marca de cada deportista en cada prueba, siempre al día.", module: "competitions", when: terms.family === "individual" },
            { name: "Torneos", text: "Cuadros, ligas y americanos, con inscripciones y clasificación.", module: "tournaments" },
            { name: "Reservas", text: `Las familias reservan ${terms.place} y el club puede bloquear horas.`, module: "bookings", when: terms.family !== "racket" },
            { name: "Fotos", text: "Álbumes privados del club. Se borra la ubicación de cada foto.", module: "photos" },
            { name: "Tienda", text: "Las familias piden la ropa del club y el importe va a su recibo.", module: "treasury" },
            { name: "Memoria", text: "Los datos de la temporada listos para imprimir, útil para subvenciones." },
            { name: "Ajustes", text: "El nombre, los colores, el escudo y la portada de tu club." },
          ]),
        },
      },
    ]),
  ];

  const entrenador = () => [
    chapter("lista", "Tu entrenamiento", [
      has("training") && attendance,
      has("training") && {
        title: "El plan de la sesión",
        text: "Montas el entrenamiento con ejercicios de la biblioteca, o copias el de otro día.",
        goal: "Abre un ejercicio para ver cómo se hace.",
        done: "Los añades al plan con sus minutos y los tienes en el móvil al entrenar.",
        practice: {
          kind: "open",
          target: 1,
          rows: [
            { title: "Calentamiento con movilidad", sub: "Calentamiento", right: "10 min", detail: [["Material", "Conos"], ["Objetivo", "Activar el cuerpo"]] },
            { title: "Circuito por estaciones", sub: "Parte principal", right: "25 min", detail: [["Material", "Conos y aros"], ["Objetivo", "Técnica y coordinación"]] },
            { title: "Estiramientos en grupo", sub: "Vuelta a la calma", right: "10 min", detail: [["Material", "Ninguno"], ["Objetivo", "Recuperar"]] },
          ],
        },
      },
    ]),
    chapter("jugadores", "Tus jugadores", [
      has("players") && search,
      has("training") && {
        title: "Evaluar a un jugador",
        text: "Una vez por trimestre, del 1 al 5. Mientras es un borrador, solo lo ve el equipo técnico.",
        goal: "Puntúa a Leo y publícalo para su familia.",
        done: "La familia lo ve en «Seguimiento», junto con tu comentario.",
        practice: { kind: "evaluate" },
      },
    ]),
    chapter("partidos", "Partidos", [matches && callup, matches && live]),
    chapter("avisos", "Avisos y encuestas", [has("comms") && announce]),
    chapter("mas", "Y mucho más", [
      {
        title: "Tus otras herramientas",
        text: "Cuando las necesites, están en el menú.",
        goal: "Toca lo que te interese para ver qué hace.",
        done: "Ya conoces lo importante. Lo demás lo irás viendo con el uso.",
        practice: {
          kind: "explore",
          cards: cards([
            { name: "Pizarra", text: "Mueve fichas, dibuja flechas y guarda tus jugadas.", module: "training" },
            { name: "Lesiones", text: "Apunta una lesión y el jugador saldrá como no disponible.", module: "training" },
            { name: "Mis horas", text: "Se suman solas al pasar lista. Puedes añadir otras a mano.", module: "training" },
            { name: "Asistencia", text: `El informe de tus ${groups}, por jugador.`, module: "training" },
            { name: "Marcas", text: "La mejor marca de cada deportista en cada prueba.", module: "competitions", when: terms.family === "individual" },
            { name: "Torneos", text: "Cuadros, ligas y americanos, con su clasificación.", module: "tournaments" },
            { name: "Fotos", text: `Crea un álbum para tu ${terms.group.toLowerCase()} y sube varias fotos a la vez.`, module: "photos" },
          ]),
        },
      },
    ]),
  ];

  const familia = () => [
    chapter("semana", "Entrenamientos", [
      has("training") && {
        title: "Avisar de que no vas",
        text: "La app cuenta con que vas. Si no puedes, avisa antes de que empiece.",
        goal: "Avisa de que no vas al próximo entrenamiento.",
        done: "El entrenador lo ve al pasar lista. Si al final puedes, lo cambias igual de fácil.",
        practice: { kind: "absence" },
      },
    ]),
    chapter("partidos", "Partidos", [
      matches && {
        title: "Ver la convocatoria",
        text: "En cada partido ves la hora, el lugar y si hay convocatoria.",
        goal: "Abre el partido del sábado.",
        done: "Cuando termine, verás aquí mismo el resultado.",
        practice: {
          kind: "open",
          target: 0,
          rows: [
            { title: "CD Puerto Alto", sub: "Sábado, 10:00", right: "Por jugar", detail: [["Convocatoria", "Convocado, titular"], ["Lugar", "Campo Municipal"], ["Se juega", "Fuera de casa"]] },
            { title: "UD San Roque", sub: "Sábado pasado", right: "2 - 1", detail: [["Convocatoria", "Convocado"], ["Resultado", "Ganado, 2 - 1"]] },
          ],
        },
      },
    ]),
    chapter("seguimiento", "Cómo va", [
      has("training") && {
        title: "El seguimiento",
        text: "Las evaluaciones del entrenador por trimestre y las lesiones, si las hay.",
        goal: "Abre la evaluación del primer trimestre.",
        done: "Cada trimestre verás aquí la nueva y podrás comparar.",
        practice: {
          kind: "open",
          target: 0,
          rows: [
            {
              title: "Primer trimestre",
              sub: "Media: 4",
              right: "Ver",
              detail: [...criteriaFor(who.sport).slice(0, 3).map((c, i): [string, string] => [c.label, `${[4, 3, 5][i]} de 5`]), ["Comentario", "Muy buena actitud en cada entreno."]],
            },
          ],
        },
      },
    ]),
    chapter("avisos", "Avisos y encuestas", [
      has("comms") && {
        title: "Responder al club",
        text: "Los avisos del club y del entrenador llegan aquí. Algunos llevan una encuesta.",
        goal: "Vota en la encuesta de la cena.",
        done: "Al votar, ves cómo va la encuesta.",
        practice: { kind: "vote" },
      },
    ]),
    chapter("pagos", "Pagos", [
      has("treasury") && {
        title: "Tus recibos",
        text: "Lo que tienes pendiente y lo que ya has pagado.",
        goal: "Abre el recibo pagado para ver su justificante.",
        done: "Los justificantes se quedan guardados, por si los necesitas.",
        practice: {
          kind: "open",
          target: 1,
          rows: [
            { title: "Cuota de enero", sub: "Vence el 5 de enero", right: "Pendiente", detail: [["Importe", "40,00 €"], ["Estado", "Pendiente"]] },
            { title: "Cuota de diciembre", sub: "Pagada el 3 de diciembre", right: "Pagada", detail: [["Importe", "40,00 €"], ["Forma de pago", "Transferencia"], ["Justificante", "Nº 128"]] },
          ],
        },
      },
    ]),
    chapter("reservas", "Reservas", [has("bookings") && book]),
    chapter("mas", "Y mucho más", [
      {
        title: "Lo que también tienes",
        text: "Cuando lo necesites, está en el menú.",
        goal: "Toca lo que te interese para ver qué hace.",
        done: "Ya conoces lo importante. Lo demás lo irás viendo con el uso.",
        practice: {
          kind: "explore",
          cards: cards([
            { name: "Mi semana", text: "Todo lo de la semana junto. Puedes pasarlo al calendario de tu móvil." },
            { name: "Carnet", text: "El carnet del jugador en el móvil, con un código que muestra si es válido." },
            { name: "Fotos", text: "Los álbumes del club. Puedes pedir que se retire una foto.", module: "photos" },
            { name: "Tienda", text: "Pide la ropa del club. El importe va a tus recibos.", module: "treasury" },
            { name: "Torneos", text: "Los torneos del club y su clasificación.", module: "tournaments" },
            { name: "Protección y ayuda", text: "Un canal confidencial para contar algo que te preocupa." },
          ]),
        },
      },
    ]),
  ];

  const profile = who.roles.includes("admin") ? "directiva" : who.roles.includes("coach") ? "entrenador" : "familia";
  const chapters = { directiva, entrenador, familia }[profile]().filter((c) => c.scenes.length > 0);
  return {
    profile,
    chapters,
    words: {
      group: terms.group,
      place: terms.place,
      score: scoreButtons(sheetKind(who.sport)),
      criteria: criteriaFor(who.sport).slice(0, 3).map((c) => c.label),
    },
  };
}

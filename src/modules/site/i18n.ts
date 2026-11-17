/**
 * Fixed texts of the public website in Spanish and English. What the
 * club writes (news, "about") is shown in English only when the club
 * filled in the English version; otherwise the Spanish text is used.
 */
export const LANGS = ["es", "en"] as const;
export type Lang = (typeof LANGS)[number];

export function langFrom(value: string | string[] | undefined, englishEnabled: boolean): Lang {
  const v = Array.isArray(value) ? value[0] : value;
  return englishEnabled && v === "en" ? "en" : "es";
}

/** Keeps the language when linking inside the site. */
export function withLang(href: string, lang: Lang): string {
  if (lang === "es") return href;
  const [path, hash] = href.split("#");
  return `${path}${path.includes("?") ? "&" : "?"}lang=en${hash ? `#${hash}` : ""}`;
}

const es = {
  menu: "Menú del club",
  news: "Noticias",
  school: "Escuela",
  contact: "Contacto",
  enter: "Entrar",
  members: "Acceso socios",
  goToApp: "Ir a la app",
  freeTrial: "Prueba gratis",
  language: "Idioma",
  upcoming: "Próximamente",
  nextEvent: "Próximo evento",
  allNews: "Todas las noticias",
  latestNews: "Actualidad",
  newsTitle: "Noticias del club",
  readMore: "Leer más",
  noNews: "El club todavía no ha publicado noticias.",
  schoolEyebrow: "Escuela · plazas",
  schoolTitle: "Únete al club",
  schoolText:
    "Elige el grupo y pide un entrenamiento de prueba gratis. Si el grupo está completo, te apuntamos a la lista de espera y te avisamos en cuanto quede una plaza.",
  requestTrial: "Pedir entrenamiento de prueba",
  freePlaces: (n: number) => (n === 1 ? "Queda 1 plaza" : `Quedan ${n} plazas`),
  full: "Completo · lista de espera",
  openPlaces: "Plazas abiertas",
  noGroups: "El club publicará pronto sus grupos y horarios.",
  stats: "El club en cifras",
  statPlayers: "deportistas",
  statGroups: "grupos de entrenamiento",
  statCoaches: "entrenadores",
  statFounded: "año de fundación",
  sponsors: "Gracias a nuestros patrocinadores",
  about: "El club",
  findUs: "Dónde estamos",
  followUs: "Síguenos",
  legalPrivacy: "Privacidad",
  legalTerms: "Términos",
  legalNotice: "Aviso legal",
  poweredBy: "Con SportsClub",
  eventTournament: "Torneo",
  addToCalendar: "Añadir a mi calendario",
  seeDetails: "Ver detalles",
  countdownDays: "días",
  countdownHours: "horas",
  countdownMinutes: "minutos",
  formTitle: "Tu primer entrenamiento, gratis",
  formPlayer: "Nombre del deportista",
  formBirthYear: "Año de nacimiento",
  formGroup: "Grupo que te interesa",
  formAnyGroup: "No lo sé, que me aconsejen",
  formGuardian: "Nombre de la madre, padre o tutor (si es menor)",
  formEmail: "Correo de contacto",
  formPhone: "Teléfono (opcional)",
  formMessage: "Algo que quieras contarnos (opcional)",
  formConsent: "He leído la política de privacidad y acepto que el club use estos datos para contactarme sobre la prueba.",
  formSend: "Enviar solicitud",
  formSending: "Enviando…",
  formDone: "Solicitud enviada. El club te escribirá para proponerte un día.",
  formWaitlist: "El grupo está completo: te hemos apuntado a la lista de espera y el club te avisará en cuanto quede una plaza.",
  formClosed: "Este club no está recibiendo solicitudes ahora mismo.",
  backToNews: "Volver a las noticias",
  comingSoon: "La web del club estará disponible muy pronto.",
  familyQuestion: "¿Eres familia o jugador del club?",
  familyHelp:
    "El club te envía una invitación por correo. Ábrela, crea tu cuenta y ya podrás ver los entrenamientos, avisar si no vas y consultar tus pagos.",
  noContact: "El club todavía no ha publicado sus datos de contacto.",
  weekdays: ["", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"],
  freeTotal: (n: number) => (n === 1 ? "plaza libre en la escuela" : "plazas libres en la escuela"),
  seeGroups: "Ver grupos y horarios",
  trialCardText: "Ven a probar sin compromiso: el club te escribe para proponerte un día.",
  readNews: "Leer noticia",
  discover: "Descubre el club",
  occupancy: (enrolled: number, capacity: number) => `${enrolled} de ${capacity} plazas ocupadas`,
} as const;

type Dict = { [K in keyof typeof es]: (typeof es)[K] extends (...args: infer A) => string ? (...args: A) => string : (typeof es)[K] extends readonly string[] ? readonly string[] : string };

const en: Dict = {
  menu: "Club menu",
  news: "News",
  school: "Academy",
  contact: "Contact",
  enter: "Sign in",
  members: "Members",
  goToApp: "Open the app",
  freeTrial: "Free trial",
  language: "Language",
  upcoming: "Coming up",
  nextEvent: "Next event",
  allNews: "All news",
  latestNews: "Latest",
  newsTitle: "Club news",
  readMore: "Read more",
  noNews: "The club has not published any news yet.",
  schoolEyebrow: "Academy · places",
  schoolTitle: "Join the club",
  schoolText:
    "Pick a group and ask for a free trial session. If the group is full, we will put you on the waiting list and let you know as soon as a place opens up.",
  requestTrial: "Ask for a free trial",
  freePlaces: (n: number) => (n === 1 ? "1 place left" : `${n} places left`),
  full: "Full · waiting list",
  openPlaces: "Places available",
  noGroups: "The club will publish its groups and timetable soon.",
  stats: "The club in numbers",
  statPlayers: "athletes",
  statGroups: "training groups",
  statCoaches: "coaches",
  statFounded: "founded",
  sponsors: "Thanks to our sponsors",
  about: "The club",
  findUs: "Where we are",
  followUs: "Follow us",
  legalPrivacy: "Privacy",
  legalTerms: "Terms",
  legalNotice: "Legal notice",
  poweredBy: "Powered by SportsClub",
  eventTournament: "Tournament",
  addToCalendar: "Add to my calendar",
  seeDetails: "See details",
  countdownDays: "days",
  countdownHours: "hours",
  countdownMinutes: "minutes",
  formTitle: "Your first session, free",
  formPlayer: "Athlete's name",
  formBirthYear: "Year of birth",
  formGroup: "Group you are interested in",
  formAnyGroup: "Not sure, please advise",
  formGuardian: "Parent or guardian's name (if under 18)",
  formEmail: "Contact e-mail",
  formPhone: "Phone (optional)",
  formMessage: "Anything you want to tell us (optional)",
  formConsent: "I have read the privacy policy and agree that the club uses these details to contact me about the trial.",
  formSend: "Send request",
  formSending: "Sending…",
  formDone: "Request sent. The club will write to you to suggest a day.",
  formWaitlist: "The group is full: you are on the waiting list and the club will let you know as soon as a place opens up.",
  formClosed: "This club is not taking requests right now.",
  backToNews: "Back to news",
  comingSoon: "The club's website will be available very soon.",
  familyQuestion: "Are you a family or player of the club?",
  familyHelp: "The club sends you an invitation by e-mail. Open it, create your account and you will see training sessions, payments and news.",
  noContact: "The club has not published its contact details yet.",
  weekdays: ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  freeTotal: (n: number) => (n === 1 ? "place left in the academy" : "places left in the academy"),
  seeGroups: "See groups and times",
  trialCardText: "Come and try it, no strings attached: the club will write to suggest a day.",
  readNews: "Read",
  discover: "Discover the club",
  occupancy: (enrolled: number, capacity: number) => `${enrolled} of ${capacity} places taken`,
};

export function dict(lang: Lang): Dict {
  return lang === "en" ? en : (es as unknown as Dict);
}

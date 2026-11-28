import { CONSENTS } from "@/modules/players/catalog";

/**
 * The public registration form, in Spanish or English (the only part of
 * the app in English, for the island's foreign families). The consent
 * texts in English are translations of the Spanish ones, which are the
 * ones recorded.
 */
export type Lang = "es" | "en";
export const isLang = (v: unknown): v is Lang => v === "es" || v === "en";

const es = {
  htmlTitle: (club: string) => `Inscripción · ${club}`,
  title: (club: string) => `Inscripción en ${club}`,
  intro: "Rellena los datos y el club revisará la inscripción. Cuando la apruebe, te llegará un correo con tu acceso a la app del club.",
  closed: (club: string) => `${club} no tiene la inscripción online abierta ahora mismo. Pregunta en el club.`,
  switchLang: "English",
  who: "¿Quién hace la inscripción?",
  whoGuardian: "Soy madre, padre o tutor/a de quien se inscribe",
  whoSelf: "Me inscribo yo (mayor de edad)",
  player: "Deportista",
  firstName: "Nombre",
  lastName: "Apellidos",
  birthDate: "Fecha de nacimiento",
  sex: "Sexo",
  sexOptions: { "": "Prefiero no decirlo", female: "Mujer", male: "Hombre", other: "Otro" },
  municipality: "Municipio",
  group: "Grupo que te interesa",
  groupNone: "Que lo decida el club",
  contact: "Contacto",
  contactNameGuardian: "Tu nombre y apellidos",
  contactNameSelf: "Nombre para el contacto",
  email: "Correo electrónico",
  emailHint: "Aquí llegará el acceso a la app del club.",
  phone: "Teléfono",
  relationship: "Parentesco",
  relationshipOptions: { mother: "Madre", father: "Padre", legal_guardian: "Tutor/a legal", other: "Otro" },
  consents: "Autorizaciones",
  consentData: CONSENTS.data_processing,
  consentImage: CONSENTS.image_rights,
  consentTravel: CONSENTS.travel,
  readMore: "Leer el texto completo",
  required: "Obligatoria",
  message: "¿Algo que quieras contarnos?",
  messageHint: "Opcional. No escribas aquí datos de salud.",
  optional: "Opcional",
  submit: "Enviar inscripción",
  sending: "Enviando…",
  done: (name: string) => `¡Listo! Hemos recibido la inscripción de ${name}. Te escribiremos cuando el club la apruebe.`,
  errors: {
    generic: "Revisa los campos marcados.",
    firstName: "Escribe el nombre.",
    lastName: "Escribe los apellidos.",
    birthDate: "Pon una fecha de nacimiento válida.",
    minorSelf: "Una persona menor de edad la inscribe su madre, padre o tutor/a.",
    contactName: "Escribe tu nombre.",
    email: "Escribe un correo válido.",
    phone: "Escribe un teléfono válido.",
    consentData: "Para inscribirse hace falta aceptar el tratamiento de datos.",
    tooMany: "Demasiados envíos seguidos. Espera un poco y vuelve a intentarlo.",
    unavailable: "La inscripción no está disponible ahora mismo.",
    failed: "No se ha podido enviar. Vuelve a intentarlo en un momento.",
  },
};

const en: typeof es = {
  htmlTitle: (club) => `Registration · ${club}`,
  title: (club) => `Register at ${club}`,
  intro: "Fill in the details and the club will review the registration. Once approved, you will receive an e-mail with your access to the club app.",
  closed: (club) => `${club} does not have online registration open right now. Please ask the club.`,
  switchLang: "Español",
  who: "Who is registering?",
  whoGuardian: "I am the mother, father or guardian of the person registering",
  whoSelf: "I am registering myself (adult)",
  player: "Athlete",
  firstName: "First name",
  lastName: "Surname(s)",
  birthDate: "Date of birth",
  sex: "Sex",
  sexOptions: { "": "Prefer not to say", female: "Female", male: "Male", other: "Other" },
  municipality: "Town",
  group: "Group you are interested in",
  groupNone: "Let the club decide",
  contact: "Contact",
  contactNameGuardian: "Your full name",
  contactNameSelf: "Name for contact",
  email: "E-mail",
  emailHint: "Your access to the club app will be sent here.",
  phone: "Phone",
  relationship: "Relationship",
  relationshipOptions: { mother: "Mother", father: "Father", legal_guardian: "Legal guardian", other: "Other" },
  consents: "Consents",
  consentData: {
    ...CONSENTS.data_processing,
    title: "Data processing",
    summary: "Needed to manage the athlete's file, training and fees.",
    text:
      "I authorise the club to process the athlete's data (name, date of birth, contact, category, groups, attendance and fees) for the sole " +
      "purpose of managing their sporting activity. The data is not shared with third parties unless required by law and is kept while the " +
      "athlete belongs to the club and for the legal periods afterwards. I can exercise my rights of access, rectification, erasure, " +
      "objection, restriction and portability by contacting the club.",
  },
  consentImage: {
    ...CONSENTS.image_rights,
    title: "Image rights",
    summary: "Photos and videos of the athlete on the club's website and social media.",
    text:
      "I authorise the club to take and publish photos and videos of the athlete during training, matches and club events, on its website, " +
      "social media and information materials, for non-commercial purposes. I can withdraw this consent at any time.",
  },
  consentTravel: {
    ...CONSENTS.travel,
    title: "Trips",
    summary: "Travelling with the club to matches, competitions and camps away from its facility.",
    text:
      "I authorise the athlete to travel with the club, accompanied by its coaches or staff, to matches, competitions, camps and activities " +
      "away from the usual facility during the season, by the transport the club arranges. The club will give notice of each trip. I can " +
      "withdraw this consent at any time.",
  },
  readMore: "Read the full text",
  required: "Required",
  message: "Anything you would like to tell us?",
  messageHint: "Optional. Please do not write health information here.",
  optional: "Optional",
  submit: "Send registration",
  sending: "Sending…",
  done: (name) => `Done! We have received the registration of ${name}. We will write to you once the club approves it.`,
  errors: {
    generic: "Please check the highlighted fields.",
    firstName: "Enter the first name.",
    lastName: "Enter the surname.",
    birthDate: "Enter a valid date of birth.",
    minorSelf: "A minor must be registered by their mother, father or guardian.",
    contactName: "Enter your name.",
    email: "Enter a valid e-mail.",
    phone: "Enter a valid phone number.",
    consentData: "Accepting data processing is required to register.",
    tooMany: "Too many attempts in a row. Please wait a moment and try again.",
    unavailable: "Registration is not available right now.",
    failed: "It could not be sent. Please try again in a moment.",
  },
};

export const TEXTS: Record<Lang, typeof es> = { es, en };
export type RegistrationTexts = typeof es;

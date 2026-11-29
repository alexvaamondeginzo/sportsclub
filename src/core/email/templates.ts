/**
 * E-mail texts, in Spanish, as plain text and simple HTML (table-free,
 * inline styles: what mail clients render reliably). Every value from a
 * person is escaped.
 */
export type Rendered = { subject: string; html: string; text: string };

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** One line for the subject: no line breaks, at most 150 characters. */
function oneLine(s: string, max = 150): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function layout(clubName: string, inner: string, footer: string, lang: "es" | "en" = "es"): string {
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,Helvetica,sans-serif;color:#111">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="margin:0 0 24px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#555">${escapeHtml(clubName)}</p>
<div style="background:#fff;padding:28px 24px;border-radius:8px">${inner}</div>
<p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#666">${footer}</p>
</div></body></html>`;
}

function button(url: string, label: string): string {
  return `<p style="margin:28px 0 8px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#ff6a1a;color:#0b0b0c;text-decoration:none;padding:14px 22px;border-radius:999px;font-weight:bold">${escapeHtml(label)}</a></p>
<p style="margin:0;font-size:12px;color:#666;word-break:break-all">${escapeHtml(url)}</p>`;
}

export function invitationEmail(input: { clubName: string; roleLabel: string; url: string; validDays: number }): Rendered {
  const { clubName, roleLabel, url, validDays } = input;
  const subject = oneLine(`Te invitan a ${clubName}`);
  const text = [
    `${clubName} te invita a unirte como ${roleLabel.toLowerCase()}.`,
    "",
    `Acepta la invitación aquí: ${url}`,
    "",
    `El enlace es personal y caduca en ${validDays} días. Si no esperabas este correo, ignóralo.`,
  ].join("\n");
  const html = layout(
    clubName,
    `<h1 style="margin:0 0 12px;font-size:24px">Te invitan a ${escapeHtml(clubName)}</h1>
<p style="margin:0;font-size:16px;line-height:1.5">Te han invitado a unirte como <strong>${escapeHtml(roleLabel.toLowerCase())}</strong>.</p>
${button(url, "Aceptar la invitación")}`,
    `El enlace es personal y caduca en ${validDays} días. Si no esperabas este correo, ignóralo: sin aceptar no se crea nada.`,
  );
  return { subject, html, text };
}

export function announcementEmail(input: { clubName: string; title: string; body: string; url: string; author: string | null }): Rendered {
  const { clubName, title, body, url, author } = input;
  const subject = oneLine(`${clubName}: ${title}`);
  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const text = [title, "", body, "", author ? `— ${author}` : null, "", `Verlo en la app: ${url}`].filter((l) => l !== null).join("\n");
  const html = layout(
    clubName,
    `<h1 style="margin:0 0 16px;font-size:24px">${escapeHtml(title)}</h1>${paragraphs}${author ? `<p style="margin:0;font-size:14px;color:#555">— ${escapeHtml(author)}</p>` : ""}
${button(url, "Ver el aviso")}`,
    "Recibes este aviso porque perteneces al club. Las familias pueden dejar de recibir comunicaciones pidiéndoselo al club.",
  );
  return { subject, html, text };
}


// ---------------------------------------------------------------------
// Payments (automation A)
// ---------------------------------------------------------------------

export type ReminderStage = "before_3" | "after_3" | "after_10";
export type ReminderItem = { playerName: string; description: string; amountDueCents: number; dueOn: string; stage: ReminderStage };

const STAGE_ORDER: ReminderStage[] = ["before_3", "after_3", "after_10"];
const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const formatCents = (c: number) => euros.format(c / 100);
/** "2026-11-05" → "5 de noviembre" (calendar date, no time zone shift). */
function formatDueDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}
const groupIban = (iban: string) => iban.replace(/\s+/g, "").toUpperCase().replace(/(.{4})/g, "$1 ").trim();

/** One e-mail per family and club, with every charge that needs a reminder tonight. */
export function paymentReminderEmail(input: {
  clubName: string;
  recipientName: string | null;
  items: ReminderItem[];
  url: string;
  iban: string | null;
  instructions: string | null;
}): Rendered {
  const { clubName, recipientName, items, url, iban, instructions } = input;
  const worst = items.reduce<ReminderStage>((w, i) => (STAGE_ORDER.indexOf(i.stage) > STAGE_ORDER.indexOf(w) ? i.stage : w), "before_3");
  const total = items.reduce((s, i) => s + i.amountDueCents, 0);
  const subject = oneLine(
    worst === "before_3"
      ? `${clubName}: recordatorio de pago (${formatCents(total)})`
      : `${clubName}: tienes un pago pendiente (${formatCents(total)})`,
  );
  const greeting = recipientName ? `Hola, ${recipientName.split(" ")[0]}:` : "Hola:";
  const many = items.length > 1;
  const lead =
    worst === "before_3"
      ? `Te recordamos que en unos días ${many ? "vencen estos pagos" : "vence este pago"}:`
      : worst === "after_3"
        ? `Según nuestros registros, ${many ? "estos pagos siguen pendientes" : "este pago sigue pendiente"}:`
        : `${many ? "Hay pagos que llevan" : "Este pago lleva"} más de diez días pendiente${many ? "s" : ""}. Si ya ${many ? "los has hecho" : "lo has hecho"}, avisa al club para que lo anote:`;
  const line = (i: ReminderItem) => `${i.playerName} · ${i.description} · ${formatCents(i.amountDueCents)} · vence el ${formatDueDay(i.dueOn)}`;
  const how = [iban ? `Transferencia a ${groupIban(iban)} (indica el nombre del deportista).` : null, instructions].filter(
    (l): l is string => !!l,
  );
  const text = [
    greeting,
    "",
    lead,
    ...items.map((i) => `- ${line(i)}`),
    "",
    ...(how.length ? ["Cómo pagar:", ...how, ""] : []),
    `Ver tus pagos: ${url}`,
    "",
    "Si ya has pagado, no hagas caso de este correo.",
  ].join("\n");
  const rows = items
    .map(
      (i) => `<tr><td style="padding:10px 0;border-bottom:1px solid #eee;font-size:15px;line-height:1.4">
<strong>${escapeHtml(i.playerName)}</strong><br><span style="color:#555">${escapeHtml(i.description)} · vence el ${escapeHtml(formatDueDay(i.dueOn))}</span></td>
<td style="padding:10px 0 10px 12px;border-bottom:1px solid #eee;font-size:15px;text-align:right;white-space:nowrap"><strong>${escapeHtml(formatCents(i.amountDueCents))}</strong></td></tr>`,
    )
    .join("");
  const html = layout(
    clubName,
    `<p style="margin:0 0 12px;font-size:16px">${escapeHtml(greeting)}</p>
<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${escapeHtml(lead)}</p>
<table role="presentation" style="width:100%;border-collapse:collapse">${rows}</table>
${how.length ? `<p style="margin:20px 0 4px;font-size:14px;font-weight:bold">Cómo pagar</p>${how.map((h) => `<p style="margin:0 0 6px;font-size:14px;line-height:1.5;white-space:pre-line">${escapeHtml(h)}</p>`).join("")}` : ""}
${button(url, "Ver mis pagos")}`,
    "Si ya has pagado, no hagas caso de este correo. Te escribimos porque figuras como familiar o deportista en el club.",
  );
  return { subject, html, text };
}

/** Monday summary for the people who manage payments. */
export function treasuryDigestEmail(input: {
  clubName: string;
  recipientName: string | null;
  overdueCount: number;
  overdueCents: number;
  weekCount: number;
  weekCents: number;
  remindersSent: number;
  url: string;
}): Rendered {
  const { clubName, recipientName, overdueCount, overdueCents, weekCount, weekCents, remindersSent, url } = input;
  const subject = oneLine(
    overdueCount > 0
      ? `${clubName}: ${overdueCount} ${overdueCount === 1 ? "pago atrasado" : "pagos atrasados"} (${formatCents(overdueCents)})`
      : `${clubName}: resumen de pagos de la semana`,
  );
  const greeting = recipientName ? `Hola, ${recipientName.split(" ")[0]}:` : "Hola:";
  const lines = [
    `Atrasados: ${overdueCount} (${formatCents(overdueCents)})`,
    `Vencen esta semana: ${weekCount} (${formatCents(weekCents)})`,
    `Recordatorios enviados a familias en los últimos 7 días: ${remindersSent}`,
  ];
  const text = [greeting, "", "Así están los pagos del club:", ...lines.map((l) => `- ${l}`), "", `Ver el detalle: ${url}`].join("\n");
  const cell = (label: string, value: string) =>
    `<td style="padding:14px;background:#f6f6f6;border-radius:8px;vertical-align:top"><p style="margin:0;font-size:12px;color:#555;text-transform:uppercase;letter-spacing:.06em">${escapeHtml(label)}</p><p style="margin:6px 0 0;font-size:20px;font-weight:bold">${escapeHtml(value)}</p></td>`;
  const html = layout(
    clubName,
    `<p style="margin:0 0 12px;font-size:16px">${escapeHtml(greeting)}</p>
<p style="margin:0 0 16px;font-size:16px;line-height:1.5">Así están los pagos del club esta semana:</p>
<table role="presentation" style="width:100%;border-collapse:separate;border-spacing:8px 0"><tr>
${cell(`Atrasados (${overdueCount})`, formatCents(overdueCents))}
${cell(`Vencen esta semana (${weekCount})`, formatCents(weekCents))}
</tr></table>
<p style="margin:16px 0 0;font-size:14px;color:#555">MAGMA ha enviado ${remindersSent} ${remindersSent === 1 ? "recordatorio" : "recordatorios"} a familias en los últimos 7 días.</p>
${button(url, "Ver los pagos")}`,
    "Recibes este resumen los lunes porque gestionas los pagos del club. Se desactiva junto con los recordatorios en Pagos › Ajustes.",
  );
  return { subject, html, text };
}

// ---------------------------------------------------------------------
// MAGMA for VIP Clubs: a request for the MAGMA team
// ---------------------------------------------------------------------

export function vipLeadEmail(input: {
  clubName: string;
  sport: string;
  city: string;
  contactName: string;
  email: string;
  phone: string;
  whatsappUrl: string;
  /** The prepared first message, shown so the team sees what will be sent. */
  whatsappText: string;
  consoleUrl: string;
}): Rendered {
  const { clubName, sport, city, contactName, email, phone, whatsappUrl, whatsappText, consoleUrl } = input;
  const subject = oneLine(`Nuevo club VIP: ${clubName} (${sport}, ${city})`);
  const rows: [string, string][] = [
    ["Club", clubName],
    ["Deporte", sport],
    ["Localidad", city],
    ["Contacto", contactName],
    ["Correo", email],
    ["WhatsApp", `+${phone}`],
  ];
  const text = [
    `${contactName} quiere una web a medida para ${clubName}.`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `Escribir por WhatsApp (mensaje ya preparado): ${whatsappUrl}`,
    `Responder por correo: contesta a este mensaje.`,
    `Ver en la consola: ${consoleUrl}`,
  ].join("\n");
  const html = layout(
    "MAGMA for VIP Clubs",
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5"><strong>${escapeHtml(contactName)}</strong> quiere una web a medida para <strong>${escapeHtml(clubName)}</strong>.</p>
<table role="presentation" style="width:100%;border-collapse:collapse">${rows
      .map(
        ([k, v]) =>
          `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;color:#555;font-size:14px;width:110px">${escapeHtml(k)}</td><td style="padding:8px 0;border-bottom:1px solid #eee;font-size:15px"><strong>${escapeHtml(v)}</strong></td></tr>`,
      )
      .join("")}</table>
<p style="margin:28px 0 12px"><a href="${escapeHtml(whatsappUrl)}" style="display:inline-block;background:#1f8f4e;color:#fff;text-decoration:none;padding:14px 22px;border-radius:999px;font-weight:bold">Escribir por WhatsApp</a></p>
<p style="margin:0 0 6px;font-size:13px;color:#555">Se abrirá con este mensaje ya escrito; revísalo y envíalo:</p>
<blockquote style="margin:0 0 20px;padding:12px 16px;border-left:3px solid #1f8f4e;background:#f6f6f6;font-size:14px;line-height:1.5;white-space:pre-line">${escapeHtml(whatsappText)}</blockquote>
<p style="margin:0;font-size:14px;color:#555;line-height:1.5">Para contestar por correo, responde a este mensaje: llega a ${escapeHtml(email)}.</p>`,
    `Solicitud enviada desde la página de inicio de MAGMA. <a href="${escapeHtml(consoleUrl)}" style="color:#555">Ver todas en la consola</a>.`,
  );
  return { subject, html, text };
}

export type TrainingItem = {
  playerName: string;
  groupName: string;
  when: string; // already formatted in the club's time zone, e.g. "hoy a las 18:00"
  place: string | null;
  yesUrl: string;
  noUrl: string;
};

/** Morning "¿Vienes?" e-mail: one block per player and session, two buttons each. */
export function trainingReminderEmail(input: { clubName: string; recipientName: string | null; items: TrainingItem[] }): Rendered {
  const { clubName, recipientName, items } = input;
  const names = [...new Set(items.map((i) => i.playerName.split(" ")[0]))];
  const subject = oneLine(
    names.length === 1 ? `¿Va ${names[0]} hoy al entrenamiento?` : `¿Vais hoy al entrenamiento? (${names.join(", ")})`,
  );
  const greeting = recipientName ? `Hola, ${recipientName.split(" ")[0]}:` : "Hola:";
  const pill = (url: string, label: string, dark: boolean) =>
    `<a href="${escapeHtml(url)}" style="display:inline-block;margin:0 8px 8px 0;padding:12px 20px;border-radius:999px;font-weight:bold;text-decoration:none;${dark ? "background:#111;color:#fff" : "background:#fff;color:#111;border:2px solid #111"}">${escapeHtml(label)}</a>`;
  const blocks = items
    .map(
      (i) => `<div style="margin:0 0 20px;padding:0 0 16px;border-bottom:1px solid #eee">
<p style="margin:0 0 4px;font-size:16px;font-weight:bold">${escapeHtml(i.playerName)}</p>
<p style="margin:0 0 12px;font-size:14px;color:#444">${escapeHtml(i.groupName)} · ${escapeHtml(i.when)}${i.place ? ` · ${escapeHtml(i.place)}` : ""}</p>
${pill(i.yesUrl, "Va", true)}${pill(i.noUrl, "No va", false)}
</div>`,
    )
    .join("");
  const html = layout(
    clubName,
    `<p style="margin:0 0 12px;font-size:16px">${escapeHtml(greeting)}</p>
<p style="margin:0 0 20px;font-size:16px;line-height:1.5">Hoy hay entrenamiento. Toca un botón para que el entrenador sepa quién va; no hace falta entrar en la app.</p>
${blocks}`,
    "Puedes cambiar la respuesta hasta que cierre la convocatoria. Te escribimos porque figuras como familiar o deportista en el club.",
  );
  const text = [
    greeting,
    "",
    "Hoy hay entrenamiento. Responde con un enlace:",
    "",
    ...items.flatMap((i) => [
      `${i.playerName} · ${i.groupName} · ${i.when}${i.place ? ` · ${i.place}` : ""}`,
      `  Va: ${i.yesUrl}`,
      `  No va: ${i.noUrl}`,
      "",
    ]),
  ].join("\n");
  return { subject, html, text };
}

/** To the child protection delegate: something arrived. Never the content. */
export function protectionRequestEmail(input: { clubName: string; url: string }): Rendered {
  const { clubName, url } = input;
  const subject = oneLine(`${clubName}: nueva petición de ayuda`);
  const html = layout(
    clubName,
    `<h1 style="margin:0 0 16px;font-size:24px">Tienes una nueva petición de ayuda</h1>
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">Alguien del club ha pedido ayuda al delegado de protección. Por confidencialidad, el mensaje solo se puede leer dentro de la app.</p>
${button(url, "Leer la petición")}`,
    "Recibes este correo porque eres la persona que atiende las peticiones de ayuda de este club.",
  );
  const text = ["Tienes una nueva petición de ayuda.", "", "Por confidencialidad, el mensaje solo se puede leer en la app:", url].join("\n");
  return { subject, html, text };
}

// ---------------------------------------------------------------------
// Online registration (fase 3): in the language the family used.
// ---------------------------------------------------------------------

export function registrationReceivedEmail(input: { lang: "es" | "en"; clubName: string; playerName: string }): Rendered {
  const { lang, clubName, playerName } = input;
  const en = lang === "en";
  const subject = oneLine(en ? `${clubName}: registration received` : `${clubName}: hemos recibido la inscripción`);
  const lines = en
    ? [`We have received the registration of ${playerName} at ${clubName}.`, "", "The club will review it and, once approved, you will get an e-mail with your access to the club app."]
    : [`Hemos recibido la inscripción de ${playerName} en ${clubName}.`, "", "El club la revisará y, cuando la apruebe, te llegará un correo con tu acceso a la app del club."];
  const html = layout(
    clubName,
    `<h1 style="margin:0 0 12px;font-size:24px">${escapeHtml(en ? "Registration received" : "Inscripción recibida")}</h1>
<p style="margin:0 0 12px;font-size:16px;line-height:1.5">${escapeHtml(lines[0])}</p>
<p style="margin:0;font-size:16px;line-height:1.5">${escapeHtml(lines[2])}</p>`,
    escapeHtml(en ? "If you did not fill in this form, ignore this e-mail." : "Si no has rellenado este formulario, ignora este correo."),
    lang,
  );
  return { subject, html, text: lines.join("\n") };
}

export function registrationApprovedEmail(input: { lang: "es" | "en"; clubName: string; playerName: string; url: string; validDays: number; self: boolean }): Rendered {
  const { lang, clubName, playerName, url, validDays, self } = input;
  const en = lang === "en";
  const subject = oneLine(en ? `Welcome to ${clubName}` : `Bienvenida a ${clubName}`);
  const intro = en
    ? self
      ? `${clubName} has approved your registration.`
      : `${clubName} has approved the registration of ${playerName}.`
    : self
      ? `${clubName} ha aprobado tu inscripción.`
      : `${clubName} ha aprobado la inscripción de ${playerName}.`;
  const next = en
    ? "Create your account (or sign in) with this link to see training, notices and payments. The app is in Spanish."
    : "Crea tu cuenta (o entra) con este enlace para ver entrenamientos, avisos y pagos.";
  const footer = en
    ? `The link is personal and expires in ${validDays} days. Use this same e-mail address.`
    : `El enlace es personal y caduca en ${validDays} días. Usa este mismo correo.`;
  const text = [intro, "", next, url, "", footer].join("\n");
  const html = layout(
    clubName,
    `<h1 style="margin:0 0 12px;font-size:24px">${escapeHtml(en ? `Welcome to ${clubName}` : `Bienvenida a ${clubName}`)}</h1>
<p style="margin:0 0 12px;font-size:16px;line-height:1.5">${escapeHtml(intro)}</p>
<p style="margin:0;font-size:16px;line-height:1.5">${escapeHtml(next)}</p>
${button(url, en ? "Open my access" : "Entrar en el club")}`,
    escapeHtml(footer),
    lang,
  );
  return { subject, html, text };
}

/** Security alerts (new device, password changed): short, no links to click. */
export function securityAlertEmail(input: { kind: "new_device" | "password_changed" | "mfa_disabled"; device: string; when: string }): Rendered {
  const copy = {
    new_device: {
      subject: "Nuevo inicio de sesión en tu cuenta de MAGMA",
      lead: `Alguien ha entrado en tu cuenta desde un dispositivo nuevo: ${input.device}, el ${input.when}.`,
    },
    password_changed: {
      subject: "Tu contraseña de MAGMA ha cambiado",
      lead: `La contraseña de tu cuenta se ha cambiado el ${input.when} (${input.device}).`,
    },
    mfa_disabled: {
      subject: "Se ha quitado la verificación en dos pasos de tu cuenta de MAGMA",
      lead: `La verificación en dos pasos de tu cuenta se ha desactivado el ${input.when} (${input.device}).`,
    },
  }[input.kind];
  const { subject, lead } = copy;
  const advice = "Si has sido tú, no tienes que hacer nada. Si no, cambia ya tu contraseña desde «He olvidado mi contraseña» en la pantalla de entrada y avisa al club.";
  const text = [lead, "", advice].join("\n");
  const html = layout(
    "MAGMA",
    `<h1 style="margin:0 0 12px;font-size:22px">${escapeHtml(subject)}</h1>
<p style="margin:0 0 12px;font-size:16px;line-height:1.5">${escapeHtml(lead)}</p>
<p style="margin:0;font-size:15px;line-height:1.5">${escapeHtml(advice)}</p>`,
    "Este aviso se envía para proteger tu cuenta. No respondas a este correo.",
  );
  return { subject, html, text };
}

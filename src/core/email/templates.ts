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

function layout(clubName: string, inner: string, footer: string): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,Helvetica,sans-serif;color:#111">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="margin:0 0 24px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#555">${escapeHtml(clubName)}</p>
<div style="background:#fff;padding:28px 24px;border-radius:8px">${inner}</div>
<p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#666">${footer}</p>
</div></body></html>`;
}

function button(url: string, label: string): string {
  return `<p style="margin:28px 0 8px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:14px 22px;border-radius:999px;font-weight:bold">${escapeHtml(label)}</a></p>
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

export function trialRequestEmail(input: { clubName: string; playerName: string; waitlisted: boolean; url: string }): Rendered {
  const { clubName, playerName, waitlisted, url } = input;
  const subject = oneLine(`${clubName}: nueva solicitud de prueba${waitlisted ? " (lista de espera)" : ""}`);
  const lead = waitlisted
    ? `${playerName} ha pedido una prueba en un grupo completo y está en la lista de espera.`
    : `${playerName} ha pedido un entrenamiento de prueba desde la web del club.`;
  const text = [lead, "", `Ver y responder: ${url}`].join("\n");
  const html = layout(
    clubName,
    `<h1 style="margin:0 0 12px;font-size:24px">Nueva solicitud de prueba</h1>
<p style="margin:0;font-size:16px;line-height:1.5">${escapeHtml(lead)}</p>
${button(url, "Ver la solicitud")}`,
    "Recibes este correo porque gestionas la web del club en SportsClub.",
  );
  return { subject, html, text };
}

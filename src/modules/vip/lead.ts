import { z } from "zod";

/**
 * «MAGMA for VIP Clubs»: what a club leaves on the public home so the MAGMA
 * team can contact it. Pure helpers, shared by the action and the tests.
 */

/** "600 11 12 22", "+34 600111222", "0034600111222" → "34600111222". Spanish numbers without prefix get +34. */
export function normalizePhone(input: string): string | null {
  let d = input.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (/^[6789]\d{8}$/.test(d)) d = `34${d}`;
  d = d.replace(/\D/g, "");
  return /^[1-9]\d{7,14}$/.test(d) ? d : null;
}

// Empty fields may not arrive at all: the same message for missing and empty.
const text = (min: number, max: number, msg: string) => z.string({ error: msg }).trim().min(min, msg).max(max, "Es demasiado largo.");

export const vipLeadSchema = z.object({
  clubName: text(2, 120, "Escribe el nombre del club."),
  sport: text(2, 60, "Indica el deporte."),
  city: text(2, 80, "Indica el pueblo o la ciudad."),
  contactName: text(2, 120, "Escribe tu nombre."),
  email: z.email("Escribe un correo válido.").max(254),
  phone: z
    .string({ error: "Escribe tu WhatsApp." })
    .trim()
    .transform((v, ctx) => {
      const n = normalizePhone(v);
      if (!n) ctx.addIssue({ code: "custom", message: "Escribe un móvil válido (con prefijo si no es de España)." });
      return n ?? "";
    }),
  consent: z.literal("on", { error: "Marca la casilla para que podamos escribirte." }),
});

export type VipLead = Omit<z.infer<typeof vipLeadSchema>, "consent">;

/** The first WhatsApp message: short, to the point and signed by Alex and Aarón. The team sends it with one tap. */
export function whatsappMessage(l: VipLead): string {
  const first = l.contactName.split(/\s+/)[0];
  return [
    `Hola, ${first}. Somos Alex y Aarón, de MAGMA.`,
    `Hemos recibido vuestra solicitud para la web de ${l.clubName}.`,
    "Nos gustaría hacer una llamada corta, de unos 15 minutos, para conocer el club y ver qué necesitáis. ¿Qué día y hora os vienen bien esta semana?",
  ].join("\n\n");
}

export function whatsappLink(l: VipLead): string {
  return `https://wa.me/${l.phone}?text=${encodeURIComponent(whatsappMessage(l))}`;
}

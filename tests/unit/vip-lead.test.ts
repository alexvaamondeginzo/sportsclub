import { describe, expect, it } from "vitest";
import { normalizePhone, vipLeadSchema, whatsappLink, whatsappMessage } from "@/modules/vip/lead";

describe("GNZ for VIP Clubs", () => {
  it("turns any way of writing a phone into a WhatsApp number", () => {
    expect(normalizePhone("600 11 12 22")).toBe("34600111222");
    expect(normalizePhone("+34 600-111-222")).toBe("34600111222");
    expect(normalizePhone("0034600111222")).toBe("34600111222");
    expect(normalizePhone("+44 7700 900123")).toBe("447700900123");
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("")).toBeNull();
  });

  it("asks for every field and the consent", () => {
    const bad = vipLeadSchema.safeParse({ clubName: "", sport: "", city: "", contactName: "", email: "x", phone: "1" });
    expect(bad.success).toBe(false);
    const fields = Object.keys(bad.error!.flatten().fieldErrors);
    expect(fields).toEqual(expect.arrayContaining(["clubName", "sport", "city", "contactName", "email", "phone", "consent"]));
    // Fields that never arrived get the same friendly message.
    const missing = vipLeadSchema.safeParse({});
    expect(missing.error!.flatten().fieldErrors.clubName).toEqual(["Escribe el nombre del club."]);
    const good = vipLeadSchema.parse({ clubName: "CD Ejemplo", sport: "Fútbol", city: "Arrecife", contactName: "Ana Pérez", email: "ana@example.com", phone: "600111222", consent: "on" });
    expect(good.phone).toBe("34600111222");
  });

  it("prepares a personal first WhatsApp message", () => {
    const lead = { clubName: "CD Ejemplo", sport: "Fútbol", city: "Arrecife", contactName: "Ana Pérez", email: "ana@example.com", phone: "34600111222" };
    const msg = whatsappMessage(lead);
    expect(msg).toContain("¡Hola, Ana!");
    expect(msg).toContain("CD Ejemplo");
    expect(msg).toContain("fútbol");
    expect(msg).toContain("Arrecife");
    const url = whatsappLink(lead);
    expect(url.startsWith("https://wa.me/34600111222?text=")).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1])).toBe(msg);
  });
});

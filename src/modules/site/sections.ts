/** Sections of the club's home page, in the database's vocabulary (club_sites.sections). */
export const SECTION_KEYS = ["hero", "stats", "events", "news", "school", "sponsors", "contact"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const SECTION_LABELS: Record<SectionKey, string> = {
  hero: "Portada con el próximo evento",
  stats: "El club en cifras",
  events: "Próximos eventos",
  news: "Noticias",
  school: "Escuela con plazas libres",
  sponsors: "Patrocinadores",
  contact: "El club y contacto",
};

/** Slug for a news item from its title: lower case, no accents, words joined by dashes. */
export function slugify(title: string): string {
  return (
    title
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/ñ/g, "n")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/g, "") || "noticia"
  );
}

/** Paragraphs of a plain-text body (blank line between paragraphs; single line breaks kept). */
export function paragraphs(body: string): string[][] {
  return body
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.split("\n"));
}

/**
 * What a file really is, from its first bytes (the browser's declared type
 * can be anything). Only the formats the app accepts.
 */
export type SniffedType = "image/webp" | "image/png" | "image/jpeg" | "application/pdf";

export function sniffFileType(head: Uint8Array): SniffedType | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...head.slice(from, to));
  if (head.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (head.length >= 8 && head[0] === 0x89 && ascii(1, 4) === "PNG" && head[4] === 0x0d && head[5] === 0x0a && head[6] === 0x1a && head[7] === 0x0a) return "image/png";
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image/jpeg";
  if (head.length >= 5 && ascii(0, 5) === "%PDF-") return "application/pdf";
  return null;
}

/** True when the uploaded file's bytes match the type it claims. */
export async function fileIs(file: Blob, expected: SniffedType): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  return sniffFileType(head) === expected;
}

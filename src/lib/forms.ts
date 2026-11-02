import { z } from "zod";
import { fail, type ActionResult } from "@/core/errors/result";

/** Reads a FormData into a plain object of strings (empty fields → undefined). */
export function formToObject(formData: FormData): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    out[key] = trimmed === "" ? undefined : trimmed;
  }
  return out;
}

/** Validates a FormData with a Zod schema; on failure returns a ready ActionResult. */
export function parseForm<S extends z.ZodType>(
  schema: S,
  formData: FormData,
): { data: z.infer<S>; error?: never } | { data?: never; error: ActionResult<never> } {
  const result = schema.safeParse(formToObject(formData));
  if (result.success) return { data: result.data };
  const fieldErrors = z.flattenError(result.error).fieldErrors as Record<string, string[]>;
  return { error: fail("Revisa los campos marcados.", fieldErrors) };
}

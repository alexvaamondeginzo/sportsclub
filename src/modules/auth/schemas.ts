import { z } from "zod";

export const emailSchema = z
  .email({ error: "Escribe un correo electrónico válido." })
  .max(254)
  .transform((v) => v.toLowerCase());

/** Same rules as the Supabase project: 10+ characters, lower, upper and a digit. */
export const newPasswordSchema = z
  .string({ error: "Escribe una contraseña." })
  .min(10, { error: "Mínimo 10 caracteres." })
  .max(72, { error: "Máximo 72 caracteres." })
  .refine((v) => /[a-z]/.test(v), { error: "Incluye al menos una minúscula." })
  .refine((v) => /[A-Z]/.test(v), { error: "Incluye al menos una mayúscula." })
  .refine((v) => /[0-9]/.test(v), { error: "Incluye al menos un número." });

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string({ error: "Escribe tu contraseña." }).min(1, { error: "Escribe tu contraseña." }).max(200),
  next: z.string().optional(),
});

export const signUpSchema = z.object({
  fullName: z
    .string({ error: "Escribe tu nombre." })
    .min(2, { error: "Escribe tu nombre completo." })
    .max(120, { error: "Máximo 120 caracteres." }),
  email: emailSchema,
  password: newPasswordSchema,
  next: z.string().optional(),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: newPasswordSchema, confirm: z.string({ error: "Repite la contraseña." }) })
  .refine((v) => v.password === v.confirm, { error: "Las contraseñas no coinciden.", path: ["confirm"] });

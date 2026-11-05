import { z } from "zod";
import { newPasswordSchema } from "@/modules/auth/schemas";

export const profileSchema = z.object({
  fullName: z
    .string({ error: "Escribe tu nombre." })
    .min(2, { error: "Escribe tu nombre completo." })
    .max(120, { error: "Máximo 120 caracteres." }),
});

export const changePasswordSchema = z
  .object({
    current: z.string({ error: "Escribe tu contraseña actual." }).min(1, { error: "Escribe tu contraseña actual." }).max(200),
    password: newPasswordSchema,
    confirm: z.string({ error: "Repite la contraseña nueva." }),
  })
  .refine((v) => v.password === v.confirm, { error: "Las contraseñas no coinciden.", path: ["confirm"] })
  .refine((v) => v.password !== v.current, { error: "La nueva contraseña tiene que ser distinta de la actual.", path: ["password"] });

export const leaveClubSchema = z.object({ clubId: z.uuid() });

export const deleteAccountSchema = z.object({
  password: z.string({ error: "Escribe tu contraseña." }).min(1, { error: "Escribe tu contraseña." }),
  confirm: z.string().refine((v) => v.trim().toUpperCase() === "BORRAR", { error: "Escribe BORRAR para confirmar." }),
});

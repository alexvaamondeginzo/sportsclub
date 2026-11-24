import { z } from "zod";

/** What the chat sends: which club page it is on, the conversation and the new question. */
export const volcanoRequestSchema = z.object({
  club: z
    .string()
    .regex(/^[a-z0-9-]{2,60}$/)
    .nullable(),
  chatId: z.uuid(),
  messageId: z.string().min(1).max(100),
  text: z.string().trim().min(1, "Escribe una pregunta.").max(2000, "La pregunta es demasiado larga (máximo 2000 caracteres)."),
});

export type VolcanoRequest = z.infer<typeof volcanoRequestSchema>;

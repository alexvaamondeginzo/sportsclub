"use server";

import type { UIMessage } from "ai";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { volcanoConfigured } from "./config";
import { resolveScope } from "./resolve";
import { deleteAllChats, deleteChat, listChats, loadChat, type ChatSummary } from "./store";

const clubSchema = z
  .string()
  .regex(/^[a-z0-9-]{2,60}$/)
  .nullable();
const idSchema = z.uuid();

export type VolcanoHistory = { configured: boolean; chats: ChatSummary[] };

/** The person's recent conversations here (club or platform console). */
export async function listVolcanoChats(club: string | null): Promise<ActionResult<VolcanoHistory>> {
  const c = clubSchema.safeParse(club);
  if (!c.success) return fail("Petición no válida.");
  const r = await resolveScope(c.data);
  if (!r.ok) return fail(r.message);
  try {
    return ok(undefined, { configured: volcanoConfigured(), chats: await listChats(r.scope.db, r.clubId) });
  } catch (e) {
    console.error("[volcano] list", e instanceof Error ? e.message : e);
    return fail("No he podido cargar tus conversaciones.");
  }
}

/** One saved conversation (only its owner gets it: RLS). */
export async function openVolcanoChat(club: string | null, id: string): Promise<ActionResult<{ messages: UIMessage[] }>> {
  const c = clubSchema.safeParse(club);
  const i = idSchema.safeParse(id);
  if (!c.success || !i.success) return fail("Petición no válida.");
  const r = await resolveScope(c.data);
  if (!r.ok) return fail(r.message);
  try {
    const chat = await loadChat(r.scope.db, i.data);
    if (!chat || chat.clubId !== r.clubId) return fail("Esa conversación ya no existe.");
    return ok(undefined, { messages: chat.messages });
  } catch (e) {
    console.error("[volcano] open", e instanceof Error ? e.message : e);
    return fail("No he podido abrir la conversación.");
  }
}

/** Deletes one conversation, or all of them here when id is null. */
export async function deleteVolcanoChats(club: string | null, id: string | null): Promise<ActionResult> {
  const c = clubSchema.safeParse(club);
  const i = id === null ? { success: true as const, data: null } : idSchema.safeParse(id);
  if (!c.success || !i.success) return fail("Petición no válida.");
  const r = await resolveScope(c.data);
  if (!r.ok) return fail(r.message);
  try {
    if (i.data) await deleteChat(r.scope.db, i.data);
    else await deleteAllChats(r.scope.db, r.clubId);
    return ok(i.data ? "Conversación borrada." : "Conversaciones borradas.");
  } catch (e) {
    console.error("[volcano] delete", e instanceof Error ? e.message : e);
    return fail("No he podido borrarla. Inténtalo de nuevo.");
  }
}

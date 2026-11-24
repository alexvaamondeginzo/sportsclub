import "server-only";
import type { UIMessage } from "ai";
import type { Json } from "@/core/db/database.types";
import type { Db } from "./scope";

/**
 * Conversations, saved with the person's own session (RLS: only the owner
 * reads, writes or deletes them). Only what was said is kept: the text of
 * the questions and answers and the web sources quoted. Tool results
 * (club data) are never stored, so a saved conversation holds no more
 * than what the person read on screen.
 */

export const MAX_STORED_MESSAGES = 120;

export type StoredChat = { id: string; clubId: string | null; title: string; messages: UIMessage[]; updatedAt: string };
export type ChatSummary = { id: string; title: string; updatedAt: string };

type Part = UIMessage["parts"][number];

/** Keeps the parts worth saving (text and quoted sources) and drops empty messages. */
export function storable(messages: UIMessage[]): UIMessage[] {
  return messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m): UIMessage => ({
      id: m.id,
      role: m.role,
      parts: m.parts.flatMap((p): Part[] => {
        if (p.type === "text") return p.text.trim() ? [{ type: "text", text: p.text }] : [];
        if (p.type === "source-url") return [{ type: "source-url", sourceId: p.sourceId, url: p.url, title: p.title }];
        return [];
      }),
    }))
    .filter((m) => m.parts.some((p) => p.type === "text"))
    .slice(-MAX_STORED_MESSAGES);
}

/** Reads saved messages defensively: anything that does not look like a message is dropped. */
export function parseStored(raw: unknown): UIMessage[] {
  if (!Array.isArray(raw)) return [];
  return storable(
    raw.flatMap((m) => {
      if (!m || typeof m !== "object") return [];
      const { id, role, parts } = m as Record<string, unknown>;
      if (typeof id !== "string" || (role !== "user" && role !== "assistant") || !Array.isArray(parts)) return [];
      const clean = parts.flatMap((p: unknown): Part[] => {
        if (!p || typeof p !== "object") return [];
        const part = p as Record<string, unknown>;
        if (part.type === "text" && typeof part.text === "string") return [{ type: "text", text: part.text }];
        if (part.type === "source-url" && typeof part.url === "string" && typeof part.sourceId === "string") {
          return [{ type: "source-url", sourceId: part.sourceId, url: part.url, title: typeof part.title === "string" ? part.title : undefined }];
        }
        return [];
      });
      return [{ id, role, parts: clean } as UIMessage];
    }),
  );
}

export async function loadChat(db: Db, id: string): Promise<StoredChat | null> {
  const { data, error } = await db.from("volcano_chats").select("id, club_id, title, messages, updated_at").eq("id", id).maybeSingle();
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  if (!data) return null;
  return { id: data.id, clubId: data.club_id, title: data.title, messages: parseStored(data.messages), updatedAt: data.updated_at };
}

export async function listChats(db: Db, clubId: string | null, limit = 20): Promise<ChatSummary[]> {
  let q = db.from("volcano_chats").select("id, title, updated_at").order("updated_at", { ascending: false }).limit(limit);
  q = clubId ? q.eq("club_id", clubId) : q.is("club_id", null);
  const { data, error } = await q;
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return (data ?? []).map((c) => ({ id: c.id, title: c.title, updatedAt: c.updated_at }));
}

/** Creates or updates a conversation (update first: the column grants do not allow an upsert). */
export async function saveChat(db: Db, chat: { id: string; clubId: string | null; title: string; messages: UIMessage[] }): Promise<void> {
  const messages = storable(chat.messages) as unknown as NonNullable<Json>;
  const { data, error } = await db.from("volcano_chats").update({ messages }).eq("id", chat.id).select("id");
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  if (data && data.length > 0) return;
  const ins = await db.from("volcano_chats").insert({ id: chat.id, club_id: chat.clubId, title: chat.title, messages });
  if (ins.error) throw Object.assign(new Error(ins.error.message), { code: ins.error.code });
}

export async function deleteChat(db: Db, id: string): Promise<void> {
  const { error } = await db.from("volcano_chats").delete().eq("id", id);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
}

export async function deleteAllChats(db: Db, clubId: string | null): Promise<void> {
  let q = db.from("volcano_chats").delete();
  q = clubId ? q.eq("club_id", clubId) : q.is("club_id", null);
  const { error } = await q;
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
}

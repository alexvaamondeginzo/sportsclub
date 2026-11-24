"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { ArrowUp, History, Loader2, Plus, Square, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { deleteVolcanoChats, listVolcanoChats, openVolcanoChat } from "../actions";
import type { ChatSummary } from "../store";
import type { VolcanoProps } from "./volcano";
import { VolcanoIcon } from "./volcano-icon";
import { VolcanoMarkdown } from "./volcano-markdown";

const TOOL_WORDS: Record<string, string> = {
  club_overview: "Mirando los datos del club",
  schedule: "Consultando el calendario",
  weather: "Consultando el tiempo",
  web_search: "Buscando en internet",
  player_profile: "Abriendo la ficha",
  find_players: "Buscando jugadores",
  session_details: "Abriendo el entrenamiento",
  game_details: "Abriendo el partido",
  meet_details: "Abriendo la competición",
  team_stats: "Calculando la temporada",
  payments: "Revisando los pagos",
  treasury_overview: "Revisando los cobros",
  announcements: "Leyendo los avisos",
  bookings: "Mirando las reservas",
  tournaments: "Mirando los torneos",
  attendance_report: "Calculando la asistencia",
  members: "Mirando los miembros",
  platform_overview: "Mirando los clubes",
};

const newId = () => crypto.randomUUID();

export function VolcanoPanel({ club, placeName, firstName, suggestions, onClose }: Omit<VolcanoProps, "variant"> & { onClose: () => void }) {
  const [view, setView] = useState<"chat" | "history">("chat");
  const [chat, setChat] = useState<{ id: string; messages: UIMessage[] }>(() => ({ id: newId(), messages: [] }));
  const [history, setHistory] = useState<ChatSummary[] | null>(null);
  const [configured, setConfigured] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const refresh = useCallback(() => {
    startTransition(async () => {
      const r = await listVolcanoChats(club);
      if (r.ok && r.data) {
        setHistory(r.data.chats);
        setConfigured(r.data.configured);
      } else if (!r.ok) setNotice(r.error);
    });
  }, [club]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const startNew = () => {
    setChat({ id: newId(), messages: [] });
    setView("chat");
    setNotice(null);
  };

  const openChat = (id: string) => {
    startTransition(async () => {
      const r = await openVolcanoChat(club, id);
      if (r.ok && r.data) {
        setChat({ id, messages: r.data.messages });
        setView("chat");
        setNotice(null);
      } else if (!r.ok) setNotice(r.error);
    });
  };

  const remove = (id: string | null) => {
    if (id === null && !window.confirm("¿Borrar todas tus conversaciones con Volcano aquí? No se puede deshacer.")) return;
    startTransition(async () => {
      const r = await deleteVolcanoChats(club, id);
      setNotice(r.ok ? (r.message ?? null) : r.error);
      if (r.ok) {
        if (id === null || id === chat.id) setChat({ id: newId(), messages: [] });
        refresh();
      }
    });
  };

  return (
    <>
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-[#ff6a1a]/15">
          <VolcanoIcon size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <SheetTitle className="display text-2xl leading-none text-foreground uppercase">Volcano</SheetTitle>
          <SheetDescription className="truncate text-sm text-muted-foreground">Tu asistente en {placeName}</SheetDescription>
        </div>
        <button
          type="button"
          onClick={() => (view === "history" ? setView("chat") : (setView("history"), refresh()))}
          aria-pressed={view === "history"}
          className="flex size-10 items-center justify-center rounded-full hover:bg-white/10"
          aria-label="Conversaciones guardadas"
          title="Conversaciones guardadas"
        >
          <History aria-hidden className="size-5" />
        </button>
        <button type="button" onClick={startNew} className="flex size-10 items-center justify-center rounded-full hover:bg-white/10" aria-label="Nueva conversación" title="Nueva conversación">
          <Plus aria-hidden className="size-5" />
        </button>
        <button type="button" onClick={onClose} className="flex size-10 items-center justify-center rounded-full hover:bg-white/10" aria-label="Cerrar Volcano">
          <X aria-hidden className="size-5" />
        </button>
      </header>

      {notice ? (
        <p role="status" className="flex items-center justify-between gap-3 border-b border-border bg-white/5 px-4 py-2 text-sm">
          {notice}
          <button type="button" onClick={() => setNotice(null)} aria-label="Cerrar aviso" className="text-muted-foreground hover:text-foreground">
            <X aria-hidden className="size-4" />
          </button>
        </p>
      ) : null}

      {view === "history" ? (
        <HistoryList chats={history} loading={pending} currentId={chat.id} onOpen={openChat} onDelete={remove} />
      ) : (
        <ChatView
          key={chat.id}
          club={club}
          chatId={chat.id}
          initialMessages={chat.messages}
          firstName={firstName}
          placeName={placeName}
          suggestions={suggestions}
          configured={configured}
          onNavigate={onClose}
          onAnswered={refresh}
        />
      )}
    </>
  );
}

function HistoryList({
  chats,
  loading,
  currentId,
  onOpen,
  onDelete,
}: {
  chats: ChatSummary[] | null;
  loading: boolean;
  currentId: string;
  onOpen: (id: string) => void;
  onDelete: (id: string | null) => void;
}) {
  const fmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <h3 className="display mb-3 text-lg tracking-[0.06em] uppercase">Conversaciones</h3>
        {chats === null && loading ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 aria-hidden className="size-4 animate-spin" /> Cargando…
          </p>
        ) : !chats?.length ? (
          <p className="text-muted-foreground">Aún no tienes conversaciones guardadas.</p>
        ) : (
          <ul className="grid gap-1">
            {chats.map((c) => (
              <li key={c.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpen(c.id)}
                  className={cn("min-w-0 flex-1 rounded-lg px-3 py-2 text-left hover:bg-white/5", c.id === currentId && "bg-white/5")}
                >
                  <span className="block truncate font-medium">{c.title}</span>
                  <span className="text-xs text-muted-foreground">{fmt.format(new Date(c.updatedAt))}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(c.id)}
                  className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground"
                  aria-label={`Borrar «${c.title}»`}
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <footer className="grid gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground">
        <p>Se guardan 30 días desde la última vez que las usas. Solo tú puedes verlas.</p>
        {chats?.length ? (
          <button type="button" onClick={() => onDelete(null)} className="justify-self-start font-semibold text-foreground underline underline-offset-2">
            Borrar todas
          </button>
        ) : null}
      </footer>
    </div>
  );
}

function ChatView({
  club,
  chatId,
  initialMessages,
  firstName,
  placeName,
  suggestions,
  configured,
  onNavigate,
  onAnswered,
}: {
  club: string | null;
  chatId: string;
  initialMessages: UIMessage[];
  firstName: string | null;
  placeName: string;
  suggestions: string[];
  configured: boolean;
  onNavigate: () => void;
  onAnswered: () => void;
}) {
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { messages, sendMessage, status, stop, error, clearError } = useChat({
    id: chatId,
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: "/api/volcano",
      // Only the new question travels: the server keeps the history.
      prepareSendMessagesRequest: ({ messages: all, id }) => {
        const last = all[all.length - 1];
        const text = last?.parts.map((p) => (p.type === "text" ? p.text : "")).join("") ?? "";
        return { body: { club, chatId: id, messageId: last?.id, text } };
      },
    }),
    onFinish: () => onAnswered(),
  });
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const send = (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    clearError();
    void sendMessage({ text: q });
    setInput("");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5" aria-live="polite">
        {messages.length === 0 ? (
          <Welcome firstName={firstName} placeName={placeName} suggestions={suggestions} configured={configured} onPick={send} />
        ) : (
          <ol className="grid gap-5">
            {messages.map((m) => (
              <li key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                {m.role === "user" ? (
                  <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#ff6a1a] px-4 py-2.5 whitespace-pre-wrap text-[#0b0b0c]">
                    {m.parts.map((p) => (p.type === "text" ? p.text : "")).join("")}
                  </div>
                ) : (
                  <AssistantMessage message={m} streaming={busy && m.id === messages.at(-1)?.id} onNavigate={onNavigate} />
                )}
              </li>
            ))}
            {status === "submitted" ? (
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 aria-hidden className="size-4 animate-spin text-[#ff6a1a]" /> Pensando…
              </li>
            ) : null}
          </ol>
        )}
        {error ? (
          <p role="alert" className="mt-4 rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm">
            {friendlyError(error)}
          </p>
        ) : null}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="border-t border-border px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-input bg-white/5 p-2 focus-within:border-[#ff6a1a]">
          <label htmlFor="volcano-input" className="sr-only">
            Pregunta a Volcano
          </label>
          <textarea
            id="volcano-input"
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={Math.min(5, Math.max(1, input.split("\n").length))}
            maxLength={2000}
            placeholder="Pregunta lo que quieras…"
            className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-base outline-none placeholder:text-muted-foreground"
          />
          {busy ? (
            <button type="button" onClick={() => stop()} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25" aria-label="Parar la respuesta">
              <Square aria-hidden className="size-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#ff6a1a] text-[#0b0b0c] disabled:opacity-40"
              aria-label="Enviar"
            >
              <ArrowUp aria-hidden className="size-5" />
            </button>
          )}
        </div>
        <p className="mt-2 px-1 text-[0.7rem] leading-snug text-muted-foreground">
          Volcano usa solo lo que tú puedes ver en el club y puede equivocarse: confirma lo importante.
        </p>
      </form>
    </div>
  );
}

function Welcome({
  firstName,
  placeName,
  suggestions,
  configured,
  onPick,
}: {
  firstName: string | null;
  placeName: string;
  suggestions: string[];
  configured: boolean;
  onPick: (q: string) => void;
}) {
  return (
    <div className="grid gap-6 pt-4">
      <div className="grid gap-2">
        <p className="display text-4xl leading-none uppercase">Hola{firstName ? `, ${firstName}` : ""}</p>
        <p className="text-muted-foreground">
          Soy Volcano. Pregúntame lo que necesites de {placeName}: partidos y entrenamientos, dónde es, qué tiempo hará, cuotas, avisos… o cualquier duda de deporte.
        </p>
      </div>
      {!configured ? (
        <p className="rounded-xl border border-border bg-white/5 px-4 py-3 text-sm">Volcano se está terminando de conectar. Muy pronto podrás preguntarle.</p>
      ) : null}
      {suggestions.length ? (
        <ul className="grid gap-2">
          {suggestions.map((s) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => onPick(s)}
                className="w-full rounded-xl border border-border px-4 py-3 text-left text-[0.95rem] transition-colors hover:border-[#ff6a1a]/60 hover:bg-white/5"
              >
                {s}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function AssistantMessage({ message, streaming, onNavigate }: { message: UIMessage; streaming: boolean; onNavigate: () => void }) {
  const sources = message.parts.filter((p) => p.type === "source-url");
  const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
  const working = message.parts
    .filter((p) => p.type.startsWith("tool-") || p.type === "dynamic-tool")
    .map((p) => {
      const part = p as { type: string; toolName?: string; state?: string };
      const name = part.type === "dynamic-tool" ? (part.toolName ?? "") : part.type.slice(5);
      return { name, done: part.state === "output-available" || part.state === "output-error" };
    });
  const active = streaming ? working.filter((w) => !w.done) : [];
  return (
    <div className="flex max-w-[92%] gap-2.5">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#ff6a1a]/15">
        <VolcanoIcon size={17} />
      </span>
      <div className="grid min-w-0 gap-2">
        {active.length ? (
          <ul className="grid gap-1 text-sm text-muted-foreground">
            {[...new Set(active.map((a) => TOOL_WORDS[a.name] ?? "Consultando"))].map((w) => (
              <li key={w} className="flex items-center gap-2">
                <Loader2 aria-hidden className="size-3.5 animate-spin text-[#ff6a1a]" /> {w}…
              </li>
            ))}
          </ul>
        ) : null}
        {text ? <VolcanoMarkdown text={text} onNavigate={onNavigate} /> : null}
        {sources.length ? (
          <ul className="flex flex-wrap gap-1.5 text-xs">
            {sources.slice(0, 6).map((s) => {
              const src = s as { url: string; title?: string };
              let host = src.url;
              try {
                host = new URL(src.url).hostname.replace(/^www\./, "");
              } catch {}
              return (
                <li key={src.url}>
                  <a href={src.url} target="_blank" rel="noopener noreferrer" className="block max-w-56 truncate rounded-full border border-border px-2.5 py-1 text-muted-foreground hover:text-foreground">
                    {src.title || host}
                  </a>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

/** The server sends plain-language messages; network failures get one too. */
function friendlyError(error: Error): string {
  const msg = error.message?.trim();
  if (!msg || msg.startsWith("{") || msg.startsWith("<") || /fetch|network/i.test(msg)) {
    return "No he podido conectar. Revisa tu conexión y vuelve a intentarlo.";
  }
  return msg.length > 300 ? `${msg.slice(0, 300)}…` : msg;
}

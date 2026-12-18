import React, { useState } from "react";
import { User, Terminal, Send, Clock, Mail } from "lucide-react";
import { CpdMessage } from "../../types/aprgitCpd";

interface CpdMessageListProps {
  messages: CpdMessage[];
  threadAuthorEmail?: string;
  activeEmail?: string;
  busy: boolean;
  onSendFollowUp: (content: string) => Promise<void>;
}

const formatTime = (msg: CpdMessage) => {
  if (msg.clientTimestamp) return msg.clientTimestamp;
  try {
    return new Date(msg.createdAt).toLocaleString();
  } catch {
    return msg.createdAt;
  }
};

export const CpdMessageList: React.FC<CpdMessageListProps> = ({
  messages, threadAuthorEmail, activeEmail, busy, onSendFollowUp,
}) => {
  const [draft, setDraft] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || busy) return;
    setDraft("");
    await onSendFollowUp(clean);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {messages.map((m) => {
          const isAgent = m.role === "assistant" || m.role === "system";
          return (
            <div
              key={m.id}
              className={`rounded-2xl p-4 border space-y-2 ${
                isAgent
                  ? "bg-[#141a18] border-emerald-700/40"
                  : "bg-[#18181c] border-amber-600/35"
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap border-b border-white/5 pb-2">
                <div className="flex items-center gap-2 text-xs font-bold flex-wrap">
                  {isAgent ? (
                    <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  )}
                  <span className={isAgent ? "text-emerald-300" : "text-amber-200"}>
                    {m.authorName || (isAgent ? "Asistente de Desarrollo" : "Consulta / Usuario")}
                  </span>
                  {!isAgent && (m.authorEmail || threadAuthorEmail) && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-[10px] font-mono font-semibold text-amber-200">
                      <Mail className="w-3 h-3" />
                      <span>{m.authorEmail || threadAuthorEmail}</span>
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-neutral-400">
                  <Clock className="w-3 h-3" />
                  <span>{formatTime(m)}</span>
                </span>
              </div>
              <div className="text-xs sm:text-[13px] text-neutral-100 leading-relaxed whitespace-pre-wrap font-sans">
                {m.content}
              </div>
            </div>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="pt-2 space-y-2">
        {activeEmail && (
          <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
            <Mail className="w-3 h-3 text-amber-300" />
            <span>Publicando como:</span>
            <span className="font-mono text-amber-200">{activeEmail}</span>
          </div>
        )}
        <textarea
          rows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Escribe otra duda, comentario o indicación en este hilo..."
          className="w-full rounded-xl bg-[#121212] border border-[#2d2d2d] p-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-sky-400"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy || !draft.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-sky-400 hover:bg-sky-300 text-black disabled:opacity-40 transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Agregar al hilo</span>
          </button>
        </div>
      </form>
    </div>
  );
};

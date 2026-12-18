import React from "react";
import { Mail, Clock, ExternalLink } from "lucide-react";
import { CpdMessage, CpdThread } from "../../types/aprgitCpd";

interface CpdGroupedFeedProps {
  threads: CpdThread[];
  authorFilter: string;
  onOpenThread: (threadId: string) => void;
}

export const CpdGroupedFeed: React.FC<CpdGroupedFeedProps> = ({
  threads,
  authorFilter,
  onOpenThread,
}) => {
  const af = authorFilter.trim().toLowerCase();
  const entries: Array<{ thread: CpdThread; message: CpdMessage }> = [];

  for (const t of threads) {
    const msgs = t.messages.filter((m) => {
      if (af === "all") return true;
      if (m.role === "user") {
        return String(m.authorEmail || t.authorEmail || "").trim().toLowerCase() === af;
      }
      return String(t.authorEmail || "").trim().toLowerCase() === af;
    });
    for (const m of msgs) entries.push({ thread: t, message: m });
  }

  entries.sort((a, b) => Date.parse(b.message.createdAt) - Date.parse(a.message.createdAt));

  if (entries.length === 0) {
    return (
      <div className="py-12 text-center text-xs text-neutral-400">
        No hay mensajes registrados para {authorFilter === "all" ? "este filtro" : authorFilter}.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#262626]">
        <span className="text-xs font-bold text-white">
          Mensajes agrupados ({entries.length})
          {authorFilter !== "all" && (
            <span className="ml-2 px-2 py-0.5 rounded-md font-mono text-[11px] bg-sky-500/15 text-sky-300 border border-sky-500/40">
              {authorFilter}
            </span>
          )}
        </span>
      </div>

      {entries.map(({ thread, message }) => {
        const emailLabel = message.role === "user" ? (message.authorEmail || thread.authorEmail) : "";
        return (
          <div
            key={`${thread.id}:${message.id}`}
            className={`rounded-2xl p-4 border space-y-2 ${
              message.role === "user" ? "bg-[#18181c] border-amber-600/35" : "bg-[#141a18] border-emerald-700/40"
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap border-b border-white/5 pb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => onOpenThread(thread.id)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 cursor-pointer"
                >
                  <span>cpd #{thread.threadNumber}</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
                <span className="text-xs font-bold text-white">{thread.title}</span>
                {emailLabel && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono bg-amber-500/15 text-amber-200 border border-amber-500/35">
                    <Mail className="w-3 h-3" />
                    <span>{emailLabel}</span>
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-neutral-400">
                <Clock className="w-3 h-3" />
                <span>{message.clientTimestamp || message.createdAt}</span>
              </span>
            </div>
            <div className="text-xs sm:text-[13px] text-neutral-100 leading-relaxed whitespace-pre-wrap">
              {message.content}
            </div>
          </div>
        );
      })}
    </div>
  );
};

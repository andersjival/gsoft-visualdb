import React from "react";
import { MessageSquareText, Search } from "lucide-react";
import { CpdThread, CpdThreadStatus } from "../../types/aprgitCpd";

interface CpdThreadListProps {
  threads: CpdThread[];
  activeId: string | null;
  statusFilter: "all" | CpdThreadStatus;
  search: string;
  onStatusFilterChange: (s: "all" | CpdThreadStatus) => void;
  onSearchChange: (v: string) => void;
  onSelect: (id: string) => void;
}

const BADGE: Record<CpdThreadStatus, { label: string; cls: string }> = {
  pending: { label: "Pendiente", cls: "bg-[#242424] text-neutral-300 border-[#333]" },
  seen: { label: "Visto", cls: "bg-amber-950/70 text-amber-300 border-amber-600/50" },
  reviewed: { label: "Revisado", cls: "bg-sky-950/70 text-sky-300 border-sky-600/50" },
  approved: { label: "Aprobado", cls: "bg-emerald-950/70 text-emerald-300 border-emerald-600/50" },
};

const FILTERS: Array<{ id: "all" | CpdThreadStatus; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "seen", label: "Visto" },
  { id: "reviewed", label: "Revisado" },
  { id: "approved", label: "Aprobado" },
];

export const CpdThreadList: React.FC<CpdThreadListProps> = ({
  threads,
  activeId,
  statusFilter,
  search,
  onStatusFilterChange,
  onSearchChange,
  onSelect,
}) => (
  <aside className="w-full lg:w-80 shrink-0 bg-[#171717] border border-[#282828] rounded-2xl p-3 space-y-3 flex flex-col max-h-[75vh]">
    <div className="relative">
      <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        type="text"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Buscar hilo, #N o tema..."
        className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#121212] border border-[#2c2c2c] text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-sky-400"
      />
    </div>

    <div className="flex items-center gap-1 flex-wrap">
      {FILTERS.map((f) => (
        <button
          key={f.id}
          type="button"
          onClick={() => onStatusFilterChange(f.id)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
            statusFilter === f.id
              ? "bg-sky-500/20 text-sky-300 border-sky-500/60"
              : "bg-[#1f1f1f] text-neutral-400 border-[#2d2d2d] hover:text-neutral-200"
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>

    <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
      {threads.length === 0 ? (
        <div className="py-10 text-center text-xs text-neutral-500 space-y-2">
          <MessageSquareText className="w-6 h-6 mx-auto opacity-50" />
          <p>No hay hilos en esta vista.</p>
        </div>
      ) : (
        threads.map((t) => {
          const badge = BADGE[t.status] || BADGE.pending;
          const active = t.id === activeId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelect(t.id)}
              className={`w-full text-left p-3 rounded-xl border transition space-y-1.5 cursor-pointer ${
                active
                  ? "bg-[#1e2630] border-sky-400/70 shadow-md"
                  : "bg-[#141414] hover:bg-[#1a1a1a] border-[#262626]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-bold text-sky-300">
                  cpd #{t.threadNumber}
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${badge.cls}`}>
                  {badge.label}
                </span>
              </div>
              <p className="text-xs font-bold text-white line-clamp-2">{t.title}</p>
              {t.authorEmail && (
                <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-[10px] font-mono text-amber-200 max-w-full truncate">
                  {t.authorEmail}
                </div>
              )}
              <div className="flex items-center justify-between text-[10px] text-neutral-400">
                <span className="truncate">{t.projectName || "General"}</span>
                <span>{t.messages.length} msg</span>
              </div>
            </button>
          );
        })
      )}
    </div>
  </aside>
);

import React from "react";
import { Mail, Layers, MessageSquareText } from "lucide-react";
import { CpdAuthorOption } from "../../hooks/useAprgitCpd";

interface CpdAuthorFilterBarProps {
  totalThreads: number;
  authorFilter: string;
  authorOptions: CpdAuthorOption[];
  viewMode: "threads" | "grouped";
  onSelectAuthor: (email: string) => void;
  onChangeViewMode: (mode: "threads" | "grouped") => void;
}

export const CpdAuthorFilterBar: React.FC<CpdAuthorFilterBarProps> = ({
  totalThreads,
  authorFilter,
  authorOptions,
  viewMode,
  onSelectAuthor,
  onChangeViewMode,
}) => (
  <div className="bg-[#171717] border border-[#282828] rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
    <div className="flex items-center gap-1.5 flex-wrap">
      <span className="text-[11px] font-bold text-neutral-400 mr-1 flex items-center gap-1">
        <Mail className="w-3.5 h-3.5 text-amber-300" />
        <span>Cuenta / Publicado por:</span>
      </span>

      <button
        type="button"
        onClick={() => onSelectAuthor("all")}
        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
          authorFilter === "all"
            ? "bg-amber-400/20 text-amber-200 border-amber-400/60"
            : "bg-[#202020] text-neutral-400 border-[#2f2f2f] hover:text-neutral-200"
        }`}
      >
        Todas ({totalThreads})
      </button>

      {authorOptions.map((opt) => {
        const isActive = authorFilter.toLowerCase() === opt.email.toLowerCase();
        return (
          <button
            key={opt.email}
            type="button"
            onClick={() => onSelectAuthor(opt.email)}
            title={`${opt.label} (${opt.email})`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
              isActive
                ? "bg-sky-500/20 text-sky-200 border-sky-400/70 shadow-sm"
                : "bg-[#202020] text-neutral-300 border-[#2f2f2f] hover:border-neutral-500"
            }`}
          >
            <span>{opt.label}</span>
            <span className="font-mono text-[10px] text-amber-300/90">{opt.email}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/40 text-neutral-300">
              {opt.messageCount || opt.threadCount}
            </span>
          </button>
        );
      })}
    </div>

    <div className="flex items-center gap-1 bg-[#121212] p-1 rounded-xl border border-[#282828]">
      <button
        type="button"
        onClick={() => onChangeViewMode("threads")}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
          viewMode === "threads" ? "bg-[#262626] text-white" : "text-neutral-400 hover:text-neutral-200"
        }`}
      >
        <MessageSquareText className="w-3 h-3" />
        <span>Por hilo</span>
      </button>
      <button
        type="button"
        onClick={() => onChangeViewMode("grouped")}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
          viewMode === "grouped" ? "bg-sky-500/20 text-sky-200 border border-sky-500/40" : "text-neutral-400 hover:text-neutral-200"
        }`}
      >
        <Layers className="w-3 h-3" />
        <span>Todos juntos</span>
      </button>
    </div>
  </div>
);

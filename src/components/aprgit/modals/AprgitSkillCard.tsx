import React, { useState } from "react";
import { Copy, Check, Download, Clock } from "lucide-react";

interface AprgitSkillCardProps {
  title: string;
  filename: string;
  content: string;
  updatedAtText: string;
  headerExtra?: React.ReactNode;
}

const triggerDownload = (filename: string, content: string) => {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const AprgitSkillCard: React.FC<AprgitSkillCardProps> = ({
  title,
  filename,
  content,
  updatedAtText,
  headerExtra,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="p-3.5 rounded-xl bg-[#121212] border border-[#2a2a2a] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono font-bold text-xs text-sky-300">{title}</span>
          <span className="px-2 py-0.5 rounded-md bg-[#1d1d1d] border border-[#2f2f2f] font-mono text-[10px] text-neutral-400">
            {filename}
          </span>
        </div>
        {headerExtra}
      </div>

      <textarea
        readOnly
        value={content}
        rows={7}
        aria-label={`Contenido de ${title}`}
        className="w-full p-3 rounded-lg bg-[#0c0c0c] border border-[#262626] font-mono text-[11px] leading-relaxed text-neutral-200 focus:outline-none focus:border-sky-400 resize-y"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral-400">
          <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>Modificado: {updatedAtText}</span>
        </span>
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={() => triggerDownload(filename, content)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1e1e1e] hover:bg-[#282828] text-neutral-100 border border-[#343434] text-xs font-semibold cursor-pointer transition"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Descargar</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-black text-xs font-bold cursor-pointer transition"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "Copiado" : "Copiar"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

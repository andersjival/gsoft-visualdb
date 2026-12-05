import React, { useState, useEffect, useMemo } from "react";
import { Settings, Copy, Check, Download, X } from "lucide-react";
import { AprgitProjectSummary } from "../../../types/aprgit";
import { buildCollaboratorGeminiMd } from "../../../utils/aprgitGeminiTemplate";

interface AprgitGeminiRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: AprgitProjectSummary[];
  selectedProject: AprgitProjectSummary | null;
}

export const AprgitGeminiRulesModal: React.FC<AprgitGeminiRulesModalProps> = ({
  isOpen,
  onClose,
  projects,
  selectedProject
}) => {
  const [targetId, setTargetId] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTargetId(selectedProject?.id || projects[0]?.id || "");
    setCopied(false);
  }, [isOpen, selectedProject, projects]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === targetId) || selectedProject || null,
    [projects, targetId, selectedProject]
  );

  const originUrl =
    typeof window !== "undefined" ? window.location.origin : "https://gsoft-visualdb.pages.dev";

  const rulesText = useMemo(
    () => buildCollaboratorGeminiMd(activeProject, originUrl),
    [activeProject, originUrl]
  );

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(rulesText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([rulesText], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "GEMINI.md";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#171717] border border-[#2d2d2d] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-bold text-white">Reglas para Colaboradores (GEMINI.md)</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-neutral-400">
              Copia o descarga este archivo <code className="text-sky-300">GEMINI.md</code> para que otro colaborador lo pegue en su agente.
            </p>
            {projects.length > 0 && (
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                aria-label="Seleccionar proyecto"
                className="px-2.5 py-1.5 rounded-lg bg-[#121212] border border-[#2f2f2f] text-xs text-white focus:outline-none focus:border-sky-400"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            )}
          </div>

          <textarea
            readOnly
            value={rulesText}
            rows={15}
            aria-label="Contenido de GEMINI.md"
            className="w-full p-3.5 rounded-xl bg-[#121212] border border-[#2c2c2c] font-mono text-[11px] leading-relaxed text-neutral-200 focus:outline-none focus:border-sky-400 resize-y"
          />

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#222] hover:bg-[#2a2a2a] text-neutral-100 border border-[#343434] font-semibold cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Descargar GEMINI.md</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-black font-bold cursor-pointer transition"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "Copiado" : "Copiar reglas"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

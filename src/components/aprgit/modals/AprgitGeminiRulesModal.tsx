import React, { useState, useEffect, useMemo } from "react";
import { Settings, Copy, Check, Download, X, Layers, Clock } from "lucide-react";
import { AprgitProjectSummary } from "../../../types/aprgit";
import { buildCollaboratorGeminiMd } from "../../../utils/aprgitGeminiTemplate";
import { APRGIT_SKILLS } from "../../../utils/aprgitSkillsData";

interface AprgitGeminiRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: AprgitProjectSummary[];
  selectedProject: AprgitProjectSummary | null;
}

type DocTab = "gemini" | "arqmodular" | "verificacion-deploy";

const DOC_UPDATED_AT_FALLBACK = "09/12/2026, 01:17 p. m.";

const formatUpdatedAt = (iso?: string): string => {
  if (!iso) return DOC_UPDATED_AT_FALLBACK;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return DOC_UPDATED_AT_FALLBACK;
  return d.toLocaleString("es-CR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  });
};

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

export const AprgitGeminiRulesModal: React.FC<AprgitGeminiRulesModalProps> = ({
  isOpen, onClose, projects, selectedProject
}) => {
  const [targetId, setTargetId] = useState("");
  const [tab, setTab] = useState<DocTab>("gemini");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTargetId(selectedProject?.id || projects[0]?.id || "");
    setTab("gemini");
    setCopied(false);
  }, [isOpen, selectedProject, projects]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === targetId) || selectedProject || null,
    [projects, targetId, selectedProject]
  );

  const originUrl = typeof window !== "undefined" ? window.location.origin : "https://gsoft-visualdb.pages.dev";
  const geminiText = useMemo(() => buildCollaboratorGeminiMd(activeProject, originUrl), [activeProject, originUrl]);
  const activeSkill = APRGIT_SKILLS.find((s) => s.id === tab);
  const activeContent = activeSkill ? activeSkill.content : geminiText;
  const activeFilename = activeSkill ? activeSkill.filename : "GEMINI.md";
  const lastUpdatedText = useMemo(
    () => formatUpdatedAt(tab === "gemini" ? activeProject?.config?.updatedAt : undefined),
    [tab, activeProject?.config?.updatedAt]
  );

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(activeContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadAllSkills = () => {
    APRGIT_SKILLS.forEach((skill, idx) => {
      setTimeout(() => triggerDownload(skill.filename, skill.content), idx * 180);
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl bg-[#171717] border border-[#2d2d2d] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-bold text-white">Reglas y Skills para Colaboradores</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-3 text-xs overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(["gemini", "arqmodular", "verificacion-deploy"] as DocTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setTab(t); setCopied(false); }}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border cursor-pointer transition ${
                    tab === t ? "bg-sky-400 text-black border-sky-400 font-bold" : "bg-[#121212] text-neutral-300 border-[#2e2e2e] hover:border-neutral-500"
                  }`}
                >
                  {t === "gemini" ? "GEMINI.md" : t}
                </button>
              ))}
            </div>
            {projects.length > 0 && tab === "gemini" && (
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                aria-label="Seleccionar proyecto"
                className="px-2.5 py-1.5 rounded-lg bg-[#121212] border border-[#2f2f2f] text-xs text-white focus:outline-none focus:border-sky-400"
              >
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
          </div>

          <textarea
            readOnly
            value={activeContent}
            rows={15}
            aria-label="Contenido de reglas o skill"
            className="w-full p-3.5 rounded-xl bg-[#121212] border border-[#2c2c2c] font-mono text-[11px] leading-relaxed text-neutral-200 focus:outline-none focus:border-sky-400 resize-y"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral-400">
              <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>Última actualización: {lastUpdatedText}</span>
            </span>
            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={handleDownloadAllSkills}
                title="Descargar arqmodular-SKILL.md y verificacion-deploy-SKILL.md"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#222] hover:bg-[#2a2a2a] text-purple-300 border border-purple-500/40 font-semibold cursor-pointer transition"
              >
                <Layers className="w-3.5 h-3.5" /><span>Skills</span>
              </button>
              <button
                type="button"
                onClick={() => triggerDownload(activeFilename, activeContent)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#222] hover:bg-[#2a2a2a] text-neutral-100 border border-[#343434] font-semibold cursor-pointer transition"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" /><span>Descargar {activeFilename}</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-black font-bold cursor-pointer transition"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copiado" : "Copiar"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

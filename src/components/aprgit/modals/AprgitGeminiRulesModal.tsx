import React, { useState, useEffect, useMemo } from "react";
import { Layers, X } from "lucide-react";
import { AprgitProjectSummary } from "../../../types/aprgit";
import { buildCollaboratorGeminiMd } from "../../../utils/aprgitGeminiTemplate";
import { APRGIT_SKILLS } from "../../../utils/aprgitSkillsData";
import { AprgitSkillCard } from "./AprgitSkillCard";

interface AprgitGeminiRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: AprgitProjectSummary[];
  selectedProject: AprgitProjectSummary | null;
}

const GEMINI_FALLBACK_UPDATED_AT = "2026-12-10T13:25:00-06:00";

const formatUpdatedAt = (iso?: string): string => {
  const d = new Date(iso || GEMINI_FALLBACK_UPDATED_AT);
  if (Number.isNaN(d.getTime())) return GEMINI_FALLBACK_UPDATED_AT;
  return d.toLocaleString("es-CR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

export const AprgitGeminiRulesModal: React.FC<AprgitGeminiRulesModalProps> = ({
  isOpen,
  onClose,
  projects,
  selectedProject,
}) => {
  const [targetId, setTargetId] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setTargetId(selectedProject?.id || projects[0]?.id || "");
  }, [isOpen, selectedProject, projects]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === targetId) || selectedProject || null,
    [projects, targetId, selectedProject]
  );

  const originUrl = typeof window !== "undefined" ? window.location.origin : "https://gsoft-visualdb.pages.dev";
  const geminiText = useMemo(() => buildCollaboratorGeminiMd(activeProject, originUrl), [activeProject, originUrl]);
  const verificacionSkill = APRGIT_SKILLS.find((s) => s.id === "verificacion-deploy");
  const arqmodularSkill = APRGIT_SKILLS.find((s) => s.id === "arqmodular");

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-[#171717] border border-[#2d2d2d] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-bold text-white">Skills y Reglas (GEMINI.md, verificacion-deploy, arqmodular)</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs overflow-y-auto">
          <AprgitSkillCard
            title="GEMINI.md"
            filename="GEMINI.md"
            content={geminiText}
            updatedAtText={formatUpdatedAt(activeProject?.config?.updatedAt || GEMINI_FALLBACK_UPDATED_AT)}
            headerExtra={
              projects.length > 0 ? (
                <select
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  aria-label="Seleccionar proyecto"
                  className="px-2.5 py-1 rounded-lg bg-[#1a1a1a] border border-[#2f2f2f] text-xs text-white focus:outline-none focus:border-sky-400"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : null
            }
          />

          {verificacionSkill && (
            <AprgitSkillCard
              title={verificacionSkill.label}
              filename={verificacionSkill.filename}
              content={verificacionSkill.content}
              updatedAtText={formatUpdatedAt(verificacionSkill.updatedAt)}
            />
          )}

          {arqmodularSkill && (
            <AprgitSkillCard
              title={arqmodularSkill.label}
              filename={arqmodularSkill.filename}
              content={arqmodularSkill.content}
              updatedAtText={formatUpdatedAt(arqmodularSkill.updatedAt)}
            />
          )}
        </div>
      </div>
    </div>
  );
};

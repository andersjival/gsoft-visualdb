import React, { useState, useEffect } from "react";
import { X, FolderKanban } from "lucide-react";
import { AprgitProdTarget, AprgitProjectSummary } from "../../../types/aprgit";

interface AprgitProjectConfigModalProps {
  isOpen: boolean;
  editing: AprgitProjectSummary | null;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    name: string;
    description?: string;
    previewBranch: string;
    previewUrl: string;
    prodTargets: AprgitProdTarget[];
    githubRepo?: string;
  }) => Promise<void>;
}

const parseProdText = (raw: string): AprgitProdTarget[] =>
  raw
    .split(/\r?\n|,/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((entry, idx) => {
      const m = entry.match(/^([a-z0-9_-]+)\s*:\s*(.+)$/i);
      const label = m ? m[1].trim() : idx === 0 ? "v2" : `r${idx + 1}`;
      const rawUrl = m ? m[2].trim() : entry;
      const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      return { label, url };
    });

export const AprgitProjectConfigModal: React.FC<AprgitProjectConfigModalProps> = ({
  isOpen, editing, onClose, onSave
}) => {
  const [name, setName] = useState("");
  const [previewBranch, setPreviewBranch] = useState("pw");
  const [previewUrl, setPreviewUrl] = useState("");
  const [prodText, setProdText] = useState("");
  const [githubRepo, setGithubRepo] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(editing?.name || "");
    setPreviewBranch(editing?.config.previewBranch || "pw");
    setPreviewUrl(editing?.config.previewUrl || "https://pw.byfiocr.com");
    setProdText(editing?.config.prodTargets.map((t) => `${t.label}: ${t.url}`).join("\n") || "v2: https://byfiocr.com\nr2: https://byfio.byfiocr.com");
    setGithubRepo(editing?.config.githubRepo || "");
    setErr(null);
  }, [isOpen, editing]);

  if (!isOpen) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr("El nombre del proyecto es obligatorio.");
    setSaving(true);
    setErr(null);
    try {
      const cleanPrev = previewUrl.trim();
      await onSave({
        id: editing?.id,
        name: name.trim(),
        previewBranch: previewBranch.trim() || "pw",
        previewUrl: /^https?:\/\//i.test(cleanPrev) ? cleanPrev : `https://${cleanPrev}`,
        prodTargets: parseProdText(prodText),
        githubRepo: githubRepo.trim() || undefined
      });
      onClose();
    } catch (e: any) {
      setErr(e.message || "Error al guardar proyecto");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#171717] border border-[#2d2d2d] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-bold text-white">{editing ? `Entornos: ${editing.name}` : "Nuevo proyecto Aprgit"}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-3">
          {err && <div className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800/50 p-2 rounded-lg">{err}</div>}
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1">Nombre del proyecto (sincroniza con BD-Visual)</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: BYFIO" className="w-full px-3 py-2 bg-[#121212] border border-[#2e2e2e] rounded-xl text-xs text-white focus:outline-none focus:border-sky-400" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1">Rama prueba</label>
              <input value={previewBranch} onChange={(e) => setPreviewBranch(e.target.value)} placeholder="pw" className="w-full px-3 py-2 bg-[#121212] border border-[#2e2e2e] rounded-xl text-xs text-white" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-neutral-300 mb-1">URL Sitio de pruebas</label>
              <input value={previewUrl} onChange={(e) => setPreviewUrl(e.target.value)} placeholder="https://pw.byfiocr.com" className="w-full px-3 py-2 bg-[#121212] border border-[#2e2e2e] rounded-xl text-xs text-white" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1">Sitios de producción (uno por línea, formato `etiqueta: url`)</label>
            <textarea rows={2} value={prodText} onChange={(e) => setProdText(e.target.value)} className="w-full px-3 py-2 bg-[#121212] border border-[#2e2e2e] rounded-xl text-xs text-white font-mono resize-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1">Repo GitHub (opcional)</label>
            <input value={githubRepo} onChange={(e) => setGithubRepo(e.target.value)} placeholder="andersjival/byfio" className="w-full px-3 py-2 bg-[#121212] border border-[#2e2e2e] rounded-xl text-xs text-white font-mono" />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[#262626] flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg text-xs bg-[#222] text-neutral-300 cursor-pointer">Cancelar</button>
          <button type="submit" disabled={saving} className="px-4 py-1.5 rounded-lg text-xs font-bold bg-sky-400 hover:bg-sky-300 text-black cursor-pointer disabled:opacity-50">
            {saving ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </div>
  );
};

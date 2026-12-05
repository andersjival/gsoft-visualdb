import React, { useState } from "react";
import { Plus, X } from "lucide-react";

interface AprgitChangeModalProps {
  isOpen: boolean;
  defaultBranch?: string;
  onClose: () => void;
  onCreate: (payload: { title: string; commitSha?: string; branch: string; description?: string }) => Promise<void>;
}

export const AprgitChangeModal: React.FC<AprgitChangeModalProps> = ({
  isOpen, defaultBranch = "pw", onClose, onCreate
}) => {
  const [title, setTitle] = useState("");
  const [commitSha, setCommitSha] = useState("");
  const [branch, setBranch] = useState(defaultBranch);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onCreate({
        title: title.trim(),
        commitSha: commitSha.trim() || undefined,
        branch: branch.trim() || "pw",
        description: description.trim() || undefined
      });
      setTitle(""); setCommitSha(""); setDescription("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#171717] border border-[#2d2d2d] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between">
          <div className="flex items-center gap-2"><Plus className="w-4 h-4 text-sky-400" /><h3 className="text-sm font-bold text-white">Registrar cambio</h3></div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1">Nombre del cambio</label>
            <input required autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej: Eliminación BL lista negra de usuarios" className="w-full px-3 py-2 bg-[#121212] border border-[#2e2e2e] rounded-xl text-xs text-white focus:outline-none focus:border-sky-400" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1">Commit SHA (opcional)</label>
              <input value={commitSha} onChange={(e) => setCommitSha(e.target.value)} placeholder="b86fa2ea" className="w-full px-3 py-2 bg-[#121212] border border-[#2e2e2e] rounded-xl text-xs text-white font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1">Rama</label>
              <input value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="pw" className="w-full px-3 py-2 bg-[#121212] border border-[#2e2e2e] rounded-xl text-xs text-white font-mono" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1">Detalle (opcional)</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Resumen corto del cambio..." className="w-full px-3 py-2 bg-[#121212] border border-[#2e2e2e] rounded-xl text-xs text-white" />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[#262626] flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg text-xs bg-[#222] text-neutral-300 cursor-pointer">Cancelar</button>
          <button type="submit" disabled={saving} className="px-4 py-1.5 rounded-lg text-xs font-bold bg-sky-400 hover:bg-sky-300 text-black cursor-pointer disabled:opacity-50">
            {saving ? "Guardando..." : "Agregar cambio"}
          </button>
        </div>
      </form>
    </div>
  );
};

import React, { useState } from "react";
import { CheckCheck, X } from "lucide-react";

interface AprgitBatchConfirmModalProps {
  count: number | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export const AprgitBatchConfirmModal: React.FC<AprgitBatchConfirmModalProps> = ({ count, onClose, onConfirm }) => {
  const [saving, setSaving] = useState(false);
  if (!count || count <= 0) return null;

  const handleYes = async () => {
    setSaving(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-[#171717] border border-emerald-700/50 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-400">
            <CheckCheck className="w-4 h-4" />
            <h3 className="text-sm font-bold text-white">Aprobar cambios revisados</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5">
          <p className="text-sm text-neutral-200 leading-relaxed">
            ¿Quieres aprobar los <strong className="text-emerald-300">{count}</strong> cambios revisados?
          </p>
          <p className="text-xs text-neutral-400 mt-1.5">
            Todos pasarán a estado <strong>Aprobado</strong> para subirlos juntos a producción.
          </p>
        </div>

        <div className="px-5 py-3 border-t border-[#262626] flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg text-xs bg-[#222] text-neutral-300 hover:bg-[#2a2a2a] cursor-pointer">Cancelar</button>
          <button type="button" disabled={saving} onClick={handleYes} className="px-5 py-1.5 rounded-lg text-xs font-bold bg-emerald-400 hover:bg-emerald-300 text-black cursor-pointer disabled:opacity-50">
            {saving ? "Aprobando..." : "Sí"}
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from "react";
import { XCircle, X } from "lucide-react";
import { AprgitChangeItem } from "../../../types/aprgit";

interface AprgitRejectModalProps {
  item: AprgitChangeItem | null;
  onClose: () => void;
  onConfirm: (comment: string) => Promise<void>;
}

export const AprgitRejectModal: React.FC<AprgitRejectModalProps> = ({ item, onClose, onConfirm }) => {
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setComment(item.rejectionComment || "");
      setErr(null);
    }
  }, [item]);

  if (!item) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return setErr("Escribe el motivo del rechazo.");
    setSaving(true);
    setErr(null);
    try {
      await onConfirm(comment.trim());
      onClose();
    } catch (e: any) {
      setErr(e.message || "Error al rechazar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#171717] border border-rose-800/50 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between">
          <div className="flex items-center gap-2 text-rose-300">
            <XCircle className="w-4 h-4" />
            <h3 className="text-sm font-bold text-white">Rechazar cambio</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs text-neutral-300">
            Cambio: <strong className="text-white">{item.title}</strong>
          </p>
          {err && <div className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800/50 p-2 rounded-lg">{err}</div>}
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1">Comentario explicando por qué se rechaza</label>
            <textarea
              rows={3}
              autoFocus
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Ej: En móvil el botón queda cortado y no guarda en D1..."
              className="w-full px-3 py-2 bg-[#121212] border border-[#2e2e2e] rounded-xl text-xs text-white focus:outline-none focus:border-rose-400 resize-none"
            />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[#262626] flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg text-xs bg-[#222] text-neutral-300 hover:bg-[#2a2a2a] cursor-pointer">Cancelar</button>
          <button type="submit" disabled={saving} className="px-4 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50">
            {saving ? "Guardando..." : "Confirmar Rechazo"}
          </button>
        </div>
      </form>
    </div>
  );
};

import React, { useState } from "react";
import { AlertTriangle, ChevronDown, Database, Undo2, X } from "lucide-react";
import { AprgitChangeItem, AprgitDbImpactSummary } from "../../../types/aprgit";

interface AprgitRollbackModalProps {
  state: { item: AprgitChangeItem; impact: AprgitDbImpactSummary; canRestoreD1: boolean } | null;
  onClose: () => void;
  onConfirm: (opts: { restoreDb: boolean }) => Promise<void>;
}

export const AprgitRollbackModal: React.FC<AprgitRollbackModalProps> = ({ state, onClose, onConfirm }) => {
  const [showDetails, setShowDetails] = useState(false);
  const [busyMode, setBusyMode] = useState<"code" | "db" | null>(null);
  if (!state) return null;

  const { item, impact, canRestoreD1 } = state;
  const isDestructive = impact.level === "destructive";
  const items = impact.items || [];

  const run = async (restoreDb: boolean) => {
    setBusyMode(restoreDb ? "db" : "code");
    try {
      await onConfirm({ restoreDb });
      onClose();
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg bg-[#171717] border rounded-2xl shadow-2xl overflow-hidden ${isDestructive ? "border-rose-700/60" : "border-amber-600/60"}`}>
        <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between">
          <div className={`flex items-center gap-2 ${isDestructive ? "text-rose-400" : "text-amber-300"}`}>
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <h3 className="text-sm font-bold text-white">Aviso de impacto en Base de Datos</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <p className="text-neutral-200 leading-relaxed">
            El cambio <strong className="text-white">{item.title}</strong> incluye operaciones de base de datos (<strong>{isDestructive ? "destructivas" : "aditivas"}</strong>):
          </p>
          <ul className="space-y-1 bg-[#121212] border border-[#2a2a2a] rounded-xl p-3 text-neutral-300">
            {items.length > 0 ? items.slice(0, 4).map((op, i) => (
              <li key={i} className="flex items-center gap-2 font-mono text-[11px]">
                <Database className={`w-3 h-3 shrink-0 ${op.kind === "destructive" ? "text-rose-400" : "text-cyan-400"}`} />
                <span className="truncate">{op.statement}</span>
              </li>
            )) : <li className="text-neutral-400">{impact.summary || "Cambios detectados en esquema D1."}</li>}
            {items.length > 4 && <li className="text-[11px] text-neutral-500">...y {items.length - 4} operación(es) más</li>}
          </ul>

          <p className={`p-2.5 rounded-lg border text-[11px] leading-relaxed ${isDestructive ? "bg-rose-950/40 border-rose-800/50 text-rose-200" : "bg-cyan-950/30 border-cyan-800/40 text-cyan-200"}`}>
            {isDestructive
              ? "Si restauras D1 (Time Travel), los registros creados después de la subida se perderán. Si el código anterior es compatible, puedes revertir solo código."
              : "Estándar Expand & Contract: este cambio solo agregó tablas/columnas nuevas. Revertir solo el código es seguro y conserva todos los datos."}
          </p>

          <button type="button" onClick={() => setShowDetails((v) => !v)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 hover:text-sky-200 cursor-pointer">
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showDetails ? "rotate-180" : ""}`} />
            <span>{showDetails ? "Ocultar detalles" : "Ver detalles"}</span>
          </button>

          {showDetails && (
            <div className="max-h-36 overflow-y-auto bg-[#111] border border-[#262626] rounded-xl p-2.5 space-y-1 font-mono text-[10px] text-neutral-400">
              {items.map((op, i) => <div key={i}>{op.file}: {op.statement}</div>)}
              {impact.tables?.length ? <div className="text-neutral-300 pt-1">Tablas: {impact.tables.join(", ")}</div> : null}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#262626] flex flex-wrap items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg text-xs bg-[#222] text-neutral-300 hover:bg-[#2a2a2a] cursor-pointer">Cancelar</button>
          <button type="button" disabled={busyMode !== null} onClick={() => run(false)} className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-400 hover:bg-emerald-300 text-black cursor-pointer disabled:opacity-50">
            <Undo2 className="w-3.5 h-3.5" />
            <span>{busyMode === "code" ? "Revirtiendo..." : isDestructive ? "Solo revertir código" : "Aceptar (Solo código)"}</span>
          </button>
          {canRestoreD1 && isDestructive && (
            <button type="button" disabled={busyMode !== null} onClick={() => run(true)} className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-rose-500 hover:bg-rose-400 text-white cursor-pointer disabled:opacity-50">
              <Database className="w-3.5 h-3.5" />
              <span>{busyMode === "db" ? "Restaurando..." : "Aceptar (Código + BD)"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

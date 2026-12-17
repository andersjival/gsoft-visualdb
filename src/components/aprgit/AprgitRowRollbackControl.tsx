import React from "react";
import { Database, Undo2 } from "lucide-react";
import { AprgitChangeItem } from "../../types/aprgit";

interface AprgitRowRollbackControlProps {
  item: AprgitChangeItem;
  busy: boolean;
  onRequestRollback: () => void;
}

export const AprgitRowDbBadge: React.FC<{ item: AprgitChangeItem }> = ({ item }) => {
  if (!item.dbImpact || item.dbImpact === "none") return null;
  const isDest = item.dbImpact === "destructive";
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
        isDest ? "bg-rose-950/60 text-rose-300 border-rose-600/50" : "bg-cyan-950/60 text-cyan-300 border-cyan-600/50"
      }`}
      title={item.dbImpactSummary?.summary || (isDest ? "Cambio destructivo en base de datos" : "Cambio aditivo en base de datos")}
    >
      <Database className="w-2.5 h-2.5" />
      <span>{isDest ? "BD: Destructivo" : "BD: Aditivo"}</span>
    </span>
  );
};

export const AprgitRowRollbackButton: React.FC<AprgitRowRollbackControlProps> = ({
  item,
  busy,
  onRequestRollback
}) => {
  if (item.status !== "uploaded") return null;
  if (item.revertedAt) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border bg-amber-950/60 text-amber-300 border-amber-600/50"
        title={`Revertido por ${item.revertedBy || "usuario"}${item.revertedCommitSha ? ` (${item.revertedCommitSha})` : ""}`}
      >
        <Undo2 className="w-3 h-3" />
        <span>Revertido{item.revertedCommitSha ? ` · ${item.revertedCommitSha.slice(0, 7)}` : ""}</span>
      </span>
    );
  }
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onRequestRollback}
      title="Revertir este despliegue en producción al instante"
      className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer disabled:opacity-50 bg-rose-950/40 hover:bg-rose-900/60 text-rose-200 border-rose-700/60"
    >
      <Undo2 className="w-3 h-3" />
      <span>Deshacer subida</span>
    </button>
  );
};

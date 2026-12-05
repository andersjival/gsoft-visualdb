import React from "react";
import { Eye, Check, XCircle, UploadCloud, CornerDownRight, Trash2 } from "lucide-react";
import { AprgitChangeItem, AprgitChangeStatus } from "../../types/aprgit";

interface AprgitChangeRowProps {
  item: AprgitChangeItem;
  isChild?: boolean;
  busy: boolean;
  onSetStatus: (status: AprgitChangeStatus) => void;
  onRequestReject: () => void;
  onDelete: () => void;
}

const STATUS_BADGE: Record<AprgitChangeStatus, { label: string; cls: string }> = {
  pending: { label: "Pendiente", cls: "bg-[#242424] text-neutral-300 border-[#333]" },
  reviewed: { label: "Revisado", cls: "bg-sky-950/70 text-sky-300 border-sky-700/60" },
  approved: { label: "Aprobado", cls: "bg-emerald-950/70 text-emerald-300 border-emerald-700/60" },
  rejected: { label: "Rechazado", cls: "bg-rose-950/70 text-rose-300 border-rose-700/60" },
  uploaded: { label: "Subido", cls: "bg-purple-950/70 text-purple-300 border-purple-700/60" }
};

export const AprgitChangeRow: React.FC<AprgitChangeRowProps> = ({
  item, isChild = false, busy, onSetStatus, onRequestReject, onDelete
}) => {
  const badge = STATUS_BADGE[item.status] || STATUS_BADGE.pending;
  const rowBg = isChild
    ? "ml-5 sm:ml-8 bg-[#1a1829] border-indigo-500/40 border-l-4 border-l-indigo-400"
    : item.status === "rejected"
      ? "bg-[#1b1416] border-rose-800/50"
      : "bg-[#171717] border-[#282828]";

  const btnCls = (active: boolean, activeCls: string) =>
    `flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer disabled:opacity-50 ${
      active ? activeCls : "bg-[#202020] hover:bg-[#282828] text-neutral-300 border-[#2f2f2f]"
    }`;

  return (
    <div className={`p-3.5 rounded-xl border transition space-y-2 ${rowBg}`}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            {isChild && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                <CornerDownRight className="w-3 h-3" /> Corrección
              </span>
            )}
            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${badge.cls}`}>{badge.label}</span>
            <span className="font-semibold text-sm text-white break-words">{item.title}</span>
            {item.commitSha && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#222] text-neutral-400 border border-[#303030]">
                {item.commitSha.slice(0, 8)}
              </span>
            )}
          </div>
          {item.description && <p className="text-xs text-neutral-400">{item.description}</p>}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <button type="button" disabled={busy} onClick={() => onSetStatus("reviewed")} className={btnCls(item.status === "reviewed", "bg-sky-500/20 text-sky-300 border-sky-500/60")}>
            <Eye className="w-3.5 h-3.5" /><span>Revisado</span>
          </button>
          <button type="button" disabled={busy} onClick={() => onSetStatus("approved")} className={btnCls(item.status === "approved", "bg-emerald-500/20 text-emerald-300 border-emerald-500/60")}>
            <Check className="w-3.5 h-3.5" /><span>Aprobado</span>
          </button>
          <button type="button" disabled={busy} onClick={onRequestReject} className={btnCls(item.status === "rejected", "bg-rose-500/20 text-rose-300 border-rose-500/60")}>
            <XCircle className="w-3.5 h-3.5" /><span>Rechazado</span>
          </button>
          <button type="button" disabled={busy} onClick={() => onSetStatus("uploaded")} className={btnCls(item.status === "uploaded", "bg-purple-500/20 text-purple-300 border-purple-500/60")}>
            <UploadCloud className="w-3.5 h-3.5" /><span>Subido</span>
          </button>
          <button type="button" disabled={busy} onClick={onDelete} title="Eliminar" className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-400 hover:bg-rose-950/30 transition cursor-pointer">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {item.status === "rejected" && item.rejectionComment && (
        <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/50 text-xs text-rose-200">
          <strong className="text-rose-300">Motivo de rechazo:</strong> {item.rejectionComment}
        </div>
      )}
    </div>
  );
};

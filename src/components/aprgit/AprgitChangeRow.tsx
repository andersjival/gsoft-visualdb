import React, { useState } from "react";
import { Bot, Eye, XCircle, UploadCloud, CornerDownRight, Trash2, Mail, Clock, ChevronDown, RefreshCw, Terminal, Rocket } from "lucide-react";
import { AprgitChangeItem, AprgitChangeStatus } from "../../types/aprgit";
import { AprgitApproveButton } from "./AprgitApproveButton";
import { AprgitRowDbBadge, AprgitRowRollbackButton } from "./AprgitRowRollbackControl";

interface AprgitChangeRowProps {
  item: AprgitChangeItem;
  fallbackEmail: string;
  requestNumber: number;
  isChild?: boolean;
  busy: boolean;
  deployActive?: boolean;
  onSetStatus: (status: AprgitChangeStatus) => void;
  onRequestReject: () => void;
  onRequestRollback: () => void;
  onViewLog: () => void;
  onDelete: () => void;
}

const STATUS_BADGE: Record<AprgitChangeStatus, { label: string; cls: string }> = {
  pending: { label: "Pendiente", cls: "bg-[#242424] text-neutral-300 border-[#333]" },
  reviewed: { label: "Revisado", cls: "bg-sky-950/70 text-sky-300 border-sky-700/60" },
  approved: { label: "Aprobado", cls: "bg-emerald-950/70 text-emerald-300 border-emerald-700/60" },
  rejected: { label: "Rechazado", cls: "bg-rose-950/70 text-rose-300 border-rose-700/60" },
  uploaded: { label: "Subido", cls: "bg-purple-950/70 text-purple-300 border-purple-700/60" }
};

const formatFallbackTime = (iso?: string) => {
  if (!iso) return "";
  try { return new Date(iso).toLocaleString(); } catch { return iso; }
};

export const AprgitChangeRow: React.FC<AprgitChangeRowProps> = ({
  item, fallbackEmail, requestNumber, isChild = false, busy, deployActive = false, onSetStatus, onRequestReject, onRequestRollback, onViewLog, onDelete
}) => {
  const [descOpen, setDescOpen] = useState(false);
  const badge = STATUS_BADGE[item.status] || STATUS_BADGE.pending;
  const authorLabel = item.authorEmail || fallbackEmail;
  const computerTime = item.clientTimestamp || formatFallbackTime(item.createdAt);

  const rowBg = isChild
    ? "ml-5 sm:ml-8 bg-[#1a1829] border-indigo-500/40 border-l-4 border-l-indigo-400"
    : item.status === "rejected"
      ? "bg-[#1b1416] border-rose-800/50"
      : "bg-[#171717] border-[#282828]";

  const btnCls = (active: boolean, activeCls: string) =>
    `flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer disabled:opacity-50 ${
      active ? activeCls : "bg-[#202020] hover:bg-[#282828] text-neutral-300 border-[#2f2f2f]"
    }`;

  return (
    <div className={`p-3 rounded-xl border transition space-y-1.5 ${rowBg}`}>
      <div className="flex items-center justify-between gap-2 flex-wrap pb-1.5 border-b border-[#242424]">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center justify-center min-w-[26px] px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-sky-500/20 text-sky-300 border border-sky-400/40" title={`Solicitud #${requestNumber}`}>
            #{requestNumber}
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-300">
            {item.agentName ? <Bot className="w-3 h-3 text-cyan-300 shrink-0" /> : <Mail className="w-2.5 h-2.5 shrink-0" />}
            <span className={item.agentName ? "text-cyan-300 font-semibold" : ""}>
              {item.agentName ? `Agente IA · ${item.agentName}` : authorLabel}
            </span>
          </span>
          {computerTime && (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-neutral-400">
              <Clock className="w-3 h-3 text-neutral-500 shrink-0" />
              <span>{computerTime}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          {item.deployTarget ? (
            <span
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border bg-cyan-950/60 text-cyan-300 border-cyan-500/50"
              title={`Envío directo a ${item.deployTarget} sin pasar por revisión en pw`}
            >
              <Rocket className="w-3 h-3 shrink-0" />
              <span>Directo a: {item.deployTarget}</span>
            </span>
          ) : (
            <button type="button" disabled={busy} onClick={() => onSetStatus("reviewed")} className={btnCls(item.status === "reviewed", "bg-sky-500/20 text-sky-300 border-sky-500/60")}>
              <Eye className="w-3 h-3" /><span>Revisado</span>
            </button>
          )}
          <AprgitApproveButton item={item} busy={busy} onApprove={() => onSetStatus("approved")} />
          <button type="button" disabled={busy} onClick={onRequestReject} className={btnCls(item.status === "rejected", "bg-rose-500/20 text-rose-300 border-rose-500/60")}>
            <XCircle className="w-3 h-3" /><span>Rechazado</span>
          </button>
          <button type="button" disabled={busy} onClick={() => onSetStatus("uploaded")} className={btnCls(item.status === "uploaded", "bg-purple-500/20 text-purple-300 border-purple-500/60")}>
            <UploadCloud className="w-3 h-3" /><span>Subido</span>
          </button>
          <AprgitRowRollbackButton item={item} busy={busy} onRequestRollback={onRequestRollback} />
          <button type="button" onClick={onViewLog} title="Ver log de subida en directo" className={btnCls(deployActive && item.status === "approved", "bg-cyan-500/20 text-cyan-300 border-cyan-500/60")}>
            {deployActive && item.status === "approved" ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Terminal className="w-3 h-3" />}<span>Ver log</span>
          </button>
          <button type="button" disabled={busy} onClick={onDelete} title="Eliminar" className="p-1 rounded-lg text-neutral-500 hover:text-rose-400 hover:bg-rose-950/30 transition cursor-pointer">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button type="button" disabled={!item.description} onClick={() => item.description && setDescOpen((v) => !v)} className={`flex items-center gap-2 flex-wrap min-w-0 text-left ${item.description ? "cursor-pointer group" : "cursor-default"}`} title={item.description ? (descOpen ? "Ocultar descripción" : "Ver descripción") : undefined}>
          {isChild && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <CornerDownRight className="w-3 h-3" /> Corrección
            </span>
          )}
          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${badge.cls}`}>{badge.label}</span>
          <AprgitRowDbBadge item={item} />
          {deployActive && item.status === "approved" && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-sky-950/70 text-sky-300 border border-sky-500/40"><RefreshCw className="w-2.5 h-2.5 animate-spin" />Subiendo (Git)...</span>
          )}
          <span className="font-semibold text-sm text-white break-words group-hover:text-sky-200 transition-colors">{item.title}</span>
          {item.commitSha && (
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#222] text-neutral-400 border border-[#303030]" title="Commit registrado del cambio">
              {item.commitSha.slice(0, 8)}
            </span>
          )}
          {item.uploadedCommitSha && item.uploadedCommitSha.slice(0, 8) !== item.commitSha?.slice(0, 8) && (
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-950/50 text-purple-300 border border-purple-700/50" title="Commit real en producción">
              prod: {item.uploadedCommitSha.slice(0, 8)}
            </span>
          )}
          {item.description && (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-neutral-400 group-hover:text-sky-300 transition-colors">
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${descOpen ? "rotate-180 text-sky-400" : ""}`} />
              <span>{descOpen ? "Ocultar" : "Detalle"}</span>
            </span>
          )}
        </button>

        {item.lastActionBy && (
          <span className="text-[10px] text-neutral-500 font-mono shrink-0">
            Última acción: {item.lastActionBy}{item.lastActionClientTimestamp ? ` · ${item.lastActionClientTimestamp}` : ""}
          </span>
        )}
      </div>

      {item.description && descOpen && (
        <p className="text-xs text-neutral-400 pt-1.5 border-t border-[#222] leading-relaxed">{item.description}</p>
      )}

      {item.status === "rejected" && item.rejectionComment && (
        <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/50 text-xs text-rose-200">
          <strong className="text-rose-300">Motivo de rechazo:</strong> {item.rejectionComment}
        </div>
      )}
    </div>
  );
};

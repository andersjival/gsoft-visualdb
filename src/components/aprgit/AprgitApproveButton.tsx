import React from "react";
import { Bot, Check, User, Mail, Clock } from "lucide-react";
import { AprgitChangeItem } from "../../types/aprgit";
import { resolveUserDisplayName } from "../../services/auth";

interface AprgitApproveButtonProps {
  item: AprgitChangeItem;
  busy: boolean;
  onApprove: () => void;
}

function formatApprovedTime(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export const AprgitApproveButton: React.FC<AprgitApproveButtonProps> = ({ item, busy, onApprove }) => {
  const isApproved =
    item.status === "approved" ||
    (item.status === "uploaded" && Boolean(item.approvedAt || item.approvedBy));

  const approverEmail = item.approvedBy || (isApproved ? item.lastActionBy : undefined) || "";
  const isAgentApproval = Boolean(item.agentName) || approverEmail.startsWith("agent:");
  const approverName =
    item.approvedByName ||
    (item.agentName ? `Agente IA (${item.agentName})` : approverEmail ? resolveUserDisplayName(approverEmail) : "");
  const approvedTime = item.approvedClientTimestamp || formatApprovedTime(item.approvedAt);

  return (
    <div className="relative inline-flex group/approve">
      <button
        type="button"
        disabled={busy}
        onClick={onApprove}
        className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer disabled:opacity-50 ${
          isApproved
            ? "bg-emerald-500/20 hover:bg-emerald-500/25 text-emerald-400 border-emerald-500/60"
            : "bg-[#202020] hover:bg-[#282828] text-neutral-300 border-[#2f2f2f]"
        }`}
      >
        {isApproved && isAgentApproval ? (
          <Bot className="w-3 h-3 text-cyan-300 stroke-[2.2]" />
        ) : (
          <Check className={`w-3 h-3 ${isApproved ? "text-emerald-400 stroke-[2.5]" : ""}`} />
        )}
        <span className={isApproved ? "text-emerald-400" : ""}>
          {isApproved && isAgentApproval ? "Aprobado: Agente IA" : "Aprobado"}
        </span>
      </button>

      {isApproved && (
        <div
          role="tooltip"
          className="pointer-events-none opacity-0 invisible group-hover/approve:opacity-100 group-hover/approve:visible group-focus-within/approve:opacity-100 group-focus-within/approve:visible transition-all duration-150 absolute top-full right-0 mt-1.5 z-40 w-max min-w-[215px] max-w-[295px] p-2.5 rounded-xl bg-[#111815] border border-emerald-500/50 shadow-2xl text-left space-y-1"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
            {isAgentApproval ? <Bot className="w-3 h-3 text-cyan-300 shrink-0" /> : <Check className="w-3 h-3 stroke-[2.5] shrink-0" />}
            <span>{isAgentApproval ? "Auto-aprobado por agente" : "Aprobado por"}</span>
          </div>
          {approverName && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
              {isAgentApproval ? <Bot className="w-3 h-3 text-cyan-300 shrink-0" /> : <User className="w-3 h-3 text-emerald-300 shrink-0" />}
              <span className="truncate">{approverName}</span>
            </div>
          )}
          {approverEmail ? (
            <div className="flex items-center gap-1.5 text-[11px] text-amber-300 font-medium">
              <Mail className="w-3 h-3 shrink-0" />
              <span className="truncate">{approverEmail}</span>
            </div>
          ) : (
            !approverName && (
              <div className="text-[11px] text-neutral-300">Cuenta no registrada</div>
            )
          )}
          {approvedTime && (
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-neutral-400 pt-1 border-t border-emerald-500/20">
              <Clock className="w-2.5 h-2.5 shrink-0" />
              <span>{approvedTime}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

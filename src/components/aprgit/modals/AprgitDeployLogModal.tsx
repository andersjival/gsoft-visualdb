import React from "react";
import { Terminal, X, RefreshCw, ExternalLink, CheckCircle2, XCircle, Clock } from "lucide-react";
import { AprgitChangeItem } from "../../../types/aprgit";
import { formatStepDuration, useAprgitDeployLog } from "../../../hooks/useAprgitDeployLog";

interface AprgitDeployLogModalProps {
  projectId: string | null;
  item: AprgitChangeItem | null;
  onClose: () => void;
}

export const AprgitDeployLogModal: React.FC<AprgitDeployLogModalProps> = ({ projectId, item, onClose }) => {
  const { snapshot, loading, error, isLive, refresh } = useAprgitDeployLog(projectId, Boolean(item), item?.status);
  if (!item) return null;

  const run = snapshot?.run;
  const steps = (run?.jobs || []).flatMap((j) => j.steps);
  const actionsUrl = run?.htmlUrl || (snapshot?.repo ? `https://github.com/${snapshot.repo}/actions` : "");
  const isFailed = run?.status === "completed" && run.conclusion && run.conclusion !== "success";
  const isDoneOk = run?.status === "completed" && run.conclusion === "success";
  const isStaleQueue = Boolean(run?.staleQueue);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl max-h-[86vh] flex flex-col bg-[#171717] border border-[#2f2f2f] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Terminal className="w-4 h-4 text-cyan-400 shrink-0" />
            <h3 className="text-sm font-bold text-white truncate">Log de subida en directo — {item.title}</h3>
            {run?.runNumber && <span className="px-1.5 py-0.5 rounded bg-[#222] text-neutral-300 font-mono text-[11px]">#{run.runNumber}</span>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {actionsUrl && (
              <a href={actionsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#222] hover:bg-[#2a2a2a] text-cyan-300 border border-[#333]">
                <span>GitHub</span><ExternalLink className="w-3 h-3" />
              </a>
            )}
            <button type="button" onClick={refresh} disabled={loading} title="Actualizar log" className="p-1.5 rounded-lg bg-[#222] hover:bg-[#2a2a2a] text-neutral-300 border border-[#333] cursor-pointer">
              <RefreshCw className={`w-3.5 h-3.5 ${loading || isLive ? "animate-spin text-cyan-400" : ""}`} />
            </button>
            <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
        </div>

        <div className="px-5 py-2.5 bg-[#131313] border-b border-[#242424] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            {isLive && !isStaleQueue ? (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-cyan-950/70 text-cyan-300 border border-cyan-600/50 font-semibold">
                <RefreshCw className="w-3 h-3 animate-spin" />
                {run?.status === "in_progress" ? "Subiendo en vivo..." : "En cola / esperando runner..."}
              </span>
            ) : isStaleQueue ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-950/70 text-amber-300 border border-amber-700/60 font-semibold">
                <Clock className="w-3 h-3" /> En cola &gt;10 min (posible caída de GitHub)
              </span>
            ) : isDoneOk ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/70 text-emerald-300 border border-emerald-700/60 font-semibold">
                <CheckCircle2 className="w-3 h-3" /> Subida completada
              </span>
            ) : isFailed ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-950/70 text-rose-300 border border-rose-700/60 font-semibold">
                <XCircle className="w-3 h-3" /> Falló ({run?.conclusion})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#222] text-neutral-300 border border-[#333]">
                <Clock className="w-3 h-3" /> {run ? run.status : "Sin corrida activa"}
              </span>
            )}
            <span className="font-mono text-[11px] text-neutral-400">rama: {item.branch}{item.commitSha ? ` · ${item.commitSha.slice(0, 8)}` : ""}</span>
          </div>
          {isLive && <span className="text-[11px] text-cyan-400 font-mono">Actualización automática c/ 2s</span>}
        </div>

        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {error && <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-800/50 text-xs text-rose-200">{error}</div>}
          {!error && snapshot?.reason && <div className="p-3 rounded-xl bg-[#121212] border border-[#2a2a2a] text-xs text-neutral-300">{snapshot.reason}</div>}

          {steps.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">Pasos del despliegue</div>
              <div className="rounded-xl bg-[#121212] border border-[#262626] divide-y divide-[#1f1f1f]">
                {steps.map((s) => (
                  <div key={`${s.number}-${s.name}`} className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      {s.status === "in_progress" ? <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin shrink-0" />
                        : s.conclusion === "success" ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        : s.conclusion === "failure" ? <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        : <Clock className="w-3.5 h-3.5 text-neutral-500 shrink-0" />}
                      <span className="text-neutral-200 truncate">{s.number}. {s.name}</span>
                    </div>
                    <span className="text-[11px] font-mono text-neutral-500 shrink-0">{formatStepDuration(s.startedAt, s.completedAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {run?.logText ? (
            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">Consola del job</div>
              <pre className="p-3 rounded-xl bg-[#0d0d0d] border border-[#262626] text-[11px] font-mono text-neutral-300 overflow-x-auto max-h-64 whitespace-pre-wrap leading-relaxed">{run.logText}</pre>
            </div>
          ) : run && isLive ? (
            <p className="text-[11px] text-neutral-400">Ejecutando pasos en vivo; la salida completa de consola aparecerá aquí al finalizar el job.</p>
          ) : null}
        </div>
      </div>
    </div>
  );
};

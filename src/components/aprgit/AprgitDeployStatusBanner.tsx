import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw, RotateCcw } from "lucide-react";
import { AprgitWorkflowRunInfo } from "../../services/aprgitApi";
import { formatDeployAge, isAprgitRunActive } from "../../utils/aprgitSyncHelpers";

interface AprgitDeployStatusBannerProps {
  deployRun: AprgitWorkflowRunInfo | null;
  approvedCount: number;
  stalledWithApproved: boolean;
  loading: boolean;
  onRetryDeploy: () => void;
}

export const AprgitDeployStatusBanner: React.FC<AprgitDeployStatusBannerProps> = ({
  deployRun,
  approvedCount,
  stalledWithApproved,
  loading,
  onRetryDeploy
}) => {
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  if (!deployRun) return null;

  const runLabel = deployRun.displayTitle || (deployRun.runNumber ? `#${deployRun.runNumber}` : "despliegue");

  if (isAprgitRunActive(deployRun)) {
    return (
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-3">
        <div className="px-3.5 py-2 rounded-xl bg-sky-950/50 border border-sky-500/40 text-xs text-sky-100 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 min-w-0">
            <RefreshCw className="w-3.5 h-3.5 text-sky-400 animate-spin shrink-0" />
            <span className="truncate">
              {deployRun.status === "in_progress"
                ? `GitHub Actions desplegando (${runLabel}) en vivo...`
                : `GitHub Actions en cola (${runLabel}) para desplegar a producción...`}
            </span>
          </span>
          {deployRun.htmlUrl && (
            <a href={deployRun.htmlUrl} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:text-white underline font-medium shrink-0">
              Ver log
            </a>
          )}
        </div>
      </div>
    );
  }

  const isFailed = deployRun.status === "completed" && deployRun.conclusion && deployRun.conclusion !== "success";
  const isStaleQueue = Boolean(deployRun.staleQueue && approvedCount > 0);
  const isPublishedOk = deployRun.status === "completed" && deployRun.conclusion === "success" && approvedCount === 0 && !stalledWithApproved;

  if (isPublishedOk) {
    const age = formatDeployAge(deployRun.updatedAt);
    return (
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-3">
        <div className="px-3.5 py-2 rounded-xl bg-emerald-950/35 border border-emerald-700/40 text-xs text-emerald-200 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">Último despliegue en GitHub publicado correctamente ({runLabel}{age ? ` · ${age}` : ""}).</span>
          </span>
          {deployRun.htmlUrl && (
            <a href={deployRun.htmlUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-300 hover:text-white underline font-medium shrink-0">
              Ver log
            </a>
          )}
        </div>
      </div>
    );
  }

  const runKey = `${deployRun.runNumber || ""}:${deployRun.updatedAt || ""}:${deployRun.conclusion || ""}:${stalledWithApproved ? "stalled" : ""}:${isStaleQueue ? "stale" : ""}`;
  if ((!isFailed && !stalledWithApproved && !isStaleQueue) || dismissedKey === runKey) return null;

  const isAmber = !isFailed && (stalledWithApproved || isStaleQueue);
  const wrapCls = isAmber
    ? "bg-amber-950/60 border-amber-500/60 text-amber-100"
    : "bg-rose-950/60 border-rose-500/60 text-rose-100";

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-3">
      <div className={`px-3.5 py-2.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 shadow-lg ${wrapCls}`}>
        <div className="flex items-center gap-2 flex-wrap">
          <AlertTriangle className={`w-4 h-4 shrink-0 ${isAmber ? "text-amber-400" : "text-rose-400"}`} />
          <span className="font-semibold">
            {isStaleQueue
              ? `GitHub Actions tiene una cola bloqueada >10 min (${runLabel}). Pulsa «Desbloquear y reintentar» para cancelar la cola trabada y lanzar una corrida nueva.`
              : isAmber
                ? `GitHub Actions terminó (${runLabel}) sin marcar ${approvedCount} cambio(s) como Subido (revisa rama pw-* o aprgit-deploy.yml).`
                : `Falló el despliegue (${runLabel}) en GitHub Actions (${deployRun.conclusion})`}
          </span>
          {deployRun.failedStep && (
            <span className="px-2 py-0.5 rounded bg-rose-900/70 border border-rose-700/60 font-mono text-[11px] text-rose-200">
              Paso: {deployRun.failedStep}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {deployRun.htmlUrl && (
            <a href={deployRun.htmlUrl} target="_blank" rel="noopener noreferrer" className={`px-2.5 py-1 rounded-lg border font-semibold ${isAmber ? "bg-amber-500/20 border-amber-400/50 text-amber-200 hover:text-white" : "bg-rose-500/20 border-rose-400/50 text-rose-200 hover:text-white"}`}>
              {isAmber ? "Ver log en GitHub" : "Ver error en GitHub"}
            </a>
          )}
          {approvedCount > 0 && (
            <button type="button" disabled={loading} onClick={onRetryDeploy} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-black font-bold cursor-pointer disabled:opacity-50 ${isAmber ? "bg-amber-400 hover:bg-amber-300" : "bg-rose-400 hover:bg-rose-300"}`}>
              <RotateCcw className="w-3 h-3" />
              <span>{isStaleQueue ? "Desbloquear y reintentar" : "Reintentar deploy"}</span>
            </button>
          )}
          <button type="button" onClick={() => setDismissedKey(runKey)} className="opacity-80 hover:opacity-100 text-xs cursor-pointer">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

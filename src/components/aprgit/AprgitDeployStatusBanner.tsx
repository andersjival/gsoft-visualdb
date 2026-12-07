import React, { useState } from "react";
import { AlertTriangle, RefreshCw, RotateCcw } from "lucide-react";
import { AprgitWorkflowRunInfo } from "../../services/aprgitApi";

interface AprgitDeployStatusBannerProps {
  deployRun: AprgitWorkflowRunInfo | null;
  hasApprovedChanges: boolean;
  loading: boolean;
  onRetryDeploy: () => void;
}

export const AprgitDeployStatusBanner: React.FC<AprgitDeployStatusBannerProps> = ({
  deployRun,
  hasApprovedChanges,
  loading,
  onRetryDeploy
}) => {
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  if (!deployRun) return null;

  if (deployRun.status === "queued" || deployRun.status === "in_progress") {
    return (
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-3">
        <div className="px-3.5 py-2 rounded-xl bg-sky-950/50 border border-sky-500/40 text-xs text-sky-100 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 text-sky-400 animate-spin" />
            <span>
              {deployRun.status === "queued"
                ? "GitHub Actions en cola..."
                : `GitHub Actions desplegando corrida #${deployRun.runNumber || ""} en vivo...`}
            </span>
          </span>
          {deployRun.htmlUrl && (
            <a href={deployRun.htmlUrl} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:text-white underline font-medium">
              Ver log
            </a>
          )}
        </div>
      </div>
    );
  }

  const isFailed = deployRun.status === "completed" && deployRun.conclusion && deployRun.conclusion !== "success";
  const runKey = `${deployRun.runNumber || ""}:${deployRun.updatedAt || ""}:${deployRun.conclusion || ""}`;
  if (!isFailed || dismissedKey === runKey) return null;

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-3">
      <div className="px-3.5 py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/60 text-xs text-rose-100 flex flex-wrap items-center justify-between gap-2 shadow-lg">
        <div className="flex items-center gap-2 flex-wrap">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="font-semibold">
            Falló el despliegue {deployRun.runNumber ? `#${deployRun.runNumber}` : ""} en GitHub Actions ({deployRun.conclusion})
          </span>
          {deployRun.failedStep && (
            <span className="px-2 py-0.5 rounded bg-rose-900/70 border border-rose-700/60 font-mono text-[11px] text-rose-200">
              Paso: {deployRun.failedStep}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {deployRun.htmlUrl && (
            <a href={deployRun.htmlUrl} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 hover:text-white font-semibold">
              Ver error en GitHub
            </a>
          )}
          {hasApprovedChanges && (
            <button
              type="button"
              disabled={loading}
              onClick={onRetryDeploy}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-400 hover:bg-rose-300 text-black font-bold cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reintentar deploy</span>
            </button>
          )}
          <button type="button" onClick={() => setDismissedKey(runKey)} className="text-rose-300 hover:text-white text-xs cursor-pointer">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

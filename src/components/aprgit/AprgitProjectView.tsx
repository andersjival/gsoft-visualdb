import React, { useMemo } from "react";
import { ArrowLeft, ExternalLink, Plus, Settings, CheckCheck, UploadCloud, KeyRound, RefreshCw, Rocket } from "lucide-react";
import {
  AprgitChangeItem,
  AprgitChangeStatus,
  AprgitPaginationInfo,
  AprgitProjectSummary,
  AprgitStatusCounts,
  AprgitUserCount
} from "../../types/aprgit";
import { AprgitChangeRow } from "./AprgitChangeRow";
import { AprgitFilterBar } from "./AprgitFilterBar";
import { AprgitPagination } from "./AprgitPagination";

interface AprgitProjectViewProps {
  project: AprgitProjectSummary;
  changes: AprgitChangeItem[];
  counts: AprgitStatusCounts;
  userCounts: AprgitUserCount[];
  statusFilter: "all" | AprgitChangeStatus;
  userFilter: string;
  pagination: AprgitPaginationInfo;
  fallbackEmail: string;
  loading: boolean;
  busyId: string | null;
  deployActive?: boolean;
  onBack: () => void;
  onRefresh: () => void;
  onStatusFilterChange: (status: "all" | AprgitChangeStatus) => void;
  onUserFilterChange: (email: string) => void;
  onPageChange: (page: number) => void;
  onOpenConfig: () => void;
  onOpenNewChange: () => void;
  onOpenApiModal: () => void;
  onOpenBatchApprove: (count: number) => void;
  onTriggerDeploy: () => void;
  onMarkAllUploaded: () => void;
  onSetStatus: (id: string, status: AprgitChangeStatus) => void;
  onRequestReject: (item: AprgitChangeItem) => void;
  onRequestRollback: (item: AprgitChangeItem) => void;
  onViewLog: (item: AprgitChangeItem) => void;
  onDeleteChange: (id: string) => void;
}

export const AprgitProjectView: React.FC<AprgitProjectViewProps> = ({
  project, changes, counts, userCounts, statusFilter, userFilter, pagination, fallbackEmail, loading, busyId, deployActive = false,
  onBack, onRefresh, onStatusFilterChange, onUserFilterChange, onPageChange, onOpenConfig, onOpenNewChange,
  onOpenApiModal, onOpenBatchApprove, onTriggerDeploy, onMarkAllUploaded, onSetStatus, onRequestReject, onRequestRollback, onViewLog, onDeleteChange
}) => {
  const reviewedCount = counts.reviewed;
  const approvedCount = counts.approved;
  const totalRequests = counts.total;

  const { roots, childrenByParent } = useMemo(() => {
    const visibleIds = new Set(changes.map((c) => c.id));
    const childMap = new Map<string, AprgitChangeItem[]>();
    const rootList: AprgitChangeItem[] = [];
    for (const item of changes) {
      if (item.parentChangeId && visibleIds.has(item.parentChangeId) && statusFilter === "all") {
        const arr = childMap.get(item.parentChangeId) || [];
        arr.push(item);
        childMap.set(item.parentChangeId, arr);
      } else {
        rootList.push(item);
      }
    }
    return { roots: rootList, childrenByParent: childMap };
  }, [changes, statusFilter]);

  const handlePageSelect = (nextPage: number) => {
    onPageChange(nextPage);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cleanHost = (url: string) => url.replace(/^https?:\/\//, "");

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-4">
      <div className="p-4 rounded-2xl bg-[#171717] border border-[#282828] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={onBack} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#222] hover:bg-[#2a2a2a] text-neutral-300 border border-[#303030] cursor-pointer">
              <ArrowLeft className="w-3.5 h-3.5" /><span>Proyectos</span>
            </button>
            <h1 className="text-base sm:text-lg font-bold text-white">{project.name}</h1>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-[#222] text-sky-300 border border-[#303030]">
              {totalRequests} {totalRequests === 1 ? "solicitud" : "solicitudes"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button type="button" onClick={onOpenApiModal} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#202020] hover:bg-[#282828] text-neutral-300 border border-[#2f2f2f] cursor-pointer">
              <KeyRound className="w-3.5 h-3.5 text-amber-400" /><span>API</span>
            </button>
            <button type="button" onClick={onOpenConfig} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#202020] hover:bg-[#282828] text-neutral-300 border border-[#2f2f2f] cursor-pointer">
              <Settings className="w-3.5 h-3.5" /><span>Entornos</span>
            </button>
            <button type="button" onClick={onRefresh} disabled={loading} className="p-1.5 rounded-lg bg-[#202020] hover:bg-[#282828] text-neutral-300 border border-[#2f2f2f] cursor-pointer" title="Actualizar">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-sky-400" : ""}`} />
            </button>
            <button type="button" onClick={onOpenNewChange} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-400 hover:bg-sky-300 text-black cursor-pointer">
              <Plus className="w-3.5 h-3.5" /><span>Nuevo cambio</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-[#242424]">
          <span className="text-neutral-400 font-semibold">Sitio de pruebas + producción:</span>
          <a href={project.config.previewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-950/40 text-amber-300 border border-amber-700/50 hover:border-amber-500">
            <span>({project.config.previewBranch}) {cleanHost(project.config.previewUrl)}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <span className="text-neutral-500">+</span>
          {project.config.prodTargets.map((t, i) => (
            <a key={`${t.label}-${i}`} href={t.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-950/40 text-emerald-300 border border-emerald-700/50 hover:border-emerald-500">
              <span>({t.label}) {cleanHost(t.url)}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ))}
        </div>
      </div>

      {(reviewedCount > 0 || approvedCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#192029] border border-sky-500/40">
          <div className="flex items-center gap-2 flex-wrap">
            {reviewedCount > 0 && (
              <button type="button" onClick={() => onOpenBatchApprove(reviewedCount)} className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-400 hover:bg-emerald-300 text-black cursor-pointer">
                <CheckCheck className="w-4 h-4" />
                <span>Aprobar los {reviewedCount} cambios revisados</span>
              </button>
            )}
            {approvedCount > 0 && (
              <>
                {project.config.githubRepo && (
                  <button type="button" disabled={loading} onClick={onTriggerDeploy} className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-400 hover:bg-emerald-300 text-black cursor-pointer disabled:opacity-50">
                    <Rocket className="w-4 h-4" />
                    <span>Desplegar a Producción (Git)</span>
                  </button>
                )}
                <button type="button" onClick={onMarkAllUploaded} className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-purple-400 hover:bg-purple-300 text-black cursor-pointer">
                  <UploadCloud className="w-4 h-4" />
                  <span>Marcar {approvedCount} aprobados como Subido (Git)</span>
                </button>
              </>
            )}
          </div>
          <span className="text-[11px] text-neutral-300">
            {approvedCount > 0
              ? <>Automático vía GitHub Actions o en tu chat di <code className="px-1.5 py-0.5 rounded bg-[#121212] text-emerald-300 font-mono">sube los aprobados de aprgit</code>.</>
              : "Listos para aprobar en lote"}
          </span>
        </div>
      )}

      <AprgitFilterBar
        totalCount={totalRequests}
        statusFilter={statusFilter}
        onStatusChange={onStatusFilterChange}
        userCounts={userCounts}
        userFilter={userFilter}
        onUserChange={onUserFilterChange}
      />

      {pagination.totalPages > 1 && (
        <AprgitPagination pagination={pagination} loading={loading} onPageChange={handlePageSelect} />
      )}

      {roots.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#171717] border border-dashed border-[#2b2b2b] text-center text-xs text-neutral-400">
          {loading ? "Cargando cambios..." : "No hay cambios en esta vista."}
        </div>
      ) : (
        <div className="space-y-2.5">
          {roots.map((item, idx) => {
            const children = childrenByParent.get(item.id) || [];
            return (
              <div key={item.id} className="space-y-1.5">
                <AprgitChangeRow item={item} fallbackEmail={fallbackEmail} requestNumber={item.requestNumber ?? (totalRequests - idx)} busy={busyId === item.id} deployActive={deployActive} onSetStatus={(s) => onSetStatus(item.id, s)} onRequestReject={() => onRequestReject(item)} onRequestRollback={() => onRequestRollback(item)} onViewLog={() => onViewLog(item)} onDelete={() => onDeleteChange(item.id)} />
                {children.map((child) => (
                  <AprgitChangeRow key={child.id} item={child} fallbackEmail={fallbackEmail} requestNumber={child.requestNumber ?? 1} isChild busy={busyId === child.id} deployActive={deployActive} onSetStatus={(s) => onSetStatus(child.id, s)} onRequestReject={() => onRequestReject(child)} onRequestRollback={() => onRequestRollback(child)} onViewLog={() => onViewLog(child)} onDelete={() => onDeleteChange(child.id)} />
                ))}
              </div>
            );
          })}
        </div>
      )}

      <AprgitPagination pagination={pagination} loading={loading} onPageChange={handlePageSelect} />
    </div>
  );
};

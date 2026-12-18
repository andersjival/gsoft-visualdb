import React, { useState, useEffect } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useAprgit } from "../../hooks/useAprgit";
import { useAprgitRollback } from "../../hooks/useAprgitRollback";
import {
  getDefaultVisualAccountEmail,
  getStoredUserEmail,
  resolveConnectedUserEmail,
  resolveUserDisplayName,
  setStoredUserEmail,
  setStoredUserName
} from "../../services/auth";
import { AprgitChangeItem, AprgitProjectSummary } from "../../types/aprgit";
import { AprgitHeader } from "./AprgitHeader";
import { AprgitDeployStatusBanner } from "./AprgitDeployStatusBanner";
import { AprgitProjectSelector } from "./AprgitProjectSelector";
import { AprgitProjectView } from "./AprgitProjectView";
import { AprgitRejectModal } from "./modals/AprgitRejectModal";
import { AprgitBatchConfirmModal } from "./modals/AprgitBatchConfirmModal";
import { AprgitProjectConfigModal } from "./modals/AprgitProjectConfigModal";
import { AprgitChangeModal } from "./modals/AprgitChangeModal";
import { AprgitApiModal } from "./modals/AprgitApiModal";
import { AprgitGeminiRulesModal } from "./modals/AprgitGeminiRulesModal";
import { AprgitDeployLogModal } from "./modals/AprgitDeployLogModal";
import { AprgitRollbackModal } from "./modals/AprgitRollbackModal";

interface AprgitWorkspaceProps {
  userName: string | null;
  onSwitchToVisualDb: () => void;
  onOpenCpd: () => void;
  onLogout: () => void;
}

export const AprgitWorkspace: React.FC<AprgitWorkspaceProps> = ({
  userName, onSwitchToVisualDb, onOpenCpd, onLogout
}) => {
  const a = useAprgit();
  const [busyRollbackId, setBusyRollbackId] = useState<string | null>(null);
  const rb = useAprgitRollback({
    projectId: a.selectedProjectId,
    setBusyId: setBusyRollbackId,
    setError: a.setError,
    setNotice: a.setNotice,
    onReverted: a.refreshActiveProject
  });
  const [activeEmail, setActiveEmail] = useState(
    () => getStoredUserEmail() || (userName && userName.includes("@") ? userName : "") || getDefaultVisualAccountEmail()
  );
  const [activeName, setActiveName] = useState(() => resolveUserDisplayName(activeEmail));
  const [rejectItem, setRejectItem] = useState<AprgitChangeItem | null>(null);
  const [logItem, setLogItem] = useState<AprgitChangeItem | null>(null);
  const [batchCount, setBatchCount] = useState<number | null>(null);
  const [projectModal, setProjectModal] = useState<{ open: boolean; editing: AprgitProjectSummary | null }>({ open: false, editing: null });
  const [isChangeModalOpen, setIsChangeModalOpen] = useState(false);
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const uploadedCount = a.counts.uploaded;
  const notifSyncKey = a.counts.total ? `${a.counts.total}:${uploadedCount}` : "";

  useEffect(() => {
    resolveConnectedUserEmail(userName && userName.includes("@") ? userName : undefined).then((email) => {
      if (email) {
        setActiveEmail(email);
        setActiveName(resolveUserDisplayName(email));
      }
    });
    a.loadProjects();
    if (a.selectedProjectId) a.openProject(a.selectedProjectId);
  }, []);

  const handleSaveIdentity = (cleanEmail: string, cleanName: string) => {
    setStoredUserEmail(cleanEmail);
    setStoredUserName(cleanName, cleanEmail);
    const resolvedName = resolveUserDisplayName(cleanEmail, cleanName);
    setActiveEmail(cleanEmail);
    setActiveName(resolvedName);
    a.setNotice({ message: `Conectado como ${resolvedName ? `${resolvedName} (${cleanEmail})` : cleanEmail}. Tus próximos cambios y aprobaciones llevarán tu nombre, correo y hora local.` });
  };

  return (
    <div className="min-h-screen bg-[#121212] text-neutral-100 flex flex-col">
      <AprgitHeader activeEmail={activeEmail} activeName={activeName} userName={userName} syncKey={notifSyncKey} onSelectProject={a.openProject} onSaveIdentity={handleSaveIdentity} onSwitchToVisualDb={onSwitchToVisualDb} onOpenCpd={onOpenCpd} onOpenRules={() => setIsRulesModalOpen(true)} onLogout={onLogout} />

      {a.notice && (
        <div className="sticky top-14 z-20 max-w-5xl mx-auto w-full px-4 sm:px-6 pt-3">
          <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-500/60 text-xs text-emerald-100 flex flex-wrap items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /><span className="font-medium">{a.notice.message}</span></div>
            <div className="flex items-center gap-3 shrink-0">
              {a.notice.url && (
                <a href={a.notice.url} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-emerald-400 text-black font-bold hover:bg-emerald-300 transition">
                  Ver progreso en GitHub
                </a>
              )}
              <button type="button" onClick={() => a.setNotice(null)} className="text-emerald-300 hover:text-white text-xs cursor-pointer">Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {a.selectedProject && (
        <AprgitDeployStatusBanner deployRun={a.deployRun} approvedCount={a.counts.approved} stalledWithApproved={a.stalledWithApproved} loading={a.loading} onRetryDeploy={a.handleTriggerDeploy} />
      )}

      {a.error && (
        <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/50 text-xs text-rose-200 flex items-center justify-between">
            <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4 text-rose-400 shrink-0" /><span>{a.error}</span></div>
            <button type="button" onClick={() => a.setError(null)} className="text-rose-300 hover:text-white text-xs">Cerrar</button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {!a.selectedProject ? (
          <AprgitProjectSelector projects={a.projects} loading={a.loading} onSelectProject={a.openProject} onCreateProject={() => setProjectModal({ open: true, editing: null })} onOpenApiModal={() => setIsApiModalOpen(true)} onRefresh={a.loadProjects} />
        ) : (
          <AprgitProjectView
            project={a.selectedProject}
            changes={a.changes}
            counts={a.counts}
            userCounts={a.userCounts}
            statusFilter={a.statusFilter}
            userFilter={a.userFilter}
            pagination={a.pagination}
            fallbackEmail={activeEmail}
            loading={a.loading}
            busyId={a.busyId || busyRollbackId}
            deployActive={a.deployActive}
            onBack={a.closeProject}
            onRefresh={a.refreshActiveProject}
            onStatusFilterChange={a.handleStatusFilterChange}
            onUserFilterChange={a.handleUserFilterChange}
            onPageChange={a.handlePageChange}
            onOpenConfig={() => setProjectModal({ open: true, editing: a.selectedProject })}
            onOpenNewChange={() => setIsChangeModalOpen(true)}
            onOpenApiModal={() => setIsApiModalOpen(true)}
            onOpenBatchApprove={(count) => setBatchCount(count)}
            onTriggerDeploy={a.handleTriggerDeploy}
            onMarkAllUploaded={a.handleMarkAllUploaded}
            onSetStatus={(id, s) => a.handleSetStatus(id, s)}
            onRequestReject={(item) => setRejectItem(item)}
            onRequestRollback={rb.requestRollback}
            onViewLog={(item) => setLogItem(item)}
            onDeleteChange={a.handleDeleteChange}
          />
        )}
      </main>

      <AprgitRejectModal item={rejectItem} onClose={() => setRejectItem(null)} onConfirm={(comment) => a.handleSetStatus(rejectItem!.id, "rejected", comment)} />
      <AprgitDeployLogModal projectId={a.selectedProjectId} item={logItem} onClose={() => setLogItem(null)} />
      <AprgitRollbackModal state={rb.rollbackModalState} onClose={rb.closeRollbackModal} onConfirm={rb.confirmRollbackFromModal} />
      <AprgitBatchConfirmModal count={batchCount} onClose={() => setBatchCount(null)} onConfirm={a.handleApproveAllReviewed} />
      <AprgitProjectConfigModal isOpen={projectModal.open} editing={projectModal.editing} onClose={() => setProjectModal({ open: false, editing: null })} onSave={a.handleSaveProject} />
      <AprgitChangeModal isOpen={isChangeModalOpen} defaultBranch={a.selectedProject?.config.previewBranch} onClose={() => setIsChangeModalOpen(false)} onCreate={a.handleAddChange} />
      <AprgitApiModal isOpen={isApiModalOpen} onClose={() => setIsApiModalOpen(false)} />
      <AprgitGeminiRulesModal isOpen={isRulesModalOpen} onClose={() => setIsRulesModalOpen(false)} projects={a.projects} selectedProject={a.selectedProject} />
    </div>
  );
};

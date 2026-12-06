import React, { useState, useEffect } from "react";
import { GitBranch, Database, LogOut, AlertCircle, CheckCircle2, Mail, Settings, RefreshCw } from "lucide-react";
import { useAprgit } from "../../hooks/useAprgit";
import { getDefaultVisualAccountEmail, getStoredUserEmail, resolveConnectedUserEmail, setStoredUserEmail } from "../../services/auth";
import { AprgitChangeItem, AprgitProjectSummary } from "../../types/aprgit";
import { AprgitProjectSelector } from "./AprgitProjectSelector";
import { AprgitProjectView } from "./AprgitProjectView";
import { AprgitRejectModal } from "./modals/AprgitRejectModal";
import { AprgitBatchConfirmModal } from "./modals/AprgitBatchConfirmModal";
import { AprgitProjectConfigModal } from "./modals/AprgitProjectConfigModal";
import { AprgitChangeModal } from "./modals/AprgitChangeModal";
import { AprgitApiModal } from "./modals/AprgitApiModal";
import { AprgitGeminiRulesModal } from "./modals/AprgitGeminiRulesModal";

interface AprgitWorkspaceProps {
  userName: string | null;
  onSwitchToVisualDb: () => void;
  onLogout: () => void;
}

export const AprgitWorkspace: React.FC<AprgitWorkspaceProps> = ({
  userName, onSwitchToVisualDb, onLogout
}) => {
  const a = useAprgit();
  const [activeEmail, setActiveEmail] = useState(
    () => getStoredUserEmail() || (userName && userName.includes("@") ? userName : "") || getDefaultVisualAccountEmail()
  );
  const [editingEmail, setEditingEmail] = useState(false);
  const [draftEmail, setDraftEmail] = useState("");
  const [rejectItem, setRejectItem] = useState<AprgitChangeItem | null>(null);
  const [batchCount, setBatchCount] = useState<number | null>(null);
  const [projectModal, setProjectModal] = useState<{ open: boolean; editing: AprgitProjectSummary | null }>({ open: false, editing: null });
  const [isChangeModalOpen, setIsChangeModalOpen] = useState(false);
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);

  useEffect(() => {
    resolveConnectedUserEmail(userName && userName.includes("@") ? userName : undefined).then((email) => {
      if (email) setActiveEmail(email);
    });
    a.loadProjects();
    if (a.selectedProjectId) a.openProject(a.selectedProjectId);
  }, []);

  const saveEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftEmail.trim().toLowerCase();
    if (!clean || !clean.includes("@")) return;
    setStoredUserEmail(clean);
    setActiveEmail(clean);
    setEditingEmail(false);
    a.setNotice({ message: `Conectado como ${clean}. Tus próximos cambios y aprobaciones llevarán tu correo y hora local.` });
  };

  return (
    <div className="min-h-screen bg-[#121212] text-neutral-100 flex flex-col">
      <header className="sticky top-0 z-30 bg-[#171717] border-b border-[#262626]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-400">
              <GitBranch className="w-4 h-4" />
            </div>
            <span className="font-bold text-sm text-white">Aprgit</span>
            <span className="text-[11px] text-neutral-400 font-mono hidden sm:inline">Control de cambios</span>
          </div>

          <div className="flex items-center gap-2">
            {editingEmail ? (
              <form onSubmit={saveEmail} className="flex items-center gap-1">
                <input
                  type="email"
                  autoFocus
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  placeholder="tucorreo@ejemplo.com"
                  className="px-2.5 py-1 rounded-lg text-xs bg-[#121212] border border-sky-400/60 text-white w-44 focus:outline-none"
                />
                <button type="submit" className="px-2 py-1 rounded-lg text-xs font-bold bg-sky-400 text-black cursor-pointer">OK</button>
                <button type="button" onClick={() => setEditingEmail(false)} className="px-2 py-1 rounded-lg text-xs bg-[#222] text-neutral-300 cursor-pointer">X</button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => { setDraftEmail(activeEmail); setEditingEmail(true); }}
                title="Cambiar correo del usuario conectado"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs bg-[#202020] hover:bg-[#282828] text-amber-300 border border-[#2f2f2f] cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span className="max-w-[140px] sm:max-w-[200px] truncate">{activeEmail || "Definir correo"}</span>
              </button>
            )}
            <button type="button" onClick={onSwitchToVisualDb} className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#202020] hover:bg-[#282828] text-[#3ecf8e] border border-[#2f2f2f] cursor-pointer">
              <Database className="w-3.5 h-3.5" /><span>BD-Visual</span>
            </button>
            <button
              type="button"
              onClick={() => setIsRulesModalOpen(true)}
              title="Configuración: copiar o descargar GEMINI.md para colaboradores"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#202020] hover:bg-[#282828] text-sky-300 border border-[#2f2f2f] cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">GEMINI.md</span>
            </button>
            <button type="button" onClick={onLogout} title={`Salir (${activeEmail || userName || "Admin"})`} className="p-2 rounded-lg text-neutral-400 hover:text-rose-400 hover:bg-rose-950/20 cursor-pointer">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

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

      {a.selectedProject && (a.deployRun?.status === "queued" || a.deployRun?.status === "in_progress") && (
        <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-3">
          <div className="px-3.5 py-2 rounded-xl bg-sky-950/50 border border-sky-500/40 text-xs text-sky-100 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 text-sky-400 animate-spin" />
              <span>{a.deployRun.status === "queued" ? "GitHub Actions en cola..." : `GitHub Actions desplegando corrida #${a.deployRun.runNumber || ""} en vivo...`}</span>
            </span>
            {a.deployRun.htmlUrl && (
              <a href={a.deployRun.htmlUrl} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:text-white underline font-medium">
                Ver log
              </a>
            )}
          </div>
        </div>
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
            fallbackEmail={activeEmail}
            loading={a.loading}
            busyId={a.busyId}
            onBack={a.closeProject}
            onRefresh={a.refreshActiveProject}
            onOpenConfig={() => setProjectModal({ open: true, editing: a.selectedProject })}
            onOpenNewChange={() => setIsChangeModalOpen(true)}
            onOpenApiModal={() => setIsApiModalOpen(true)}
            onOpenBatchApprove={(count) => setBatchCount(count)}
            onTriggerDeploy={a.handleTriggerDeploy}
            onMarkAllUploaded={a.handleMarkAllUploaded}
            onSetStatus={(id, s) => a.handleSetStatus(id, s)}
            onRequestReject={(item) => setRejectItem(item)}
            onDeleteChange={a.handleDeleteChange}
          />
        )}
      </main>

      <AprgitRejectModal item={rejectItem} onClose={() => setRejectItem(null)} onConfirm={(comment) => a.handleSetStatus(rejectItem!.id, "rejected", comment)} />
      <AprgitBatchConfirmModal count={batchCount} onClose={() => setBatchCount(null)} onConfirm={a.handleApproveAllReviewed} />
      <AprgitProjectConfigModal isOpen={projectModal.open} editing={projectModal.editing} onClose={() => setProjectModal({ open: false, editing: null })} onSave={a.handleSaveProject} />
      <AprgitChangeModal isOpen={isChangeModalOpen} defaultBranch={a.selectedProject?.config.previewBranch} onClose={() => setIsChangeModalOpen(false)} onCreate={a.handleAddChange} />
      <AprgitApiModal isOpen={isApiModalOpen} onClose={() => setIsApiModalOpen(false)} />
      <AprgitGeminiRulesModal
        isOpen={isRulesModalOpen}
        onClose={() => setIsRulesModalOpen(false)}
        projects={a.projects}
        selectedProject={a.selectedProject}
      />
    </div>
  );
};

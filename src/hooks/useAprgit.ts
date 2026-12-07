import { useState, useCallback, useEffect, useRef } from "react";
import { AprgitChangeItem, AprgitChangeStatus, AprgitProdTarget, AprgitProjectSummary } from "../types/aprgit";
import { getDefaultVisualAccountEmail, getStoredUserEmail, resolveUserDisplayName } from "../services/auth";
import {
  fetchAprgitProjects,
  fetchAprgitChanges,
  saveAprgitProject,
  createAprgitChange,
  updateAprgitChangeStatus,
  approveAllReviewedChanges,
  markApprovedChangesUploaded,
  deleteAprgitChange,
  triggerAprgitDeploy,
  fetchAprgitDeployRun,
  getLocalClientTimestamp,
  AprgitWorkflowRunInfo
} from "../services/aprgitApi";

const STATUS_NOTICE: Record<AprgitChangeStatus, string> = {
  pending: "Cambio marcado como Pendiente.",
  reviewed: "Cambio marcado como Revisado.",
  approved: "Aprobado y guardado. En tu chat di «sube los aprobados de aprgit» para enviarlo a producción.",
  rejected: "Cambio marcado como Rechazado con comentario.",
  uploaded: "Cambio marcado como Subido a producción."
};

export interface AprgitNoticeState {
  message: string;
  url?: string;
  sticky?: boolean;
}

const readUrlProjectId = () => {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("project");
};

const writeUrlProjectId = (projectId: string | null) => {
  if (typeof window === "undefined") return;
  const path = window.location.pathname.startsWith("/aprgit") ? "/aprgit" : window.location.pathname;
  const next = projectId ? `${path}?project=${encodeURIComponent(projectId)}` : path;
  window.history.replaceState(null, "", next);
};

export function useAprgit() {
  const [projects, setProjects] = useState<AprgitProjectSummary[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(() => readUrlProjectId());
  const [changes, setChanges] = useState<AprgitChangeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<AprgitNoticeState | null>(null);
  const [deployRun, setDeployRun] = useState<AprgitWorkflowRunInfo | null>(null);
  const prevChangesRef = useRef<AprgitChangeItem[]>([]);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;

  useEffect(() => {
    prevChangesRef.current = changes;
  }, [changes]);

  useEffect(() => {
    if (!notice || notice.sticky) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAprgitProjects();
      setProjects(list);
    } catch (err: any) {
      setError(err.message || "Error al cargar proyectos");
    } finally {
      setLoading(false);
    }
  }, []);

  const openProject = useCallback(async (projectId: string) => {
    setSelectedProjectId(projectId);
    writeUrlProjectId(projectId);
    setLoading(true);
    setError(null);
    try {
      const [res, run] = await Promise.all([
        fetchAprgitChanges(projectId),
        fetchAprgitDeployRun(projectId).catch(() => null)
      ]);
      setChanges(res.changes);
      setDeployRun(run);
      setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, config: res.config } : p)));
    } catch (err: any) {
      setError(err.message || "Error al cargar cambios");
    } finally {
      setLoading(false);
    }
  }, []);

  const closeProject = useCallback(async () => {
    setSelectedProjectId(null);
    setDeployRun(null);
    writeUrlProjectId(null);
    await loadProjects();
  }, [loadProjects]);

  const syncSilent = useCallback(async () => {
    try {
      if (!selectedProjectId) {
        const list = await fetchAprgitProjects();
        setProjects(list);
        return;
      }
      const [res, run] = await Promise.all([
        fetchAprgitChanges(selectedProjectId),
        fetchAprgitDeployRun(selectedProjectId).catch(() => null)
      ]);
      const hadApproved = prevChangesRef.current.some((c) => c.status === "approved");
      const nowUploaded = hadApproved && res.changes.some((c) => c.status === "uploaded" && prevChangesRef.current.find((p) => p.id === c.id)?.status === "approved");
      setChanges(res.changes);
      setDeployRun(run);
      setProjects((prev) => prev.map((p) => (p.id === selectedProjectId ? { ...p, config: res.config } : p)));
      if (nowUploaded) {
        setNotice({
          message: "¡Despliegue completado! Los cambios aprobados pasaron a Subido en vivo.",
          url: run?.htmlUrl
        });
      }
    } catch { /* silent background sync */ }
  }, [selectedProjectId]);

  const hasPendingDeploy = changes.some((c) => c.status === "approved") || deployRun?.status === "queued" || deployRun?.status === "in_progress";

  useEffect(() => {
    const ms = selectedProjectId ? (hasPendingDeploy ? 2500 : 6000) : 6000;
    const interval = setInterval(() => {
      if (typeof document === "undefined" || !document.hidden) void syncSilent();
    }, ms);
    const onWake = () => {
      if (typeof document === "undefined" || !document.hidden) void syncSilent();
    };
    window.addEventListener("focus", onWake);
    document.addEventListener("visibilitychange", onWake);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onWake);
      document.removeEventListener("visibilitychange", onWake);
    };
  }, [selectedProjectId, hasPendingDeploy, syncSilent]);

  const refreshActiveProject = useCallback(async () => {
    if (!selectedProjectId) return loadProjects();
    await openProject(selectedProjectId);
  }, [selectedProjectId, openProject, loadProjects]);

  const handleSetStatus = async (id: string, status: AprgitChangeStatus, rejectionComment?: string) => {
    if (!selectedProjectId) return;
    const prevSnapshot = prevChangesRef.current;
    const nowIso = new Date().toISOString();
    const actorEmail = getStoredUserEmail() || getDefaultVisualAccountEmail();
    const actorName = resolveUserDisplayName(actorEmail);
    const actorTs = getLocalClientTimestamp();
    const clearApproval = status === "pending" || status === "reviewed" || status === "rejected";
    // Actualización optimista instantánea en UI
    setChanges((curr) =>
      curr.map((c) =>
        c.id === id
          ? {
              ...c,
              status,
              ...(status === "rejected" && rejectionComment ? { rejectionComment } : {}),
              ...(status === "approved"
                ? { approvedAt: nowIso, approvedBy: actorEmail, approvedByName: actorName, approvedClientTimestamp: actorTs }
                : clearApproval
                  ? { approvedAt: undefined, approvedBy: undefined, approvedByName: undefined, approvedClientTimestamp: undefined }
                  : {}),
              updatedAt: nowIso
            }
          : c
      )
    );
    setBusyId(id);
    setError(null);
    try {
      const res = await updateAprgitChangeStatus({ projectId: selectedProjectId, id, status, rejectionComment });
      setChanges(res.changes);
      if (status === "approved" && res.deploy?.triggered) {
        setNotice({
          message: res.deploy.deduplicated
            ? `Aprobado instantáneamente. Se sumó al despliegue ya en cola en Git (${res.deploy.repo}).`
            : `Aprobado instantáneamente. GitHub Actions está desplegando a producción (${res.deploy.repo}).`,
          url: res.deploy.actionsUrl,
          sticky: true
        });
        void fetchAprgitDeployRun(selectedProjectId).then((r) => r && setDeployRun(r)).catch(() => {});
      } else if (status === "approved" && res.deploy && !res.deploy.triggered) {
        setNotice({
          message: `Aprobado y guardado (${res.deploy.reason || "sin deploy automático"}).`,
          sticky: true
        });
      } else {
        setNotice({ message: STATUS_NOTICE[status] });
      }
    } catch (err: any) {
      setChanges(prevSnapshot);
      setError(err.message || "No se pudo actualizar el cambio");
      throw err;
    } finally {
      setBusyId(null);
    }
  };

  const handleAddChange = async (payload: {
    title: string;
    description?: string;
    branch?: string;
    commitSha?: string;
    parentChangeId?: string | null;
  }) => {
    if (!selectedProjectId) return;
    setLoading(true);
    setError(null);
    try {
      const next = await createAprgitChange({ projectId: selectedProjectId, ...payload });
      setChanges(next);
    } catch (err: any) {
      setError(err.message || "Error al crear cambio");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProject = async (payload: {
    id?: string;
    name: string;
    description?: string;
    color?: string;
    previewBranch?: string;
    previewUrl?: string;
    prodTargets?: AprgitProdTarget[];
    githubRepo?: string;
  }) => {
    await saveAprgitProject(payload);
    await loadProjects();
  };

  const handleApproveAllReviewed = async () => {
    if (!selectedProjectId) return;
    const prevSnapshot = prevChangesRef.current;
    const nowIso = new Date().toISOString();
    const actorEmail = getStoredUserEmail() || getDefaultVisualAccountEmail();
    const actorName = resolveUserDisplayName(actorEmail);
    const actorTs = getLocalClientTimestamp();
    setChanges((curr) =>
      curr.map((c) =>
        c.status === "reviewed"
          ? { ...c, status: "approved", approvedAt: nowIso, approvedBy: actorEmail, approvedByName: actorName, approvedClientTimestamp: actorTs, updatedAt: nowIso }
          : c
      )
    );
    setLoading(true);
    setError(null);
    try {
      const res = await approveAllReviewedChanges(selectedProjectId);
      setChanges(res.changes);
      if (res.deploy?.triggered) {
        setNotice({
          message: `Los cambios aprobados ya fueron enviados a Git (${res.deploy.repo}). GitHub Actions los está desplegando sin gasto de IA.`,
          url: res.deploy.actionsUrl,
          sticky: true
        });
        void fetchAprgitDeployRun(selectedProjectId).then((r) => r && setDeployRun(r)).catch(() => {});
      } else {
        setNotice({ message: "Cambios revisados aprobados. En tu chat di «sube los aprobados de aprgit» para desplegar a producción.", sticky: true });
      }
    } catch (err: any) {
      setChanges(prevSnapshot);
      setError(err.message || "Error aprobando revisados");
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerDeploy = async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    setError(null);
    try {
      const deploy = await triggerAprgitDeploy(selectedProjectId);
      setNotice({
        message: `El cambio ya fue enviado a Git (${deploy.repo}). GitHub Actions lo está desplegando sin gasto de IA.`,
        url: deploy.actionsUrl,
        sticky: true
      });
      void fetchAprgitDeployRun(selectedProjectId).then((r) => r && setDeployRun(r)).catch(() => {});
    } catch (err: any) {
      setError(err.message || "Error iniciando deploy en GitHub");
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAllUploaded = async () => {
    if (!selectedProjectId) return;
    const prevSnapshot = prevChangesRef.current;
    setChanges((curr) => curr.map((c) => (c.status === "approved" ? { ...c, status: "uploaded", updatedAt: new Date().toISOString() } : c)));
    setLoading(true);
    setError(null);
    try {
      const next = await markApprovedChangesUploaded(selectedProjectId);
      setChanges(next);
      setNotice({ message: "Cambios aprobados marcados como Subido." });
    } catch (err: any) {
      setChanges(prevSnapshot);
      setError(err.message || "Error marcando como subidos");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteChange = async (id: string) => {
    if (!selectedProjectId) return;
    const prevSnapshot = prevChangesRef.current;
    setChanges((curr) => curr.filter((c) => c.id !== id));
    setBusyId(id);
    try {
      const next = await deleteAprgitChange(selectedProjectId, id);
      setChanges(next);
    } catch (err: any) {
      setChanges(prevSnapshot);
      setError(err.message || "Error eliminando cambio");
    } finally {
      setBusyId(null);
    }
  };

  return {
    projects, selectedProject, selectedProjectId, setSelectedProjectId,
    changes, loading, busyId, error, setError, notice, setNotice, deployRun,
    loadProjects, openProject, closeProject, refreshActiveProject,
    handleSetStatus, handleAddChange, handleSaveProject,
    handleApproveAllReviewed, handleMarkAllUploaded, handleTriggerDeploy, handleDeleteChange
  };
}

import { useState, useCallback, useEffect } from "react";
import { AprgitChangeItem, AprgitChangeStatus, AprgitProdTarget, AprgitProjectSummary } from "../types/aprgit";
import {
  fetchAprgitProjects,
  fetchAprgitChanges,
  saveAprgitProject,
  createAprgitChange,
  updateAprgitChangeStatus,
  approveAllReviewedChanges,
  markApprovedChangesUploaded,
  deleteAprgitChange,
  triggerAprgitDeploy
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

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;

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
      const res = await fetchAprgitChanges(projectId);
      setChanges(res.changes);
      setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, config: res.config } : p)));
    } catch (err: any) {
      setError(err.message || "Error al cargar cambios");
    } finally {
      setLoading(false);
    }
  }, []);

  const closeProject = useCallback(async () => {
    setSelectedProjectId(null);
    writeUrlProjectId(null);
    await loadProjects();
  }, [loadProjects]);

  const refreshActiveProject = useCallback(async () => {
    if (!selectedProjectId) return loadProjects();
    await openProject(selectedProjectId);
  }, [selectedProjectId, openProject, loadProjects]);

  const handleSetStatus = async (id: string, status: AprgitChangeStatus, rejectionComment?: string) => {
    if (!selectedProjectId) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await updateAprgitChangeStatus({ projectId: selectedProjectId, id, status, rejectionComment });
      setChanges(res.changes);
      if (status === "approved" && res.deploy?.triggered) {
        setNotice({
          message: `El cambio ya fue enviado a Git (${res.deploy.repo}). GitHub Actions lo está desplegando a producción sin gasto de IA.`,
          url: res.deploy.actionsUrl,
          sticky: true
        });
      } else if (status === "approved" && res.deploy && !res.deploy.triggered) {
        setNotice({
          message: `Aprobado y guardado (${res.deploy.reason || "sin deploy automático"}).`,
          sticky: true
        });
      } else {
        setNotice({ message: STATUS_NOTICE[status] });
      }
    } catch (err: any) {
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
      } else {
        setNotice({ message: "Cambios revisados aprobados. En tu chat di «sube los aprobados de aprgit» para desplegar a producción.", sticky: true });
      }
    } catch (err: any) {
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
    } catch (err: any) {
      setError(err.message || "Error iniciando deploy en GitHub");
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAllUploaded = async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    setError(null);
    try {
      const next = await markApprovedChangesUploaded(selectedProjectId);
      setChanges(next);
      setNotice({ message: "Cambios aprobados marcados como Subido." });
    } catch (err: any) {
      setError(err.message || "Error marcando como subidos");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteChange = async (id: string) => {
    if (!selectedProjectId) return;
    setBusyId(id);
    try {
      const next = await deleteAprgitChange(selectedProjectId, id);
      setChanges(next);
    } catch (err: any) {
      setError(err.message || "Error eliminando cambio");
    } finally {
      setBusyId(null);
    }
  };

  return {
    projects, selectedProject, selectedProjectId, setSelectedProjectId,
    changes, loading, busyId, error, setError, notice, setNotice,
    loadProjects, openProject, closeProject, refreshActiveProject,
    handleSetStatus, handleAddChange, handleSaveProject,
    handleApproveAllReviewed, handleMarkAllUploaded, handleTriggerDeploy, handleDeleteChange
  };
}

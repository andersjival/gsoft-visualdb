import { useState, useCallback } from "react";
import { AprgitChangeItem, AprgitChangeStatus, AprgitProdTarget, AprgitProjectSummary } from "../types/aprgit";
import {
  fetchAprgitProjects,
  fetchAprgitChanges,
  saveAprgitProject,
  createAprgitChange,
  updateAprgitChangeStatus,
  approveAllReviewedChanges,
  markApprovedChangesUploaded,
  deleteAprgitChange
} from "../services/aprgitApi";

export function useAprgit() {
  const [projects, setProjects] = useState<AprgitProjectSummary[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [changes, setChanges] = useState<AprgitChangeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;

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

  const refreshActiveProject = useCallback(async () => {
    if (!selectedProjectId) return loadProjects();
    await openProject(selectedProjectId);
  }, [selectedProjectId, openProject, loadProjects]);

  const handleSetStatus = async (id: string, status: AprgitChangeStatus, rejectionComment?: string) => {
    if (!selectedProjectId) return;
    setBusyId(id);
    setError(null);
    try {
      const next = await updateAprgitChangeStatus({ projectId: selectedProjectId, id, status, rejectionComment });
      setChanges(next);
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
      const next = await approveAllReviewedChanges(selectedProjectId);
      setChanges(next);
    } catch (err: any) {
      setError(err.message || "Error aprobando revisados");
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
    changes, loading, busyId, error, setError,
    loadProjects, openProject, refreshActiveProject,
    handleSetStatus, handleAddChange, handleSaveProject,
    handleApproveAllReviewed, handleMarkAllUploaded, handleDeleteChange
  };
}

import { useState, useCallback, useEffect, useRef } from "react";
import {
  AprgitChangeItem,
  AprgitChangeStatus,
  AprgitChangesQuery,
  AprgitPaginationInfo,
  AprgitProdTarget,
  AprgitProjectSummary,
  AprgitStatusCounts,
  AprgitUserCount
} from "../types/aprgit";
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
  AprgitChangesResult,
  AprgitDeployInfo,
  AprgitWorkflowRunInfo
} from "../services/aprgitApi";
import {
  computeAprgitCounts,
  hasNewlyUploadedChanges,
  isAprgitRunActive,
  isRunStalledWithApproved,
  shouldKeepOptimisticRun
} from "../utils/aprgitSyncHelpers";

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

const APRGIT_PAGE_SIZE = 50;
const EMPTY_COUNTS: AprgitStatusCounts = { pending: 0, reviewed: 0, approved: 0, rejected: 0, uploaded: 0, total: 0 };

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
  const [counts, setCounts] = useState<AprgitStatusCounts>(EMPTY_COUNTS);
  const [userCounts, setUserCounts] = useState<AprgitUserCount[]>([]);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<"all" | AprgitChangeStatus>("all");
  const [userFilter, setUserFilter] = useState<string>("all");
  const [pagination, setPagination] = useState<AprgitPaginationInfo>({ page: 1, limit: APRGIT_PAGE_SIZE, totalItems: 0, totalPages: 1 });
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<AprgitNoticeState | null>(null);
  const [deployRun, setDeployRun] = useState<AprgitWorkflowRunInfo | null>(null);
  const prevChangesRef = useRef<AprgitChangeItem[]>([]);
  const prevRunRef = useRef<AprgitWorkflowRunInfo | null>(null);
  const queryRef = useRef<{ page: number; statusFilter: "all" | AprgitChangeStatus; userFilter: string }>({
    page: 1,
    statusFilter: "all",
    userFilter: "all"
  });
  const mutationEpochRef = useRef(0);
  const inFlightMutationsRef = useRef(0);
  const quickSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;
  const deployActive = isAprgitRunActive(deployRun);
  const stalledWithApproved = isRunStalledWithApproved(deployRun, changes);

  const getActiveQuery = useCallback(
    (overrides?: Partial<{ page: number; statusFilter: "all" | AprgitChangeStatus; userFilter: string }>): AprgitChangesQuery => {
      const q = { ...queryRef.current, ...overrides };
      return {
        page: q.page,
        limit: APRGIT_PAGE_SIZE,
        status: q.statusFilter,
        author: q.userFilter,
        fallbackEmail: getStoredUserEmail() || getDefaultVisualAccountEmail()
      };
    },
    []
  );

  const applyChangesPayload = useCallback((projectId: string, res: AprgitChangesResult, config?: AprgitProjectSummary["config"]) => {
    const resolvedCounts = res.counts || computeAprgitCounts(res.changes);
    const nextPagination = res.pagination || {
      page: 1,
      limit: APRGIT_PAGE_SIZE,
      totalItems: res.changes.length,
      totalPages: 1
    };
    setChanges(res.changes);
    setCounts(resolvedCounts);
    if (res.userCounts) setUserCounts(res.userCounts);
    setPagination(nextPagination);
    if (nextPagination.page !== queryRef.current.page) {
      queryRef.current = { ...queryRef.current, page: nextPagination.page };
      setPage(nextPagination.page);
    }
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, ...(config ? { config } : {}), counts: resolvedCounts } : p))
    );
  }, []);

  useEffect(() => {
    prevChangesRef.current = changes;
  }, [changes]);

  useEffect(() => {
    prevRunRef.current = deployRun;
  }, [deployRun]);

  useEffect(() => () => {
    if (quickSyncTimerRef.current) clearTimeout(quickSyncTimerRef.current);
  }, []);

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
    mutationEpochRef.current += 1;
    queryRef.current = { page: 1, statusFilter: "all", userFilter: "all" };
    setPage(1);
    setStatusFilter("all");
    setUserFilter("all");
    setSelectedProjectId(projectId);
    writeUrlProjectId(projectId);
    setLoading(true);
    setError(null);
    try {
      const [res, run] = await Promise.all([
        fetchAprgitChanges(projectId, getActiveQuery({ page: 1, statusFilter: "all", userFilter: "all" })),
        fetchAprgitDeployRun(projectId).catch(() => null)
      ]);
      setDeployRun(run);
      applyChangesPayload(projectId, res, res.config);
    } catch (err: any) {
      setError(err.message || "Error al cargar cambios");
    } finally {
      setLoading(false);
    }
  }, [applyChangesPayload, getActiveQuery]);

  const loadQuery = useCallback(
    async (next: { page: number; statusFilter: "all" | AprgitChangeStatus; userFilter: string }) => {
      if (!selectedProjectId) return;
      const epoch = ++mutationEpochRef.current;
      queryRef.current = next;
      setPage(next.page);
      setStatusFilter(next.statusFilter);
      setUserFilter(next.userFilter);
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAprgitChanges(selectedProjectId, getActiveQuery(next));
        if (mutationEpochRef.current !== epoch) return;
        applyChangesPayload(selectedProjectId, res, res.config);
      } catch (err: any) {
        if (mutationEpochRef.current === epoch) setError(err.message || "Error al cargar cambios");
      } finally {
        if (mutationEpochRef.current === epoch) setLoading(false);
      }
    },
    [selectedProjectId, applyChangesPayload, getActiveQuery]
  );

  const handlePageChange = useCallback(
    (nextPage: number) => loadQuery({ ...queryRef.current, page: Math.max(1, nextPage) }),
    [loadQuery]
  );

  const handleStatusFilterChange = useCallback(
    (nextStatus: "all" | AprgitChangeStatus) => loadQuery({ ...queryRef.current, page: 1, statusFilter: nextStatus }),
    [loadQuery]
  );

  const handleUserFilterChange = useCallback(
    (nextUser: string) => loadQuery({ ...queryRef.current, page: 1, userFilter: nextUser }),
    [loadQuery]
  );

  const closeProject = useCallback(async () => {
    mutationEpochRef.current += 1;
    setSelectedProjectId(null);
    setDeployRun(null);
    setChanges([]);
    setCounts(EMPTY_COUNTS);
    setUserCounts([]);
    writeUrlProjectId(null);
    await loadProjects();
  }, [loadProjects]);

  const syncSilent = useCallback(async () => {
    if (inFlightMutationsRef.current > 0) return;
    const startEpoch = mutationEpochRef.current;
    try {
      if (!selectedProjectId) {
        const list = await fetchAprgitProjects();
        if (mutationEpochRef.current !== startEpoch || inFlightMutationsRef.current > 0) return;
        setProjects(list);
        return;
      }
      const needRunFetch =
        counts.approved > 0 ||
        prevChangesRef.current.some((c) => c.status === "approved") ||
        isAprgitRunActive(prevRunRef.current) ||
        !prevRunRef.current;
      const [res, fetchedRun] = await Promise.all([
        fetchAprgitChanges(selectedProjectId, getActiveQuery()),
        needRunFetch ? fetchAprgitDeployRun(selectedProjectId).catch(() => null) : Promise.resolve(prevRunRef.current)
      ]);
      if (mutationEpochRef.current !== startEpoch || inFlightMutationsRef.current > 0) return;

      const resolvedRun = shouldKeepOptimisticRun(prevRunRef.current, fetchedRun)
        ? prevRunRef.current
        : fetchedRun;
      const nowUploaded = hasNewlyUploadedChanges(prevChangesRef.current, res.changes);
      const justFinishedRun = isAprgitRunActive(prevRunRef.current) && resolvedRun?.status === "completed";
      const stalled = isRunStalledWithApproved(resolvedRun, res.changes);

      setDeployRun(resolvedRun);
      applyChangesPayload(selectedProjectId, res, res.config);

      if (nowUploaded) {
        setNotice({
          message: "¡Despliegue completado! Los cambios aprobados pasaron a Subido en vivo.",
          url: resolvedRun?.htmlUrl
        });
      } else if (justFinishedRun || stalled) {
        setNotice((curr) => (curr?.sticky ? null : curr));
      }
    } catch { /* silent background sync */ }
  }, [selectedProjectId, counts.approved, applyChangesPayload, getActiveQuery]);

  const scheduleOptimisticDeployWatch = useCallback((deploy?: AprgitDeployInfo) => {
    if (!deploy?.triggered) return;
    setDeployRun((curr) =>
      curr?.status === "in_progress"
        ? curr
        : { status: "queued", conclusion: null, htmlUrl: deploy.actionsUrl, createdAt: new Date().toISOString(), optimistic: true }
    );
    if (quickSyncTimerRef.current) clearTimeout(quickSyncTimerRef.current);
    quickSyncTimerRef.current = setTimeout(() => {
      void syncSilent();
    }, 3000);
  }, [syncSilent]);

  const hasPendingDeploy =
    counts.approved > 0 || changes.some((c) => c.status === "approved") || isAprgitRunActive(deployRun);
  const hasAnyProjectApproved = projects.some((p) => p.counts.approved > 0);

  useEffect(() => {
    const ms = selectedProjectId
      ? (deployActive ? 12000 : hasPendingDeploy ? 15000 : 15000)
      : (hasAnyProjectApproved ? 12000 : 18000);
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
  }, [selectedProjectId, hasPendingDeploy, hasAnyProjectApproved, syncSilent]);

  const refreshActiveProject = useCallback(async () => {
    if (!selectedProjectId) return loadProjects();
    await Promise.all([
      loadQuery(queryRef.current),
      fetchAprgitDeployRun(selectedProjectId).then(setDeployRun).catch(() => {})
    ]);
  }, [selectedProjectId, loadQuery, loadProjects]);

  const handleSetStatus = async (id: string, status: AprgitChangeStatus, rejectionComment?: string) => {
    if (!selectedProjectId) return;
    const prevSnapshot = prevChangesRef.current;
    const nowIso = new Date().toISOString();
    const actorEmail = getStoredUserEmail() || getDefaultVisualAccountEmail();
    const actorName = resolveUserDisplayName(actorEmail);
    const actorTs = getLocalClientTimestamp();
    const clearApproval = status === "pending" || status === "reviewed" || status === "rejected";
    mutationEpochRef.current += 1;
    inFlightMutationsRef.current += 1;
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
      const res = await updateAprgitChangeStatus({ projectId: selectedProjectId, id, status, rejectionComment }, getActiveQuery());
      mutationEpochRef.current += 1;
      applyChangesPayload(selectedProjectId, res);
      if (status === "approved" && res.deploy?.triggered) {
        setNotice({
          message: res.deploy.deduplicated
            ? `Aprobado instantáneamente. Se sumó al despliegue ya en cola en Git (${res.deploy.repo}).`
            : `Aprobado instantáneamente. GitHub Actions está desplegando a producción (${res.deploy.repo}).`,
          url: res.deploy.actionsUrl,
          sticky: true
        });
        scheduleOptimisticDeployWatch(res.deploy);
      } else if (status === "approved" && res.deploy && !res.deploy.triggered) {
        setError(`Aprobado en el panel, pero GitHub no inició el deploy: ${res.deploy.reason || "sin configuración automática"}`);
      } else {
        setNotice({ message: STATUS_NOTICE[status] });
      }
    } catch (err: any) {
      setChanges(prevSnapshot);
      setError(err.message || "No se pudo actualizar el cambio");
      throw err;
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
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
    mutationEpochRef.current += 1;
    inFlightMutationsRef.current += 1;
    setLoading(true);
    setError(null);
    try {
      const next = await createAprgitChange({ projectId: selectedProjectId, ...payload }, getActiveQuery({ page: 1 }));
      mutationEpochRef.current += 1;
      queryRef.current = { ...queryRef.current, page: 1 };
      setPage(1);
      applyChangesPayload(selectedProjectId, next);
    } catch (err: any) {
      setError(err.message || "Error al crear cambio");
      throw err;
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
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
    mutationEpochRef.current += 1;
    inFlightMutationsRef.current += 1;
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
      const res = await approveAllReviewedChanges(selectedProjectId, getActiveQuery());
      mutationEpochRef.current += 1;
      applyChangesPayload(selectedProjectId, res);
      if (res.deploy?.triggered) {
        setNotice({
          message: `Los cambios aprobados ya fueron enviados a Git (${res.deploy.repo}). GitHub Actions los está desplegando sin gasto de IA.`,
          url: res.deploy.actionsUrl,
          sticky: true
        });
        scheduleOptimisticDeployWatch(res.deploy);
      } else {
        setNotice({ message: "Cambios revisados aprobados. En tu chat di «sube los aprobados de aprgit» para desplegar a producción.", sticky: true });
      }
    } catch (err: any) {
      setChanges(prevSnapshot);
      setError(err.message || "Error aprobando revisados");
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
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
      scheduleOptimisticDeployWatch(deploy);
    } catch (err: any) {
      setError(err.message || "Error iniciando deploy en GitHub");
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAllUploaded = async () => {
    if (!selectedProjectId) return;
    const prevSnapshot = prevChangesRef.current;
    mutationEpochRef.current += 1;
    inFlightMutationsRef.current += 1;
    setChanges((curr) => curr.map((c) => (c.status === "approved" ? { ...c, status: "uploaded", updatedAt: new Date().toISOString() } : c)));
    setLoading(true);
    setError(null);
    try {
      const next = await markApprovedChangesUploaded(selectedProjectId, getActiveQuery());
      mutationEpochRef.current += 1;
      applyChangesPayload(selectedProjectId, next);
      setNotice({ message: "Cambios aprobados marcados como Subido." });
    } catch (err: any) {
      setChanges(prevSnapshot);
      setError(err.message || "Error marcando como subidos");
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
      setLoading(false);
    }
  };

  const handleDeleteChange = async (id: string) => {
    if (!selectedProjectId) return;
    const prevSnapshot = prevChangesRef.current;
    mutationEpochRef.current += 1;
    inFlightMutationsRef.current += 1;
    setChanges((curr) => curr.filter((c) => c.id !== id));
    setBusyId(id);
    try {
      const next = await deleteAprgitChange(selectedProjectId, id, getActiveQuery());
      mutationEpochRef.current += 1;
      applyChangesPayload(selectedProjectId, next);
    } catch (err: any) {
      setChanges(prevSnapshot);
      setError(err.message || "Error eliminando cambio");
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
      setBusyId(null);
    }
  };

  return {
    projects, selectedProject, selectedProjectId, setSelectedProjectId,
    changes, counts, userCounts, page, statusFilter, userFilter, pagination,
    loading, busyId, error, setError, notice, setNotice, deployRun,
    deployActive, stalledWithApproved,
    loadProjects, openProject, closeProject, refreshActiveProject,
    handlePageChange, handleStatusFilterChange, handleUserFilterChange,
    handleSetStatus, handleAddChange, handleSaveProject,
    handleApproveAllReviewed, handleMarkAllUploaded, handleTriggerDeploy, handleDeleteChange
  };
}

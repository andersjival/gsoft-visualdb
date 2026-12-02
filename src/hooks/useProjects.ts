import { useState, useCallback, useMemo } from "react";
import {
  D1Database,
  CloudflareAccountInfo,
  VisualProject,
  ProjectDatabaseRef,
  AccountFetchError
} from "../types";
import {
  fetchAllDatabases,
  fetchVisualProjects,
  saveVisualProject,
  deleteVisualProject,
  createCloudflareAccount,
  deleteCloudflareAccount
} from "../services/projectsApi";

const ACTIVE_PROJECT_KEY = "gsoft_active_project";

export function dbCompositeKey(accountKey: string | undefined, dbUuid: string): string {
  return `${accountKey || "george"}:${dbUuid}`;
}

export function useProjects() {
  const [projects, setProjects] = useState<VisualProject[]>([]);
  const [allDatabases, setAllDatabases] = useState<D1Database[]>([]);
  const [accounts, setAccounts] = useState<CloudflareAccountInfo[]>([]);
  const [accountErrors, setAccountErrors] = useState<AccountFetchError[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => localStorage.getItem(ACTIVE_PROJECT_KEY) || "unassigned"
  );

  const selectProject = useCallback((projectId: string) => {
    setActiveProjectId(projectId);
    try {
      localStorage.setItem(ACTIVE_PROJECT_KEY, projectId);
    } catch {}
  }, []);

  const loadProjectsAndCatalog = useCallback(async () => {
    try {
      setLoadingProjects(true);
      setProjectsError(null);
      const [projs, catalog] = await Promise.all([fetchVisualProjects(), fetchAllDatabases()]);
      setProjects(projs);
      setAllDatabases(catalog.databases);
      setAccounts(catalog.accounts);
      setAccountErrors(catalog.accountErrors);

      setActiveProjectId((prev) => {
        if (prev === "unassigned") return "unassigned";
        if (projs.some((p) => p.id === prev)) return prev;
        const fallback = projs[0]?.id || "unassigned";
        try { localStorage.setItem(ACTIVE_PROJECT_KEY, fallback); } catch {}
        return fallback;
      });
      return { projects: projs, databases: catalog.databases, accounts: catalog.accounts };
    } catch (err: any) {
      setProjectsError(err.message || "Error al cargar proyectos y bases de datos");
      return null;
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  const assignedKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const proj of projects) {
      for (const ref of proj.databases) {
        set.add(dbCompositeKey(ref.accountKey, ref.dbUuid));
      }
    }
    return set;
  }, [projects]);

  const unassignedDatabases = useMemo(() => {
    return allDatabases.filter((db) => !assignedKeySet.has(dbCompositeKey(db.accountKey, db.uuid)));
  }, [allDatabases, assignedKeySet]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const visibleDatabases = useMemo<D1Database[]>(() => {
    if (activeProjectId === "unassigned" || !activeProject) {
      return unassignedDatabases;
    }
    const dbMap = new Map(allDatabases.map((d) => [dbCompositeKey(d.accountKey, d.uuid), d]));
    const accMap = new Map(accounts.map((a) => [a.key, a]));

    return activeProject.databases.map((ref) => {
      const live = dbMap.get(dbCompositeKey(ref.accountKey, ref.dbUuid));
      if (live) return live;
      const acc = accMap.get(ref.accountKey);
      return {
        uuid: ref.dbUuid,
        name: ref.dbName || ref.dbUuid.slice(0, 8),
        accountKey: ref.accountKey,
        accountEmail: ref.accountEmail || acc?.email || ref.accountKey,
        accountName: acc?.name
      };
    });
  }, [activeProjectId, activeProject, unassignedDatabases, allDatabases, accounts]);

  const dbProjectNamesMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const proj of projects) {
      for (const ref of proj.databases) {
        const k = dbCompositeKey(ref.accountKey, ref.dbUuid);
        const list = map.get(k) || [];
        list.push(proj.name);
        map.set(k, list);
      }
    }
    return map;
  }, [projects]);

  const saveProject = useCallback(async (payload: {
    id?: string;
    name: string;
    description?: string;
    color: string;
    databases: ProjectDatabaseRef[];
  }) => {
    const res = await saveVisualProject(payload);
    setProjects(res.projects);
    selectProject(res.project.id);
    return res.project;
  }, [selectProject]);

  const removeProject = useCallback(async (id: string) => {
    const updated = await deleteVisualProject(id);
    setProjects(updated);
    if (activeProjectId === id) {
      selectProject(updated[0]?.id || "unassigned");
    }
  }, [activeProjectId, selectProject]);

  const addAccount = useCallback(async (payload: {
    name: string;
    email: string;
    accountId: string;
    token: string;
  }) => {
    const res = await createCloudflareAccount(payload);
    setAccounts(res.accounts);
    await loadProjectsAndCatalog();
    return res;
  }, [loadProjectsAndCatalog]);

  const removeAccount = useCallback(async (key: string) => {
    const res = await deleteCloudflareAccount(key);
    setAccounts(res.accounts);
    setProjects(res.projects);
    await loadProjectsAndCatalog();
  }, [loadProjectsAndCatalog]);

  return {
    projects,
    activeProjectId,
    activeProject,
    selectProject,
    allDatabases,
    unassignedDatabases,
    visibleDatabases,
    accounts,
    accountErrors,
    loadingProjects,
    projectsError,
    dbProjectNamesMap,
    loadProjectsAndCatalog,
    saveProject,
    removeProject,
    addAccount,
    removeAccount
  };
}

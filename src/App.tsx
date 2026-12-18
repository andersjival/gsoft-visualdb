import React, { useState, useEffect } from "react";
import { getStoredToken, clearStoredToken, verifyTokenInfo, getStoredUserEmail, resolveConnectedUserEmail } from "./services/auth";
import { useVisualDB } from "./hooks/useVisualDB";
import { useProjects, dbCompositeKey } from "./hooks/useProjects";
import { mutateRow } from "./services/api";
import { D1Database, VisualProject } from "./types";
import { LoginModal } from "./components/LoginModal";
import { Navbar } from "./components/Navbar";
import { ProjectSelector } from "./components/ProjectSelector";
import { TableSidebar } from "./components/TableSidebar";
import { TableView } from "./components/TableView";
import { AiStatusBanner } from "./components/AiStatusBanner";
import { R2StorageView } from "./components/R2StorageView";
import { KvStorageView } from "./components/KvStorageView";
import { AppModals } from "./components/AppModals";
import { PostLoginHub } from "./components/PostLoginHub";
import { AprgitWorkspace } from "./components/aprgit/AprgitWorkspace";
import { CpdWorkspace } from "./components/cpd/CpdWorkspace";

const WORKSPACE_STORAGE_KEY = "gsoft_workspace_mode";
const isCpdPath = () => typeof window !== "undefined" && /^(\/aprgit)?\/cpd(\/|$)/.test(window.location.pathname);
const isAprgitPath = () => typeof window !== "undefined" && /^\/aprgit(\/|$)/.test(window.location.pathname) && !isCpdPath();

export const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(getStoredToken());
  const [user, setUser] = useState<string | null>(() => getStoredUserEmail() || null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [workspaceMode, setWorkspaceMode] = useState<"hub" | "visualdb" | "aprgit" | "cpd">(() => {
    if (isCpdPath()) return "cpd";
    if (isAprgitPath()) return "aprgit";
    try {
      const saved = sessionStorage.getItem(WORKSPACE_STORAGE_KEY);
      return saved === "visualdb" ? saved : "hub";
    } catch { return "hub"; }
  });
  const [mainTab, setMainTab] = useState<"database" | "r2" | "kv">("database");
  const [editingRow, setEditingRow] = useState<Record<string, any> | null>(null);
  const [isInserting, setIsInserting] = useState(false);
  const [isViewingSchema, setIsViewingSchema] = useState(false);
  const [isViewingSql, setIsViewingSql] = useState(false);
  const [isViewingMetrics, setIsViewingMetrics] = useState(false);
  const [isViewingNeurons, setIsViewingNeurons] = useState(false);
  const [jsonModal, setJsonModal] = useState<{ title: string; data: string } | null>(null);
  const [projectModal, setProjectModal] = useState<{ open: boolean; editing: VisualProject | null }>({ open: false, editing: null });
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);

  const db = useVisualDB();
  const proj = useProjects();
  const isAiDb = db.selectedDb?.name === "byfio-agent-db" || (db.selectedDb?.name.includes("agent") ?? false);
  const isR2Db = db.selectedDb?.name === "byfiocr-r2-db";
  const isByfioDb = db.selectedDb?.name === "byfiocr-v2-db" || isR2Db || db.selectedDb?.name === "byfiocr-db" || db.selectedDb?.name === "byfiocr-pw-db";

  useEffect(() => {
    (async () => {
      const existing = getStoredToken();
      if (existing) {
        const info = await verifyTokenInfo(existing);
        if (info.valid) {
          setToken(existing);
          const resolvedEmail = await resolveConnectedUserEmail(info.email);
          setUser(resolvedEmail || info.user || null);
          if (!isAprgitPath()) await proj.loadProjectsAndCatalog();
        } else { clearStoredToken(); setToken(null); }
      } else { clearStoredToken(); setToken(null); }
      setIsAuthChecking(false);
    })();
  }, []);

  useEffect(() => {
    document.title = workspaceMode === "cpd"
      ? "Consultas para Desarrollo : cpd — Aprgit"
      : workspaceMode === "aprgit"
        ? "Aprgit — Control de cambios"
        : "GeoSoft VisualDB — Panel de Bases de Datos D1";
  }, [workspaceMode]);

  useEffect(() => {
    const onPopState = () => {
      setWorkspaceMode(isCpdPath() ? "cpd" : isAprgitPath() ? "aprgit" : (sessionStorage.getItem(WORKSPACE_STORAGE_KEY) === "visualdb" ? "visualdb" : "hub"));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (proj.loadingProjects) return;
    const list = proj.visibleDatabases;
    const stillVisible = db.selectedDb && list.some((d) => dbCompositeKey(d.accountKey, d.uuid) === dbCompositeKey(db.selectedDb?.accountKey, db.selectedDb?.uuid || ""));
    if (!stillVisible) {
      const preferred = list.find((d) => d.name === "byfiocr-v2-db") || list.find((d) => d.name === "byfiocr-db") || list[0] || null;
      db.setSelectedDb(preferred);
    }
  }, [proj.visibleDatabases, proj.loadingProjects, proj.activeProjectId]);

  const switchTableCleanly = (tableName: string) => { db.setSearch(""); db.setPage(1); db.setSelectedTable(tableName); };

  const mutateAndReload = async (action: "insert" | "update", record: any, pkCol?: string, pkVal?: any) => {
    if (!db.selectedDb || !db.selectedTable) return;
    await mutateRow({ dbId: db.selectedDb.uuid, table: db.selectedTable, action, record, pkColumn: pkCol, pkValue: pkVal, account: db.selectedDb.accountKey });
    await db.loadTableData();
  };

  const handleCellSave = async (row: Record<string, any>, col: string, val: any) => {
    const pk = db.columns.find((c) => c.pk === 1) || db.columns[0];
    await mutateAndReload("update", { [col]: val }, pk.name, row[pk.name]);
  };

  const jumpToDatabase = (predicate: (d: D1Database) => boolean) => {
    setMainTab("database");
    const target = proj.visibleDatabases.find(predicate) || proj.allDatabases.find(predicate);
    if (!target) return;
    const owner = proj.projects.find((p) => p.databases.some((r) => dbCompositeKey(r.accountKey, r.dbUuid) === dbCompositeKey(target.accountKey, target.uuid)));
    proj.selectProject(owner ? owner.id : "unassigned");
    db.setSelectedDb(target);
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#121212] text-neutral-400">
        <div className="w-6 h-6 border-2 border-[#3ecf8e] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const switchWorkspace = (mode: "hub" | "visualdb" | "aprgit" | "cpd") => {
    setWorkspaceMode(mode);
    try { sessionStorage.setItem(WORKSPACE_STORAGE_KEY, mode); } catch {}
    if (typeof window !== "undefined") {
      if (mode === "cpd" && !isCpdPath()) {
        window.history.pushState(null, "", "/cpd");
      } else if (mode === "aprgit" && !isAprgitPath()) {
        window.history.pushState(null, "", "/aprgit");
      } else if (mode !== "aprgit" && mode !== "cpd" && (isAprgitPath() || isCpdPath())) {
        window.history.pushState(null, "", "/");
      }
    }
    if (mode === "visualdb" && proj.allDatabases.length === 0 && !proj.loadingProjects) {
      proj.loadProjectsAndCatalog();
    }
  };

  const handleLogout = () => {
    clearStoredToken();
    setToken(null);
    switchWorkspace(isCpdPath() ? "cpd" : isAprgitPath() ? "aprgit" : "hub");
  };

  if (!token) {
    return (
      <LoginModal
        onSuccess={(t, u) => {
          setToken(t);
          setUser(u);
          const nextMode = isCpdPath() ? "cpd" : isAprgitPath() ? "aprgit" : "hub";
          switchWorkspace(nextMode);
          if (nextMode === "hub") proj.loadProjectsAndCatalog();
        }}
      />
    );
  }

  if (workspaceMode === "hub") {
    return (
      <PostLoginHub
        userName={user}
        onSelectVisualDb={() => switchWorkspace("visualdb")}
        onSelectAprgit={() => switchWorkspace("aprgit")}
        onSelectCpd={() => switchWorkspace("cpd")}
        onLogout={handleLogout}
      />
    );
  }

  if (workspaceMode === "cpd") {
    return (
      <CpdWorkspace
        onBackToAprgit={() => switchWorkspace("aprgit")}
        onSwitchToVisualDb={() => switchWorkspace("visualdb")}
        onLogout={handleLogout}
      />
    );
  }

  if (workspaceMode === "aprgit") {
    return (
      <AprgitWorkspace
        userName={user}
        onSwitchToVisualDb={() => switchWorkspace("visualdb")}
        onOpenCpd={() => switchWorkspace("cpd")}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#121212] text-neutral-100 font-sans">
      <Navbar
        selectedDb={db.selectedDb}
        account={db.account}
        accounts={proj.accounts}
        onSwitchAccount={db.switchAccount}
        onOpenSql={() => setIsViewingSql(true)}
        onSelectMainDb={() => jumpToDatabase((d) => d.name === "byfiocr-v2-db" || d.name === "byfiocr-db")}
        onSelectAiDb={() => { jumpToDatabase((d) => d.name === "byfio-agent-db" || d.name.includes("agent")); db.checkAiApi(); }}
        onOpenNeuronsHistory={() => { setIsViewingNeurons(true); db.checkAiApi(); }}
        activeTab={mainTab}
        onSelectR2={() => setMainTab("r2")}
        onSelectKv={() => setMainTab("kv")}
        onOpenAprgit={() => switchWorkspace("aprgit")}
        onLogout={handleLogout}
        userName={user}
      />

      {mainTab === "r2" ? (
        <R2StorageView account={db.account} accounts={proj.accounts} onSwitchAccount={db.switchAccount} dbMetrics={db.metrics} selectedDbName={db.selectedDb?.name} onOpenDbMetrics={() => setIsViewingMetrics(true)} />
      ) : mainTab === "kv" ? (
        <KvStorageView account={db.account} accounts={proj.accounts} onSwitchAccount={db.switchAccount} />
      ) : (
        <>
          <ProjectSelector
            projects={proj.projects}
            activeProjectId={proj.activeProjectId}
            activeProject={proj.activeProject}
            unassignedCount={proj.unassignedDatabases.length}
            accountsCount={proj.accounts.length}
            databases={proj.visibleDatabases}
            selectedDb={db.selectedDb}
            metrics={db.metrics}
            loadingMetrics={db.loadingMetrics}
            loading={db.loading || proj.loadingProjects}
            onSelectProject={proj.selectProject}
            onCreateProject={() => setProjectModal({ open: true, editing: null })}
            onEditProject={(p) => setProjectModal({ open: true, editing: p })}
            onOpenAccounts={() => setIsAccountModalOpen(true)}
            onSelectDb={(d) => db.setSelectedDb(d)}
            onRefresh={() => { proj.loadProjectsAndCatalog(); if (db.selectedDb) db.loadMetrics(db.selectedDb.uuid, db.selectedDb.accountKey); }}
            onOpenMetrics={() => setIsViewingMetrics(true)}
          />
          {isAiDb && <AiStatusBanner online={db.aiOnline} metrics={db.aiMetrics} onRefresh={db.checkAiApi} onOpenNeuronsHistory={() => { setIsViewingNeurons(true); db.checkAiApi(); }} />}
          <div className="flex-1 flex flex-col lg:flex-row min-h-0">
            <TableSidebar
              tables={db.tables}
              selectedTable={db.selectedTable}
              onSelectTable={switchTableCleanly}
              onOpenUsersDirectly={isByfioDb ? () => switchTableCleanly("registered_users") : undefined}
              onOpenVentasDirectly={isByfioDb ? () => switchTableCleanly("orders") : undefined}
              isR2Db={isR2Db}
              loading={db.loadingTables}
            />
            <TableView
              tableName={db.selectedTable}
              isR2Db={isR2Db}
              columns={db.columns}
              rows={db.rows}
              totalRows={db.totalRows}
              page={db.page}
              limit={db.limit}
              search={db.search}
              loading={db.loading}
              error={db.error || proj.projectsError}
              onClearError={() => db.setError(null)}
              onPageChange={db.setPage}
              onSearchChange={db.setSearch}
              onRefresh={db.loadTableData}
              onOpenInsert={() => setIsInserting(true)}
              onOpenSchema={() => setIsViewingSchema(true)}
              onEditRow={(row) => setEditingRow(row)}
              onDeleteRow={async (row) => {
                const pk = db.columns.find((c) => c.pk === 1) || db.columns[0];
                if (window.confirm(`¿Eliminar registro con ${pk.name} = "${row[pk.name]}"?`)) {
                  try { await db.deleteRow(pk.name, row[pk.name]); } catch (err: any) { alert(`Error al eliminar: ${err.message}`); }
                }
              }}
              onInspectJson={(title, data) => setJsonModal({ title, data })}
              onCellSave={handleCellSave}
              onFilterByUser={(userId) => { db.setSelectedTable("orders"); db.setSearch(userId); db.setPage(1); }}
            />
          </div>
        </>
      )}

      <AppModals
        selectedDb={db.selectedDb}
        selectedTable={db.selectedTable}
        columns={db.columns}
        metrics={db.metrics}
        loadingMetrics={db.loadingMetrics}
        isViewingMetrics={isViewingMetrics}
        setIsViewingMetrics={setIsViewingMetrics}
        onRefreshMetrics={() => { if (db.selectedDb) db.loadMetrics(db.selectedDb.uuid, db.selectedDb.accountKey); }}
        isViewingNeurons={isViewingNeurons}
        setIsViewingNeurons={setIsViewingNeurons}
        aiMetrics={db.aiMetrics}
        aiDaily={db.aiDaily}
        aiNeuronLogs={db.aiNeuronLogs}
        onRefreshAi={db.checkAiApi}
        jsonModal={jsonModal}
        setJsonModal={setJsonModal}
        editingRow={editingRow}
        setEditingRow={setEditingRow}
        isInserting={isInserting}
        setIsInserting={setIsInserting}
        isViewingSchema={isViewingSchema}
        setIsViewingSchema={setIsViewingSchema}
        isViewingSql={isViewingSql}
        setIsViewingSql={setIsViewingSql}
        onMutate={mutateAndReload}
        onLoadTableData={db.loadTableData}
        projectModal={projectModal}
        onCloseProjectModal={() => setProjectModal({ open: false, editing: null })}
        isAccountModalOpen={isAccountModalOpen}
        onOpenAccountModal={() => setIsAccountModalOpen(true)}
        onCloseAccountModal={() => setIsAccountModalOpen(false)}
        allDatabases={proj.allDatabases}
        accounts={proj.accounts}
        dbProjectNamesMap={proj.dbProjectNamesMap}
        onSaveProject={proj.saveProject}
        onDeleteProject={proj.removeProject}
        onAddAccount={proj.addAccount}
        onDeleteAccount={proj.removeAccount}
      />
    </div>
  );
};
export default App;

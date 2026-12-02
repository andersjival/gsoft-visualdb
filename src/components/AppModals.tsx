import React from "react";
import { DbMetricsModal } from "./DbMetricsModal";
import { AiNeuronsModal } from "./AiNeuronsModal";
import { JsonViewerModal } from "./JsonViewerModal";
import { RowEditModal } from "./RowEditModal";
import { RowInsertModal } from "./RowInsertModal";
import { SchemaModal } from "./SchemaModal";
import { SqlConsoleModal } from "./SqlConsoleModal";
import { ProjectModal } from "./modals/ProjectModal";
import { AccountModal } from "./modals/AccountModal";
import {
  D1Database, TableColumn, DbPlanMetrics, AiApiMetrics,
  DailyNeuronItem, NeuronLogItem, VisualProject, CloudflareAccountInfo, ProjectDatabaseRef
} from "../types";

interface AppModalsProps {
  selectedDb: D1Database | null;
  selectedTable: string | null;
  columns: TableColumn[];
  metrics: DbPlanMetrics | null;
  loadingMetrics: boolean;
  isViewingMetrics: boolean;
  setIsViewingMetrics: (v: boolean) => void;
  onRefreshMetrics: () => void;
  isViewingNeurons: boolean;
  setIsViewingNeurons: (v: boolean) => void;
  aiMetrics: Partial<AiApiMetrics> | null;
  aiDaily: DailyNeuronItem[];
  aiNeuronLogs: NeuronLogItem[];
  onRefreshAi: () => void;
  jsonModal: { title: string; data: string } | null;
  setJsonModal: (v: { title: string; data: string } | null) => void;
  editingRow: Record<string, any> | null;
  setEditingRow: (v: Record<string, any> | null) => void;
  isInserting: boolean;
  setIsInserting: (v: boolean) => void;
  isViewingSchema: boolean;
  setIsViewingSchema: (v: boolean) => void;
  isViewingSql: boolean;
  setIsViewingSql: (v: boolean) => void;
  onMutate: (action: "insert" | "update", rec: any, col?: string, val?: any) => Promise<void>;
  onLoadTableData: () => void;
  projectModal: { open: boolean; editing: VisualProject | null };
  onCloseProjectModal: () => void;
  isAccountModalOpen: boolean;
  onOpenAccountModal: () => void;
  onCloseAccountModal: () => void;
  allDatabases: D1Database[];
  accounts: CloudflareAccountInfo[];
  dbProjectNamesMap: Map<string, string[]>;
  onSaveProject: (payload: { id?: string; name: string; description?: string; color: string; databases: ProjectDatabaseRef[] }) => Promise<any>;
  onDeleteProject: (id: string) => Promise<void>;
  onAddAccount: (payload: { name: string; email: string; accountId: string; token: string }) => Promise<any>;
  onDeleteAccount: (key: string) => Promise<void>;
}

export const AppModals: React.FC<AppModalsProps> = (p) => (
  <>
    {p.isViewingMetrics && (
      <DbMetricsModal metrics={p.metrics} loading={p.loadingMetrics} onRefresh={p.onRefreshMetrics} onClose={() => p.setIsViewingMetrics(false)} />
    )}
    {p.isViewingNeurons && (
      <AiNeuronsModal metrics={p.aiMetrics} daily={p.aiDaily} logs={p.aiNeuronLogs} loading={false} onRefresh={p.onRefreshAi} onClose={() => p.setIsViewingNeurons(false)} />
    )}
    {p.jsonModal && <JsonViewerModal title={p.jsonModal.title} jsonData={p.jsonModal.data} onClose={() => p.setJsonModal(null)} />}
    {p.editingRow && p.selectedTable && (
      <RowEditModal tableName={p.selectedTable} columns={p.columns} initialData={p.editingRow} onClose={() => p.setEditingRow(null)} onSave={(rec, col, val) => p.onMutate("update", rec, col, val)} />
    )}
    {p.isInserting && p.selectedTable && (
      <RowInsertModal tableName={p.selectedTable} columns={p.columns} onClose={() => p.setIsInserting(false)} onSave={(rec) => p.onMutate("insert", rec)} />
    )}
    {p.isViewingSchema && p.selectedTable && <SchemaModal tableName={p.selectedTable} columns={p.columns} onClose={() => p.setIsViewingSchema(false)} />}
    {p.isViewingSql && p.selectedDb && (
      <SqlConsoleModal dbId={p.selectedDb.uuid} dbName={p.selectedDb.name} accountKey={p.selectedDb.accountKey} tableName={p.selectedTable} onClose={() => p.setIsViewingSql(false)} onQuerySuccess={p.onLoadTableData} />
    )}
    {p.projectModal.open && (
      <ProjectModal
        project={p.projectModal.editing}
        allDatabases={p.allDatabases}
        accounts={p.accounts}
        dbProjectNamesMap={p.dbProjectNamesMap}
        onSave={p.onSaveProject}
        onDelete={p.onDeleteProject}
        onOpenAddAccount={p.onOpenAccountModal}
        onClose={p.onCloseProjectModal}
      />
    )}
    {p.isAccountModalOpen && (
      <AccountModal
        accounts={p.accounts}
        allDatabases={p.allDatabases}
        onAddAccount={p.onAddAccount}
        onDeleteAccount={p.onDeleteAccount}
        onClose={p.onCloseAccountModal}
      />
    )}
  </>
);

import React from "react";
import {
  Database, RefreshCw, HardDrive, CheckCircle2, Bot, Zap, BarChart3,
  FolderKanban, FolderPlus, Users, Pencil, Mail, Inbox
} from "lucide-react";
import { D1Database, DbPlanMetrics, VisualProject } from "../types";

interface ProjectSelectorProps {
  projects: VisualProject[];
  activeProjectId: string;
  activeProject: VisualProject | null;
  unassignedCount: number;
  accountsCount: number;
  databases: D1Database[];
  selectedDb: D1Database | null;
  metrics: DbPlanMetrics | null;
  loadingMetrics: boolean;
  loading: boolean;
  onSelectProject: (id: string) => void;
  onCreateProject: () => void;
  onEditProject: (proj: VisualProject) => void;
  onOpenAccounts: () => void;
  onSelectDb: (db: D1Database) => void;
  onRefresh: () => void;
  onOpenMetrics: () => void;
}

const DOT_COLOR: Record<string, string> = {
  emerald: "bg-emerald-400", blue: "bg-sky-400", purple: "bg-purple-400",
  amber: "bg-amber-400", rose: "bg-rose-400", cyan: "bg-cyan-400"
};

function shortSize(bytes?: number): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const ProjectSelector: React.FC<ProjectSelectorProps> = ({
  projects, activeProjectId, activeProject, unassignedCount, accountsCount,
  databases, selectedDb, metrics, loadingMetrics, loading,
  onSelectProject, onCreateProject, onEditProject, onOpenAccounts, onSelectDb, onRefresh, onOpenMetrics
}) => {
  const isUnassigned = activeProjectId === "unassigned" || !activeProject;
  const isSelectedR2 = selectedDb?.name === "byfiocr-r2-db";

  return (
    <div className="bg-[#141414] border-b border-[#262626] px-3 py-2.5 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-2.5">
        {/* Fila 1: Selector de Proyectos + Sin asignar + Acciones */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#202020]">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-thin">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider flex items-center gap-1 mr-1 shrink-0">
              <FolderKanban className="w-3.5 h-3.5 text-[#3ecf8e]" /> Proyectos:
            </span>
            {projects.map((p) => {
              const active = activeProjectId === p.id;
              return (
                <div key={p.id} className={`flex items-center rounded-xl border transition shrink-0 ${active ? "bg-[#242424] border-[#3ecf8e]/60 text-white" : "bg-[#1a1a1a] border-[#292929] text-neutral-400 hover:text-neutral-200"}`}>
                  <button onClick={() => onSelectProject(p.id)} className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium">
                    <span className={`w-2 h-2 rounded-full ${DOT_COLOR[p.color] || "bg-emerald-400"}`} />
                    <span>{p.name}</span>
                    <span className="text-[10px] font-mono text-neutral-500">({p.databases.length})</span>
                  </button>
                  {active && (
                    <button onClick={() => onEditProject(p)} title="Editar proyecto y bases asignadas" className="pr-2 pl-0.5 py-1 text-neutral-400 hover:text-[#3ecf8e]">
                      <Pencil className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
            <button onClick={() => onSelectProject("unassigned")} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium border transition shrink-0 ${isUnassigned ? "bg-amber-950/35 border-amber-500/60 text-amber-200" : "bg-[#1a1a1a] border-[#292929] text-neutral-400 hover:text-neutral-200"}`}>
              <Inbox className="w-3 h-3 text-amber-400" />
              <span>Sin asignar</span>
              <span className="text-[10px] font-mono opacity-80">({unassignedCount})</span>
            </button>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button onClick={onCreateProject} className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-[#3ecf8e] hover:bg-[#34b27b] text-black transition">
              <FolderPlus className="w-3.5 h-3.5" /><span>Nuevo Proyecto</span>
            </button>
            <button onClick={onOpenAccounts} className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium bg-[#1c1c1c] hover:bg-[#252525] text-neutral-200 border border-[#2e2e2e] transition">
              <Users className="w-3.5 h-3.5 text-[#3ecf8e]" /><span>Cuentas ({accountsCount})</span>
            </button>
            <button onClick={onRefresh} disabled={loading} title="Recargar proyectos, cuentas y bases de datos" className="p-1.5 rounded-xl bg-[#1c1c1c] hover:bg-[#242424] text-neutral-400 hover:text-white border border-[#292929] transition disabled:opacity-50">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#3ecf8e]" : ""}`} />
            </button>
          </div>
        </div>

        {/* Fila 2: Bases de datos del proyecto activo + Métricas */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 shrink-0">
            <div>
              <h2 className="text-xs font-semibold text-neutral-200">
                {isUnassigned ? `Sin asignar (${databases.length})` : `${activeProject?.name} (${databases.length} BD)`}
              </h2>
              <p className="text-[11px] font-mono text-neutral-500 truncate max-w-[230px]">
                {selectedDb ? `${selectedDb.name} · ${selectedDb.accountEmail || selectedDb.accountKey}` : "Sin selección"}
              </p>
            </div>
            {selectedDb && (
              <button onClick={onOpenMetrics} className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-mono bg-[#1c1c1c] hover:bg-[#252525] border border-[#2e2e2e] text-neutral-300 transition">
                <HardDrive className={`w-3.5 h-3.5 ${isSelectedR2 ? "text-orange-400" : "text-[#3ecf8e]"}`} />
                <span className="font-semibold text-white">{metrics?.fileSizeFormatted || shortSize(selectedDb.file_size) || "..."}</span>
                <span className="text-neutral-600">|</span>
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-amber-300">{loadingMetrics ? "..." : metrics ? `${metrics.todayQueries > 999 ? `${(metrics.todayQueries / 1000).toFixed(1)}k` : metrics.todayQueries} reqs` : "Métricas"}</span>
                <BarChart3 className="w-3.5 h-3.5 text-neutral-400" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-thin">
            {databases.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-neutral-500">
                <span>{isUnassigned ? "Todas las bases de datos están asignadas a proyectos." : "Este proyecto no tiene bases asignadas."}</span>
                {!isUnassigned && activeProject && (
                  <button onClick={() => onEditProject(activeProject)} className="px-2.5 py-1 rounded-lg bg-[#222] hover:bg-[#2a2a2a] text-[#3ecf8e] border border-[#333] text-xs font-medium">
                    + Asignar bases
                  </button>
                )}
              </div>
            ) : (
              databases.map((db) => {
                const isSelected = selectedDb?.uuid === db.uuid && selectedDb?.accountKey === db.accountKey;
                const isAi = db.name.includes("agent");
                const isR2Db = db.name === "byfiocr-r2-db";
                const sz = shortSize(db.file_size);
                return (
                  <button
                    key={`${db.accountKey || "george"}:${db.uuid}`}
                    onClick={() => onSelectDb(db)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition whitespace-nowrap border ${
                      isSelected
                        ? isAi ? "bg-purple-950/40 border-purple-500/60 text-purple-200" : isR2Db ? "bg-orange-950/45 border-orange-500/80 text-orange-300" : "bg-[#282828] border-[#3ecf8e]/60 text-white"
                        : "bg-[#1c1c1c] border-[#292929] text-neutral-400 hover:border-[#383838] hover:text-neutral-200"
                    }`}
                  >
                    {isSelected ? <CheckCircle2 className={`w-3.5 h-3.5 ${isAi ? "text-purple-400" : isR2Db ? "text-orange-400" : "text-[#3ecf8e]"}`} /> : isAi ? <Bot className="w-3.5 h-3.5 text-neutral-500" /> : <Database className="w-3.5 h-3.5 text-neutral-500" />}
                    <span>{db.name}</span>
                    {sz && <span className="text-[10px] font-mono text-neutral-500">({sz})</span>}
                    <span className="flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#141414] border border-[#2c2c2c] text-neutral-400">
                      <Mail className="w-2.5 h-2.5 text-[#3ecf8e]" />
                      {db.accountEmail || db.accountKey}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

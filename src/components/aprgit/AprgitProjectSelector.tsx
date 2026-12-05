import React from "react";
import { FolderKanban, Plus, KeyRound, RefreshCw, ArrowRight, Globe } from "lucide-react";
import { AprgitProjectSummary } from "../../types/aprgit";

interface AprgitProjectSelectorProps {
  projects: AprgitProjectSummary[];
  loading: boolean;
  onSelectProject: (id: string) => void;
  onCreateProject: () => void;
  onOpenApiModal: () => void;
  onRefresh: () => void;
}

const DOT_COLOR: Record<string, string> = {
  emerald: "bg-emerald-400",
  blue: "bg-sky-400",
  purple: "bg-purple-400",
  amber: "bg-amber-400",
  rose: "bg-rose-400",
  cyan: "bg-cyan-400"
};

export const AprgitProjectSelector: React.FC<AprgitProjectSelectorProps> = ({
  projects,
  loading,
  onSelectProject,
  onCreateProject,
  onOpenApiModal,
  onRefresh
}) => (
  <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-white">Elige un proyecto para ingresar</h1>
        <p className="text-xs text-neutral-400 mt-0.5">
          Conectado por defecto con tus proyectos creados en BD-Visual.
        </p>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={onOpenApiModal}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#1d1d1d] hover:bg-[#252525] text-neutral-200 border border-[#2f2f2f] transition cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5 text-amber-400" />
          <span>API para Chats</span>
        </button>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="p-2 rounded-xl bg-[#1d1d1d] hover:bg-[#252525] text-neutral-300 border border-[#2f2f2f] transition cursor-pointer"
          title="Actualizar proyectos"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-sky-400" : ""}`} />
        </button>
        <button
          type="button"
          onClick={onCreateProject}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-sky-400 hover:bg-sky-300 text-black transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nuevo Proyecto</span>
        </button>
      </div>
    </div>

    {projects.length === 0 ? (
      <div className="p-10 rounded-2xl bg-[#171717] border border-dashed border-[#2e2e2e] text-center space-y-3">
        <FolderKanban className="w-9 h-9 text-neutral-500 mx-auto" />
        <p className="text-sm font-semibold text-neutral-200">
          {loading ? "Cargando proyectos de BD-Visual..." : "Aún no hay proyectos creados"}
        </p>
        {!loading && (
          <button
            type="button"
            onClick={onCreateProject}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-sky-400 hover:bg-sky-300 text-black transition cursor-pointer"
          >
            + Crear primer proyecto
          </button>
        )}
      </div>
    ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectProject(p.id)}
            className="group text-left p-4 rounded-2xl bg-[#171717] hover:bg-[#1d1d1d] border border-[#2a2a2a] hover:border-sky-400/60 transition flex flex-col justify-between gap-4 cursor-pointer"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${DOT_COLOR[p.color] || "bg-emerald-400"}`} />
                  <span className="font-bold text-sm text-white truncate group-hover:text-sky-400 transition">
                    {p.name}
                  </span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-neutral-500 group-hover:text-sky-400 group-hover:translate-x-0.5 transition shrink-0" />
              </div>

              <div className="text-[11px] text-neutral-400 space-y-1">
                <div className="flex items-center gap-1.5 truncate">
                  <Globe className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="truncate">{p.config.previewBranch}: {p.config.previewUrl.replace(/^https?:\/\//, "")}</span>
                </div>
                <div className="truncate pl-4 text-neutral-500">
                  Prod: {p.config.prodTargets.map((t) => `${t.label}: ${t.url.replace(/^https?:\/\//, "")}`).join(" · ") || "Sin configurar"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-mono pt-2 border-t border-[#242424]">
              <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 font-bold">{p.counts.total} sol.</span>
              <span className="px-2 py-0.5 rounded bg-[#232323] text-neutral-300">{p.counts.pending} pend.</span>
              <span className="px-2 py-0.5 rounded bg-sky-950/60 text-sky-300">{p.counts.reviewed} rev.</span>
              <span className="px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300">{p.counts.approved} aprob.</span>
              {p.counts.rejected > 0 && (
                <span className="px-2 py-0.5 rounded bg-rose-950/60 text-rose-300">{p.counts.rejected} rech.</span>
              )}
              <span className="px-2 py-0.5 rounded bg-purple-950/60 text-purple-300 ml-auto">{p.counts.uploaded} sub.</span>
            </div>
          </button>
        ))}
      </div>
    )}
  </div>
);

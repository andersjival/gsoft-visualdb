import React, { useState } from "react";
import { X, FolderKanban, Trash2, AlertCircle, Check } from "lucide-react";
import { D1Database, CloudflareAccountInfo, VisualProject, ProjectDatabaseRef } from "../../types";
import { dbCompositeKey } from "../../hooks/useProjects";
import { ProjectDbChecklist } from "./ProjectDbChecklist";

interface ProjectModalProps {
  project: VisualProject | null;
  allDatabases: D1Database[];
  accounts: CloudflareAccountInfo[];
  dbProjectNamesMap: Map<string, string[]>;
  onSave: (payload: {
    id?: string;
    name: string;
    description?: string;
    color: string;
    databases: ProjectDatabaseRef[];
  }) => Promise<any>;
  onDelete?: (id: string) => Promise<void>;
  onOpenAddAccount: () => void;
  onClose: () => void;
}

const COLORS = [
  { id: "emerald", bg: "bg-emerald-400" },
  { id: "blue", bg: "bg-sky-400" },
  { id: "purple", bg: "bg-purple-400" },
  { id: "amber", bg: "bg-amber-400" },
  { id: "rose", bg: "bg-rose-400" },
  { id: "cyan", bg: "bg-cyan-400" }
];

export const ProjectModal: React.FC<ProjectModalProps> = ({
  project, allDatabases, accounts, dbProjectNamesMap, onSave, onDelete, onOpenAddAccount, onClose
}) => {
  const [name, setName] = useState(project?.name || "");
  const [description, setDescription] = useState(project?.description || "");
  const [color, setColor] = useState(project?.color || "emerald");
  const [selectedRefs, setSelectedRefs] = useState<ProjectDatabaseRef[]>(project?.databases || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleDb = (db: D1Database) => {
    const key = dbCompositeKey(db.accountKey, db.uuid);
    setSelectedRefs((prev) => {
      const exists = prev.some((r) => dbCompositeKey(r.accountKey, r.dbUuid) === key);
      if (exists) return prev.filter((r) => dbCompositeKey(r.accountKey, r.dbUuid) !== key);
      return [...prev, { dbUuid: db.uuid, accountKey: db.accountKey || "george", dbName: db.name, accountEmail: db.accountEmail }];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError("El nombre del proyecto es requerido"); return; }
    setSaving(true);
    setError(null);
    try {
      await onSave({ id: project?.id, name: name.trim(), description: description.trim(), color, databases: selectedRefs });
      onClose();
    } catch (err: any) {
      setError(err.message || "Error al guardar proyecto");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!project || !onDelete) return;
    if (!window.confirm(`¿Eliminar el proyecto "${project.name}"? Sus bases pasarán a Sin asignar.`)) return;
    setSaving(true);
    try { await onDelete(project.id); onClose(); } catch (err: any) { setError(err.message); setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-2xl bg-[#171717] border border-[#2d2d2d] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-[#262626] bg-[#1b1b1b] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-4 h-4 text-[#3ecf8e]" />
            <h3 className="text-sm font-bold text-white">{project ? `Editar proyecto: ${project.name}` : "Crear nuevo proyecto VisualDB"}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/50 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1">Nombre del proyecto</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: BYFIO, GeoSoft..." autoFocus className="w-full px-3 py-2 bg-[#121212] border border-[#2c2c2c] rounded-xl text-xs text-white focus:outline-none focus:border-[#3ecf8e]" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1">Color identificador</label>
              <div className="flex items-center gap-2 h-9 px-2 bg-[#121212] border border-[#2c2c2c] rounded-xl">
                {COLORS.map((c) => (
                  <button key={c.id} type="button" onClick={() => setColor(c.id)} className={`w-5 h-5 rounded-full ${c.bg} flex items-center justify-center transition ${color === c.id ? "ring-2 ring-white scale-110" : "opacity-55 hover:opacity-100"}`}>
                    {color === c.id && <Check className="w-3 h-3 text-black stroke-[3]" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1">Descripción (opcional)</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Notas sobre este proyecto o cliente..." className="w-full px-3 py-2 bg-[#121212] border border-[#2c2c2c] rounded-xl text-xs text-white focus:outline-none focus:border-[#3ecf8e]" />
          </div>

          <ProjectDbChecklist
            allDatabases={allDatabases}
            accounts={accounts}
            selectedRefs={selectedRefs}
            onToggleDb={toggleDb}
            dbProjectNamesMap={dbProjectNamesMap}
            currentProjectName={project?.name}
            onOpenAddAccount={onOpenAddAccount}
          />
        </div>

        <div className="px-5 py-3 border-t border-[#262626] bg-[#141414] flex items-center justify-between">
          {project && onDelete ? (
            <button type="button" onClick={handleDelete} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-400 hover:bg-rose-950/40 border border-rose-900/40 transition">
              <Trash2 className="w-3.5 h-3.5" /><span>Eliminar proyecto</span>
            </button>
          ) : <div />}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#222] hover:bg-[#2b2b2b] text-neutral-300">Cancelar</button>
            <button type="submit" disabled={saving} className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#3ecf8e] hover:bg-[#34b27b] text-black transition disabled:opacity-50">
              {saving ? "Guardando..." : project ? "Guardar cambios" : "Crear proyecto"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

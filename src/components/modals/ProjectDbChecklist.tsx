import React, { useState, useMemo } from "react";
import { Search, Database, Mail, Plus, CheckSquare, Square } from "lucide-react";
import { D1Database, CloudflareAccountInfo, ProjectDatabaseRef } from "../../types";
import { dbCompositeKey } from "../../hooks/useProjects";

interface ProjectDbChecklistProps {
  allDatabases: D1Database[];
  accounts: CloudflareAccountInfo[];
  selectedRefs: ProjectDatabaseRef[];
  onToggleDb: (db: D1Database) => void;
  dbProjectNamesMap: Map<string, string[]>;
  currentProjectName?: string;
  onOpenAddAccount: () => void;
}

export const ProjectDbChecklist: React.FC<ProjectDbChecklistProps> = ({
  allDatabases,
  accounts,
  selectedRefs,
  onToggleDb,
  dbProjectNamesMap,
  currentProjectName,
  onOpenAddAccount
}) => {
  const [search, setSearch] = useState("");
  const [accountFilter, setAccountFilter] = useState<string>("all");

  const selectedSet = useMemo(
    () => new Set(selectedRefs.map((r) => dbCompositeKey(r.accountKey, r.dbUuid))),
    [selectedRefs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allDatabases.filter((db) => {
      if (accountFilter !== "all" && db.accountKey !== accountFilter) return false;
      if (!q) return true;
      return (
        db.name.toLowerCase().includes(q) ||
        (db.accountEmail || "").toLowerCase().includes(q) ||
        (db.accountName || "").toLowerCase().includes(q)
      );
    });
  }, [allDatabases, accountFilter, search]);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold text-neutral-300">
          Bases de datos en este proyecto ({selectedRefs.length} seleccionadas)
        </label>
        <button
          type="button"
          onClick={onOpenAddAccount}
          className="flex items-center gap-1 text-[11px] font-medium text-[#3ecf8e] hover:text-[#5ce0a6] transition"
        >
          <Plus className="w-3 h-3" />
          <span>Agregar cuenta Cloudflare</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar BD o correo Cloudflare..."
            className="w-full pl-8 pr-3 py-1.5 bg-[#141414] border border-[#2c2c2c] rounded-lg text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#3ecf8e]"
          />
        </div>
        <select
          value={accountFilter}
          onChange={(e) => setAccountFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-[#141414] border border-[#2c2c2c] rounded-lg text-xs text-neutral-200 focus:outline-none focus:border-[#3ecf8e]"
        >
          <option value="all">Todas las cuentas ({accounts.length})</option>
          {accounts.map((acc) => (
            <option key={acc.key} value={acc.key}>
              {acc.email}
            </option>
          ))}
        </select>
      </div>

      <div className="max-h-60 overflow-y-auto border border-[#282828] rounded-xl bg-[#121212] divide-y divide-[#1e1e1e] scrollbar-thin">
        {filtered.length === 0 ? (
          <p className="p-6 text-center text-xs text-neutral-500">No hay bases de datos que coincidan.</p>
        ) : (
          filtered.map((db) => {
            const key = dbCompositeKey(db.accountKey, db.uuid);
            const checked = selectedSet.has(key);
            const otherProjects = (dbProjectNamesMap.get(key) || []).filter((n) => n !== currentProjectName);

            return (
              <button
                key={key}
                type="button"
                onClick={() => onToggleDb(db)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition ${
                  checked ? "bg-[#3ecf8e]/10 hover:bg-[#3ecf8e]/15" : "hover:bg-[#1a1a1a]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-[#3ecf8e] shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-neutral-600 shrink-0" />
                  )}
                  <Database className={`w-3.5 h-3.5 shrink-0 ${checked ? "text-[#3ecf8e]" : "text-neutral-500"}`} />
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-semibold text-neutral-100 truncate">{db.name}</div>
                    <div className="flex items-center gap-1 text-[10px] text-neutral-400 font-mono truncate">
                      <Mail className="w-2.5 h-2.5 text-neutral-500 shrink-0" />
                      <span>{db.accountEmail || db.accountKey}</span>
                    </div>
                  </div>
                </div>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-md font-mono shrink-0 border ${
                    otherProjects.length > 0
                      ? "bg-amber-950/40 text-amber-300 border-amber-800/40"
                      : "bg-[#1c1c1c] text-neutral-400 border-[#2b2b2b]"
                  }`}
                >
                  {otherProjects.length > 0 ? `En: ${otherProjects.join(", ")}` : "Sin asignar"}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

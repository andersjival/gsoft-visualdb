import React from "react";
import { Mail, Users } from "lucide-react";
import { AprgitChangeStatus } from "../../types/aprgit";

interface AprgitFilterBarProps {
  totalCount: number;
  statusFilter: "all" | AprgitChangeStatus;
  onStatusChange: (status: "all" | AprgitChangeStatus) => void;
  userCounts: Array<{ email: string; count: number }>;
  userFilter: string;
  onUserChange: (email: string) => void;
}

const STATUS_TABS: Array<{ id: "all" | AprgitChangeStatus; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "pending", label: "Pendientes" },
  { id: "reviewed", label: "Revisados" },
  { id: "approved", label: "Aprobados" },
  { id: "rejected", label: "Rechazados" },
  { id: "uploaded", label: "Subidos" }
];

export const AprgitFilterBar: React.FC<AprgitFilterBarProps> = ({
  totalCount, statusFilter, onStatusChange, userCounts, userFilter, onUserChange
}) => (
  <div className="space-y-2">
    <div className="flex items-center gap-1.5 flex-wrap">
      {STATUS_TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onStatusChange(tab.id)}
          className={`px-3 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
            statusFilter === tab.id ? "bg-sky-400/20 text-sky-300 border-sky-400/60" : "bg-[#171717] text-neutral-400 border-[#282828] hover:text-white"
          }`}
        >
          {tab.id === "all" ? `Todos (${totalCount})` : tab.label}
        </button>
      ))}
    </div>

    {userCounts.length > 0 && (
      <div className="flex items-center gap-1.5 flex-wrap pt-1">
        <span className="inline-flex items-center gap-1 text-[11px] text-neutral-400 mr-1">
          <Users className="w-3.5 h-3.5 text-sky-400" />
          <span>Cuenta:</span>
        </span>
        <button
          type="button"
          onClick={() => onUserChange("all")}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
            userFilter === "all" ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/60" : "bg-[#171717] text-neutral-400 border-[#282828] hover:text-white"
          }`}
        >
          Todas ({totalCount})
        </button>
        {userCounts.map((u) => (
          <button
            key={u.email}
            type="button"
            onClick={() => onUserChange(u.email)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              userFilter === u.email ? "bg-amber-500/20 text-amber-200 border-amber-400/60" : "bg-[#171717] text-neutral-300 border-[#282828] hover:text-white"
            }`}
          >
            <Mail className="w-3 h-3 text-amber-400" />
            <span>{u.email}</span>
            <span className="text-[10px] opacity-75">({u.count})</span>
          </button>
        ))}
      </div>
    )}
  </div>
);

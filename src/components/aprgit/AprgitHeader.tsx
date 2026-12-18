import React, { useEffect, useState } from "react";
import { GitBranch, Database, LogOut, Mail, Layers, MessageSquareText } from "lucide-react";
import { AprgitNotificationBell } from "./AprgitNotificationBell";
import { useAprgitNotifications } from "../../hooks/useAprgitNotifications";

interface AprgitHeaderProps {
  activeEmail: string;
  activeName: string;
  userName: string | null;
  syncKey?: string;
  onSelectProject: (projectId: string) => void;
  onSaveIdentity: (email: string, name: string) => void;
  onSwitchToVisualDb: () => void;
  onOpenCpd: () => void;
  onOpenRules: () => void;
  onLogout: () => void;
}

export const AprgitHeader: React.FC<AprgitHeaderProps> = ({
  activeEmail, activeName, userName, syncKey, onSelectProject, onSaveIdentity, onSwitchToVisualDb, onOpenCpd, onOpenRules, onLogout
}) => {
  const notif = useAprgitNotifications({ activeEmail, activeName, onSelectProject });
  useEffect(() => {
    if (syncKey) void notif.syncNotifications();
  }, [syncKey]);
  const [editing, setEditing] = useState(false);
  const [draftEmail, setDraftEmail] = useState("");
  const [draftName, setDraftName] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftEmail.trim().toLowerCase();
    if (!clean || !clean.includes("@")) return;
    onSaveIdentity(clean, draftName.trim());
    setEditing(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-[#171717] border-b border-[#262626]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-400">
            <GitBranch className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm text-white">Aprgit</span>
          <span className="text-[11px] text-neutral-400 font-mono hidden sm:inline">Control de cambios</span>
        </div>

        <div className="flex items-center gap-2">
          {editing ? (
            <form onSubmit={handleSubmit} className="flex items-center gap-1 flex-wrap">
              <input
                type="text"
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Tu nombre"
                className="px-2 py-1 rounded-lg text-xs bg-[#121212] border border-emerald-400/60 text-white w-28 sm:w-32 focus:outline-none"
              />
              <input
                type="email"
                value={draftEmail}
                onChange={(e) => setDraftEmail(e.target.value)}
                placeholder="tucorreo@ejemplo.com"
                className="px-2.5 py-1 rounded-lg text-xs bg-[#121212] border border-sky-400/60 text-white w-40 sm:w-44 focus:outline-none"
              />
              <button type="submit" className="px-2 py-1 rounded-lg text-xs font-bold bg-sky-400 text-black cursor-pointer">OK</button>
              <button type="button" onClick={() => setEditing(false)} className="px-2 py-1 rounded-lg text-xs bg-[#222] text-neutral-300 cursor-pointer">X</button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => { setDraftEmail(activeEmail); setDraftName(activeName); setEditing(true); }}
              title="Cambiar nombre y correo del usuario conectado"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs bg-[#202020] hover:bg-[#282828] text-amber-300 border border-[#2f2f2f] cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span className="max-w-[160px] sm:max-w-[240px] truncate">
                {activeName ? `${activeName} · ${activeEmail || "Definir correo"}` : (activeEmail || "Definir correo")}
              </span>
            </button>
          )}
          <button type="button" onClick={onOpenCpd} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 cursor-pointer" title="Abrir Consultas para Desarrollo (: cpd)">
            <MessageSquareText className="w-3.5 h-3.5" /><span>: cpd</span>
          </button>
          <button type="button" onClick={onSwitchToVisualDb} className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#202020] hover:bg-[#282828] text-[#3ecf8e] border border-[#2f2f2f] cursor-pointer">
            <Database className="w-3.5 h-3.5" /><span>BD-Visual</span>
          </button>
          <AprgitNotificationBell
            permission={notif.permission}
            pushSubscribed={notif.pushSubscribed}
            notifications={notif.notifications}
            unreadCount={notif.unreadCount}
            busy={notif.busy}
            error={notif.error}
            onClearError={() => notif.setError(null)}
            onEnable={notif.enableNotifications}
            onDisable={notif.disableNotifications}
            onSendTest={notif.sendTestNotification}
            onMarkAllRead={notif.markAllRead}
            onSelectNotification={(item) => { if (item.projectId) onSelectProject(item.projectId); }}
          />
          <button
            type="button"
            onClick={onOpenRules}
            title="Abrir Skills: GEMINI.md, verificacion-deploy y arqmodular"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#202020] hover:bg-[#282828] text-sky-300 border border-[#2f2f2f] cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Skills</span>
          </button>
          <button type="button" onClick={onLogout} title={`Salir (${activeEmail || userName || "Admin"})`} className="p-2 rounded-lg text-neutral-400 hover:text-rose-400 hover:bg-rose-950/20 cursor-pointer">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
